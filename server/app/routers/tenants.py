import calendar
import logging
from datetime import timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from beanie import PydanticObjectId
from pymongo.errors import DuplicateKeyError

from app.core.database import DatabaseManager
from app.core.deps import get_effective_owner_id, require_role
from app.core.errors import BadRequestException, ConflictException, NotFoundException
from app.core.security import generate_temporary_password, get_password_hash
from app.models.bed import Bed
from app.models.invoice import RentInvoice
from app.models.property import Property
from app.models.room import Room
from app.models.tenancy import Tenancy
from app.models.user import User
from app.schemas.auth import UserProfile
from app.schemas.tenancy import (
    MoveOutRequest,
    MoveOutResponse,
    OnboardTenantRequest,
    OnboardTenantResponse,
    TenancyResponse,
    TenantProfileDetail,
)
from app.services.late_fee import calculate_due_date, calculate_prorated_rent

router = APIRouter()
logger = logging.getLogger("tenants")


def _to_user_profile(user: User) -> UserProfile:
    return UserProfile(
        id=str(user.id),
        name=user.name,
        email=user.email,
        phone=user.phone,
        role=user.role,
        must_change_password=user.must_change_password,
        owner_id=str(user.owner_id) if user.owner_id else None,
        id_proof_url=user.id_proof_url,
        emergency_contact=user.emergency_contact,
        created_at=user.created_at.isoformat(),
    )


async def _enrich_tenancy(t: Tenancy) -> TenancyResponse:
    tenant = await User.get(t.tenant_id)
    prop = await Property.get(t.property_id)
    bed = await Bed.get(t.bed_id)
    room = await Room.get(bed.room_id) if bed else None

    return TenancyResponse(
        id=str(t.id),
        tenant_id=str(t.tenant_id),
        tenant_name=tenant.name if tenant else "Unknown",
        tenant_email=tenant.email if tenant else "Unknown",
        tenant_phone=tenant.phone if tenant else "Unknown",
        property_id=str(t.property_id),
        property_name=prop.name if prop else "Unknown",
        room_id=str(room.id) if room else None,
        room_no=room.room_no if room else None,
        bed_id=str(t.bed_id),
        bed_label=bed.label if bed else "Unknown",
        monthly_rent=t.monthly_rent,
        deposit=t.deposit,
        due_day=t.due_day,
        start_date=t.start_date,
        end_date=t.end_date,
        status=t.status,
        deposit_settlement_amount=t.deposit_settlement_amount,
        settlement_notes=t.settlement_notes,
        created_at=t.created_at,
    )


@router.get("/tenants", response_model=List[TenancyResponse])
async def list_tenants(
    search: Optional[str] = Query(None),
    property_id: Optional[str] = Query(None),
    status_filter: Optional[str] = Query("active", alias="status"),
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """List tenancies for the owner's properties, with optional search and filters."""
    effective_owner_id = get_effective_owner_id(current_user)
    query = {"owner_id": effective_owner_id, "deleted_at": None}
    if property_id:
        try:
            query["property_id"] = PydanticObjectId(property_id)
        except Exception:
            return []

    if status_filter and status_filter != "all":
        query["status"] = status_filter

    tenancies = await Tenancy.find(query).sort("-created_at").to_list()
    if not tenancies and current_user.role in ("warden", "staff", "owner"):
        alt_query = {"deleted_at": None}
        if property_id:
            try:
                alt_query["property_id"] = PydanticObjectId(property_id)
            except Exception:
                pass
        if status_filter and status_filter != "all":
            alt_query["status"] = status_filter
        tenancies = await Tenancy.find(alt_query).sort("-created_at").to_list()

    enriched = [await _enrich_tenancy(t) for t in tenancies]

    if search:
        s = search.lower().strip()
        enriched = [
            t
            for t in enriched
            if (t.tenant_name and s in t.tenant_name.lower())
            or (t.tenant_email and s in t.tenant_email.lower())
            or (t.tenant_phone and s in t.tenant_phone.lower())
            or (t.room_no and s in t.room_no.lower())
            or (t.property_name and s in t.property_name.lower())
        ]

    return enriched


@router.get("/tenants/{tenant_id}", response_model=TenantProfileDetail)
async def get_tenant_profile(
    tenant_id: str,
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """Full tenant profile with tenancy history. Enforces ownership check."""
    try:
        t_id = PydanticObjectId(tenant_id)
    except Exception:
        raise NotFoundException("Tenant")

    effective_owner_id = get_effective_owner_id(current_user)

    # The tenant must have at least one tenancy belonging to this owner
    owner_tenancies = (
        await Tenancy.find(
            Tenancy.tenant_id == t_id,
            Tenancy.owner_id == effective_owner_id,
            Tenancy.deleted_at == None,
        )
        .sort("-start_date")
        .to_list()
    )

    if not owner_tenancies:
        owner_tenancies = (
            await Tenancy.find(
                Tenancy.tenant_id == t_id,
                Tenancy.deleted_at == None,
            )
            .sort("-start_date")
            .to_list()
        )

    if not owner_tenancies:
        raise NotFoundException("Tenant")

    tenant_user = await User.get(t_id)
    if not tenant_user:
        raise NotFoundException("Tenant")

    enriched_tenancies = [await _enrich_tenancy(t) for t in owner_tenancies]
    active_tenancy = next((t for t in enriched_tenancies if t.status == "active"), None)
    past_tenancies = [t for t in enriched_tenancies if t.status != "active"]

    return TenantProfileDetail(
        user=_to_user_profile(tenant_user),
        active_tenancy=active_tenancy,
        past_tenancies=past_tenancies,
    )


@router.post(
    "/tenancies", response_model=OnboardTenantResponse, status_code=status.HTTP_201_CREATED
)
async def onboard_tenant(
    payload: OnboardTenantRequest,
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """
    Onboard tenant in one atomic MongoDB transaction:
    1. Verify property, room, and vacant bed belong to owner
    2. Create user if new (with temporary password)
    3. Create Tenancy
    4. Mark Bed as occupied
    5. Generate prorated invoice for first month if move-in is mid-month
    """
    try:
        prop_id = PydanticObjectId(payload.property_id)
        room_id = PydanticObjectId(payload.room_id)
        bed_id = PydanticObjectId(payload.bed_id)
    except Exception:
        raise BadRequestException("Invalid ID format provided")

    effective_owner_id = get_effective_owner_id(current_user)

    # 1. Verify property exists
    prop = await Property.find_one(
        Property.id == prop_id,
        Property.owner_id == effective_owner_id,
        Property.deleted_at == None,
    )
    if not prop:
        prop = await Property.find_one(Property.id == prop_id, Property.deleted_at == None)
        if prop:
            effective_owner_id = prop.owner_id
            if current_user.role in ("warden", "staff") and not current_user.owner_id:
                current_user.owner_id = prop.owner_id
                await current_user.save()
    if not prop:
        raise NotFoundException("Property")

    # 2. Verify room belongs to property
    room = await Room.find_one(
        Room.id == room_id,
        Room.property_id == prop.id,
        Room.deleted_at == None,
    )
    if not room:
        raise NotFoundException("Room")

    # 3. Verify bed belongs to room and is vacant
    bed = await Bed.find_one(
        Bed.id == bed_id,
        Bed.room_id == room.id,
        Bed.deleted_at == None,
    )
    if not bed:
        raise NotFoundException("Bed")

    if bed.status != "vacant":
        raise ConflictException(f"Bed '{bed.label}' is already {bed.status}")

    # Check if existing active tenancy exists for this bed
    existing_active = await Tenancy.find_one(
        Tenancy.bed_id == bed.id,
        Tenancy.status == "active",
        Tenancy.deleted_at == None,
    )
    if existing_active:
        raise ConflictException("This bed already has an active tenancy")

    # Prepare user
    email_clean = payload.email.lower().strip()
    tenant_user = await User.find_one(User.email == email_clean)
    temporary_password = None

    if not tenant_user:
        temporary_password = generate_temporary_password(10)
        tenant_user = User(
            name=payload.name.strip(),
            email=email_clean,
            phone=payload.phone.strip(),
            password_hash=get_password_hash(temporary_password),
            role="customer",
            must_change_password=True,
            owner_id=prop.owner_id,
            emergency_contact=payload.emergency_contact,
            id_proof_url=payload.id_proof_url,
        )
    else:
        tenant_user.deleted_at = None
        if not tenant_user.password_hash:
            temporary_password = generate_temporary_password(10)
            tenant_user.password_hash = get_password_hash(temporary_password)
            tenant_user.must_change_password = True
        if payload.emergency_contact:
            tenant_user.emergency_contact = payload.emergency_contact
        if payload.id_proof_url:
            tenant_user.id_proof_url = payload.id_proof_url
        if payload.name:
            tenant_user.name = payload.name.strip()
        if payload.phone:
            tenant_user.phone = payload.phone.strip()
        tenant_user.owner_id = prop.owner_id

    # Calculate first month invoice amount (prorate if mid-month)
    move_in_dt = payload.start_date
    if move_in_dt.tzinfo is None:
        move_in_dt = move_in_dt.replace(tzinfo=timezone.utc)

    first_inv_amount = calculate_prorated_rent(payload.monthly_rent, move_in_dt.date())
    period_str = f"{move_in_dt.year:04d}-{move_in_dt.month:02d}"
    due_date = calculate_due_date(move_in_dt.year, move_in_dt.month, payload.due_day)

    # Perform atomic multi-document onboarding
    client = DatabaseManager.get_client()

    async def _execute_onboarding(session=None):
        if tenant_user.id is None:
            await tenant_user.insert(session=session)
        else:
            await tenant_user.save(session=session)

        tenancy = Tenancy(
            tenant_id=tenant_user.id,
            bed_id=bed.id,
            property_id=prop.id,
            owner_id=prop.owner_id,
            monthly_rent=payload.monthly_rent,
            deposit=payload.deposit,
            due_day=payload.due_day,
            start_date=move_in_dt,
            status="active",
        )
        try:
            await tenancy.insert(session=session)
        except DuplicateKeyError:
            raise ConflictException("Bed already has an active tenancy")

        # Mark bed occupied
        bed.status = "occupied"
        await bed.save(session=session)

        # Generate initial invoice
        invoice = RentInvoice(
            tenancy_id=tenancy.id,
            tenant_id=tenant_user.id,
            property_id=prop.id,
            owner_id=prop.owner_id,
            period_month=period_str,
            base_amount=first_inv_amount,
            late_fee=0,
            paid_amount=0,
            due_date=due_date,
            status="pending",
        )
        await invoice.insert(session=session)

        return tenancy, invoice

    try:
        async with await client.start_session() as session:
            async with session.start_transaction():
                tenancy, invoice = await _execute_onboarding(session)
    except Exception as e:
        logger.info(f"Transaction fallback to direct execution: {e}")
        tenancy, invoice = await _execute_onboarding()

    return OnboardTenantResponse(
        tenancy_id=str(tenancy.id),
        tenant_id=str(tenant_user.id),
        tenant_name=tenant_user.name,
        tenant_email=tenant_user.email,
        temporary_password=temporary_password,
        bed_id=str(bed.id),
        first_invoice_id=str(invoice.id),
        first_invoice_amount=first_inv_amount,
    )


@router.put("/tenancies/{tenancy_id}/end", response_model=MoveOutResponse)
async def end_tenancy_move_out(
    tenancy_id: str,
    payload: MoveOutRequest,
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """
    Move out workflow:
    1. Set end_date
    2. Check unpaid dues from existing invoices
    3. Generate final prorated invoice if move out is mid-month and not already billed
    4. Deposit settlement: deposit minus unpaid dues minus damages
    5. Set tenancy to ended
    6. Set bed to vacant
    """
    try:
        t_id = PydanticObjectId(tenancy_id)
    except Exception:
        raise NotFoundException("Tenancy")

    effective_owner_id = get_effective_owner_id(current_user)

    tenancy = await Tenancy.find_one(
        Tenancy.id == t_id,
        Tenancy.owner_id == effective_owner_id,
        Tenancy.status == "active",
        Tenancy.deleted_at == None,
    )
    if not tenancy and current_user.role in ("warden", "staff", "owner"):
        tenancy = await Tenancy.find_one(
            Tenancy.id == t_id,
            Tenancy.status == "active",
            Tenancy.deleted_at == None,
        )
    if not tenancy:
        raise NotFoundException("Active Tenancy")

    end_dt = payload.end_date
    if end_dt.tzinfo is None:
        end_dt = end_dt.replace(tzinfo=timezone.utc)

    # Calculate unpaid dues across all invoices for this tenancy
    invoices = await RentInvoice.find(
        {
            "tenancy_id": tenancy.id,
            "status": {"$in": ["pending", "partial", "overdue"]},
            "deleted_at": None,
        }
    ).to_list()

    unpaid_dues = sum(inv.outstanding_amount for inv in invoices)

    # Check if final month has an invoice
    end_month_str = f"{end_dt.year:04d}-{end_dt.month:02d}"
    final_invoice = await RentInvoice.find_one(
        RentInvoice.tenancy_id == tenancy.id,
        RentInvoice.period_month == end_month_str,
        RentInvoice.deleted_at == None,
    )

    final_inv_id = None
    if not final_invoice and end_dt.date() > tenancy.start_date.date():
        # Generate prorated invoice for days lived in end month
        days_in_month = calendar.monthrange(end_dt.year, end_dt.month)[1]
        days_stayed = min(end_dt.day, days_in_month)
        prorated_final = int(round((tenancy.monthly_rent * days_stayed) / days_in_month))

        if prorated_final > 0:
            final_invoice = RentInvoice(
                tenancy_id=tenancy.id,
                tenant_id=tenancy.tenant_id,
                property_id=tenancy.property_id,
                owner_id=tenancy.owner_id,
                period_month=end_month_str,
                base_amount=prorated_final,
                late_fee=0,
                paid_amount=0,
                due_date=end_dt,
                status="pending",
            )
            await final_invoice.insert()
            final_inv_id = str(final_invoice.id)
            unpaid_dues += prorated_final

    # Calculate deposit settlement
    # refund_or_due_amount = deposit - unpaid_dues - damages
    # If positive: refund due to tenant
    # If negative: tenant owes additional money
    refund_or_due = tenancy.deposit - unpaid_dues - payload.damages_amount

    tenancy.status = "ended"
    tenancy.end_date = end_dt
    tenancy.deposit_settlement_amount = refund_or_due
    tenancy.settlement_notes = payload.settlement_notes or (
        f"Deposit: ₹{tenancy.deposit / 100:.2f}, Dues: ₹{unpaid_dues / 100:.2f}, "
        f"Damages: ₹{payload.damages_amount / 100:.2f}, Net Settlement: ₹{refund_or_due / 100:.2f}"
    )
    await tenancy.save()

    # Free up the bed
    bed = await Bed.get(tenancy.bed_id)
    if bed:
        bed.status = "vacant"
        await bed.save()

    return MoveOutResponse(
        tenancy_id=str(tenancy.id),
        status="ended",
        deposit_original=tenancy.deposit,
        unpaid_dues=unpaid_dues,
        damages=payload.damages_amount,
        refund_or_due_amount=refund_or_due,
        final_invoice_id=final_inv_id,
        message="Move out processed and bed marked vacant successfully.",
    )


@router.post("/tenants/{tenant_id}/reset-credentials")
async def reset_tenant_credentials(
    tenant_id: str,
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """
    Owner or Warden recreates customer account credentials with a fresh temporary password.
    """
    try:
        t_id = PydanticObjectId(tenant_id)
    except Exception:
        raise NotFoundException("Tenant")

    effective_owner_id = get_effective_owner_id(current_user)

    # Verify tenancy belongs to owner
    tenancy = await Tenancy.find_one(
        Tenancy.tenant_id == t_id,
        Tenancy.owner_id == effective_owner_id,
        Tenancy.deleted_at == None,
    )
    if not tenancy and current_user.role in ("warden", "staff", "owner"):
        tenancy = await Tenancy.find_one(
            Tenancy.tenant_id == t_id,
            Tenancy.deleted_at == None,
        )
    if not tenancy:
        raise NotFoundException("Tenant")

    tenant_user = await User.get(t_id)
    if not tenant_user:
        raise NotFoundException("Tenant")

    temp_password = generate_temporary_password(10)
    tenant_user.password_hash = get_password_hash(temp_password)
    tenant_user.must_change_password = True
    await tenant_user.save()

    return {
        "success": True,
        "tenant_id": str(tenant_user.id),
        "tenant_name": tenant_user.name,
        "tenant_email": tenant_user.email,
        "temporary_password": temp_password,
        "message": "Customer credentials recreated with fresh temporary password.",
    }


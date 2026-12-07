from typing import List, Optional
from fastapi import APIRouter, Depends
from app.core.deps import require_role
from app.models.bed import Bed
from app.models.invoice import RentInvoice
from app.models.property import Property
from app.models.room import Room
from app.models.tenancy import Tenancy
from app.models.user import User
from app.schemas.invoice import InvoiceResponse
from app.schemas.tenancy import TenancyResponse

router = APIRouter()


@router.get("/tenancy", response_model=Optional[TenancyResponse])
async def get_my_active_tenancy(current_user: User = Depends(require_role("tenant"))):
    """Returns active tenancy for the logged-in tenant."""
    tenancy = await Tenancy.find_one(
        Tenancy.tenant_id == current_user.id,
        Tenancy.status == "active",
        Tenancy.deleted_at == None,
    )
    if not tenancy:
        return None

    prop = await Property.get(tenancy.property_id)
    bed = await Bed.get(tenancy.bed_id)
    room = await Room.get(bed.room_id) if bed else None

    return TenancyResponse(
        id=str(tenancy.id),
        tenant_id=str(tenancy.tenant_id),
        tenant_name=current_user.name,
        tenant_email=current_user.email,
        tenant_phone=current_user.phone,
        property_id=str(tenancy.property_id),
        property_name=prop.name if prop else "Unknown",
        room_id=str(room.id) if room else None,
        room_no=room.room_no if room else None,
        bed_id=str(tenancy.bed_id),
        bed_label=bed.label if bed else "Unknown",
        monthly_rent=tenancy.monthly_rent,
        deposit=tenancy.deposit,
        due_day=tenancy.due_day,
        start_date=tenancy.start_date,
        end_date=tenancy.end_date,
        status=tenancy.status,
        deposit_settlement_amount=tenancy.deposit_settlement_amount,
        settlement_notes=tenancy.settlement_notes,
        created_at=tenancy.created_at,
    )


@router.get("/invoices", response_model=List[InvoiceResponse])
async def get_my_invoices(current_user: User = Depends(require_role("tenant"))):
    """Returns all invoices for the logged-in tenant."""
    invoices = (
        await RentInvoice.find(
            RentInvoice.tenant_id == current_user.id,
            RentInvoice.deleted_at == None,
        )
        .sort("-due_date")
        .to_list()
    )

    results = []
    for inv in invoices:
        prop = await Property.get(inv.property_id)
        results.append(
            InvoiceResponse(
                id=str(inv.id),
                tenancy_id=str(inv.tenancy_id),
                tenant_id=str(inv.tenant_id),
                tenant_name=current_user.name,
                tenant_phone=current_user.phone,
                property_id=str(inv.property_id),
                property_name=prop.name if prop else "Unknown",
                room_no=None,
                period_month=inv.period_month,
                base_amount=inv.base_amount,
                late_fee=inv.late_fee,
                paid_amount=inv.paid_amount,
                total_amount=inv.total_amount,
                outstanding_amount=inv.outstanding_amount,
                due_date=inv.due_date,
                status=inv.status,
                reminders_sent=inv.reminders_sent,
                created_at=inv.created_at,
            )
        )
    return results

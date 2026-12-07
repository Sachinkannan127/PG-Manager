from typing import List, Optional
from fastapi import APIRouter, Depends, Query, Response
from beanie import PydanticObjectId

from app.core.deps import get_current_user, get_effective_owner_id, require_role
from app.core.errors import BadRequestException, NotFoundException
from app.models.bed import Bed
from app.models.invoice import RentInvoice
from app.models.payment import Payment
from app.models.property import Property
from app.models.room import Room
from app.models.tenancy import Tenancy
from app.models.user import User
from app.schemas.invoice import (
    InvoiceResponse,
    ManualPaymentRequest,
    ManualPaymentResponse,
)
from app.services.receipts import generate_invoice_receipt_pdf

router = APIRouter()


async def _enrich_invoice(inv: RentInvoice) -> InvoiceResponse:
    tenant = await User.get(inv.tenant_id)
    prop = await Property.get(inv.property_id)
    tenancy = await Tenancy.get(inv.tenancy_id)
    room_no = None
    if tenancy:
        bed = await Bed.get(tenancy.bed_id)
        if bed:
            room = await Room.get(bed.room_id)
            if room:
                room_no = room.room_no

    return InvoiceResponse(
        id=str(inv.id),
        tenancy_id=str(inv.tenancy_id),
        tenant_id=str(inv.tenant_id),
        tenant_name=tenant.name if tenant else "Unknown",
        tenant_phone=tenant.phone if tenant else "Unknown",
        property_id=str(inv.property_id),
        property_name=prop.name if prop else "Unknown",
        room_no=room_no,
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


@router.get("", response_model=List[InvoiceResponse])
async def list_invoices(
    period_month: Optional[str] = Query(None, description="Format: YYYY-MM"),
    status_filter: Optional[str] = Query(None, alias="status"),
    property_id: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
):
    """
    List invoices:
    - Owners & Wardens see all invoices across their properties
    - Tenants see only their own invoices
    Strict ownership checks applied.
    """
    query = {"deleted_at": None}

    if current_user.role in ("owner", "warden", "staff"):
        query["owner_id"] = get_effective_owner_id(current_user)
    elif current_user.role in ("tenant", "customer"):
        query["tenant_id"] = current_user.id
    else:
        return []

    if period_month:
        query["period_month"] = period_month

    if status_filter and status_filter != "all":
        query["status"] = status_filter

    if property_id:
        try:
            query["property_id"] = PydanticObjectId(property_id)
        except Exception:
            return []

    invoices = await RentInvoice.find(query).sort("-due_date").to_list()
    return [await _enrich_invoice(inv) for inv in invoices]


@router.get("/{invoice_id}", response_model=InvoiceResponse)
async def get_invoice(
    invoice_id: str,
    current_user: User = Depends(get_current_user),
):
    """Get single invoice details. Strict ownership check (returns 404 for other's documents)."""
    try:
        inv_id = PydanticObjectId(invoice_id)
    except Exception:
        raise NotFoundException("Invoice")

    query = {"_id": inv_id, "deleted_at": None}
    if current_user.role in ("owner", "warden", "staff"):
        query["owner_id"] = get_effective_owner_id(current_user)
    elif current_user.role in ("tenant", "customer"):
        query["tenant_id"] = current_user.id
    else:
        raise NotFoundException("Invoice")

    invoice = await RentInvoice.find_one(query)
    if not invoice:
        raise NotFoundException("Invoice")

    return await _enrich_invoice(invoice)


@router.post("/{invoice_id}/manual-payment", response_model=ManualPaymentResponse)
async def record_manual_payment(
    invoice_id: str,
    payload: ManualPaymentRequest,
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """
    Owner or Warden records manual Cash or UPI payment.
    Rejects payment above outstanding balance.
    Updates paid_amount and sets status.
    """
    try:
        inv_id = PydanticObjectId(invoice_id)
    except Exception:
        raise NotFoundException("Invoice")

    effective_owner_id = get_effective_owner_id(current_user)

    invoice = await RentInvoice.find_one(
        RentInvoice.id == inv_id,
        RentInvoice.owner_id == effective_owner_id,
        RentInvoice.deleted_at == None,
    )
    if not invoice:
        raise NotFoundException("Invoice")

    outstanding = invoice.outstanding_amount
    if outstanding <= 0:
        raise BadRequestException("Invoice is already fully paid")

    if payload.amount > outstanding:
        raise BadRequestException(
            f"Payment amount ₹{payload.amount / 100:.2f} exceeds outstanding balance ₹{outstanding / 100:.2f}"
        )

    # Record payment
    payment = Payment(
        invoice_id=invoice.id,
        amount=payload.amount,
        method=payload.method,
        status="captured",
        recorded_by=current_user.id,
    )
    await payment.insert()

    new_paid = invoice.paid_amount + payload.amount
    total_due = invoice.total_amount
    new_status = "paid" if new_paid >= total_due else "partial"

    invoice.paid_amount = new_paid
    invoice.status = new_status
    await invoice.save()

    return ManualPaymentResponse(
        payment_id=str(payment.id),
        invoice_id=str(invoice.id),
        amount=payload.amount,
        new_paid_amount=new_paid,
        outstanding_amount=invoice.outstanding_amount,
        invoice_status=new_status,
        message="Manual payment recorded successfully.",
    )


@router.get("/{invoice_id}/receipt")
async def download_receipt_pdf(
    invoice_id: str,
    current_user: User = Depends(get_current_user),
):
    """Generates and downloads a clean, professional PDF receipt using ReportLab."""
    try:
        inv_id = PydanticObjectId(invoice_id)
    except Exception:
        raise NotFoundException("Invoice")

    query = {"_id": inv_id, "deleted_at": None}
    if current_user.role == "owner":
        query["owner_id"] = current_user.id
    elif current_user.role == "tenant":
        query["tenant_id"] = current_user.id
    else:
        raise NotFoundException("Invoice")

    invoice = await RentInvoice.find_one(query)
    if not invoice:
        raise NotFoundException("Invoice")

    tenant = await User.get(invoice.tenant_id)
    prop = await Property.get(invoice.property_id)
    tenancy = await Tenancy.get(invoice.tenancy_id)
    room_no = "N/A"
    if tenancy:
        bed = await Bed.get(tenancy.bed_id)
        if bed:
            room = await Room.get(bed.room_id)
            if room:
                room_no = room.room_no

    # Fetch captured payments for this invoice
    captured_payments = (
        await Payment.find(
            Payment.invoice_id == invoice.id,
            Payment.status == "captured",
        )
        .sort("created_at")
        .to_list()
    )

    payments_data = [
        {
            "date": p.created_at.strftime("%d-%b-%Y"),
            "method": p.method,
            "ref_id": p.razorpay_payment_id or str(p.id),
            "amount_paise": p.amount,
        }
        for p in captured_payments
    ]

    pdf_bytes = generate_invoice_receipt_pdf(
        invoice_id=str(invoice.id),
        period_month=invoice.period_month,
        property_name=prop.name if prop else "PG Hostel",
        property_address=f"{prop.address}, {prop.city}" if prop else "",
        tenant_name=tenant.name if tenant else "Tenant",
        tenant_phone=tenant.phone if tenant else "",
        room_no=room_no,
        base_amount_paise=invoice.base_amount,
        late_fee_paise=invoice.late_fee,
        paid_amount_paise=invoice.paid_amount,
        due_date=invoice.due_date,
        status=invoice.status,
        payments=payments_data,
    )

    filename = f"receipt_{invoice.period_month}_{str(invoice.id)[-6:]}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )

import json
import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, Header, Query, Request
from beanie import PydanticObjectId

from app.core.config import settings
from app.core.deps import require_role
from app.core.errors import BadRequestException, NotFoundException, UnauthorizedException
from app.models.bed import Bed
from app.models.invoice import RentInvoice
from app.models.payment import Payment
from app.models.property import Property
from app.models.room import Room
from app.models.tenancy import Tenancy
from app.models.user import User
from app.schemas.payment import (
    CreateOrderRequest,
    CreateOrderResponse,
    PaymentDetailResponse,
    VerifyPaymentRequest,
)
from app.services.payments import (
    create_razorpay_order_for_invoice,
    mark_payment_captured,
    mark_payment_failed,
    verify_razorpay_signature,
    verify_webhook_signature,
)

router = APIRouter()
logger = logging.getLogger("payments_router")


@router.post("/order", response_model=CreateOrderResponse)
async def create_payment_order(
    payload: CreateOrderRequest,
    current_user: User = Depends(require_role("tenant")),
):
    """
    Tenant initiates an online payment order via Razorpay:
    1. Verifies invoice belongs to logged-in tenant
    2. Validates amount
    3. Creates Razorpay order
    4. Inserts 'created' Payment record
    """
    try:
        inv_id = PydanticObjectId(payload.invoice_id)
    except Exception:
        raise NotFoundException("Invoice")

    invoice = await RentInvoice.find_one(
        RentInvoice.id == inv_id,
        RentInvoice.tenant_id == current_user.id,
        RentInvoice.deleted_at == None,
    )
    if not invoice:
        # Check if invoice belongs to this tenant by email / active tenancy
        alt_invoice = await RentInvoice.find_one(RentInvoice.id == inv_id, RentInvoice.deleted_at == None)
        if alt_invoice:
            tenant_record = await User.get(alt_invoice.tenant_id)
            if tenant_record and tenant_record.email.lower() == current_user.email.lower():
                alt_invoice.tenant_id = current_user.id
                await alt_invoice.save()
                invoice = alt_invoice
            else:
                raise NotFoundException("Invoice")
        else:
            raise NotFoundException("Invoice")

    order_id, pay_amount = await create_razorpay_order_for_invoice(
        invoice=invoice,
        amount_override=payload.amount,
    )

    return CreateOrderResponse(
        order_id=order_id,
        amount=pay_amount,
        currency="INR",
        key_id=settings.RAZORPAY_KEY_ID,
        invoice_id=str(invoice.id),
        tenant_name=current_user.name,
        tenant_email=current_user.email,
        tenant_phone=current_user.phone,
    )


@router.post("/verify")
async def verify_payment(
    payload: VerifyPaymentRequest,
    current_user: User = Depends(require_role("tenant")),
):
    """
    Validates Razorpay payment signature from client checkout.
    Calls idempotent mark_payment_captured() to atomically credit invoice.
    """
    is_valid = verify_razorpay_signature(
        order_id=payload.razorpay_order_id,
        payment_id=payload.razorpay_payment_id,
        signature=payload.razorpay_signature,
    )
    if not is_valid:
        raise BadRequestException("Invalid payment signature verification")

    payment = await mark_payment_captured(
        payment_id_or_order_id=payload.razorpay_order_id,
        razorpay_payment_id=payload.razorpay_payment_id,
    )

    return {
        "status": "success",
        "message": "Payment verified and credited successfully.",
        "payment_id": str(payment.id) if payment else None,
    }


@router.post("/webhook")
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: str = Header(None, alias="X-Razorpay-Signature"),
):
    """
    Razorpay Webhook handler:
    1. Reads RAW body
    2. Verifies HMAC-SHA256 signature with webhook secret
    3. Handles payment.captured and payment.failed
    4. Calls idempotent mark_payment_captured()
    """
    raw_body = await request.body()

    # If secret is set in config, verify signature
    if (
        settings.RAZORPAY_WEBHOOK_SECRET
        and settings.RAZORPAY_WEBHOOK_SECRET != "placeholder_webhook_secret"
    ):
        if not x_razorpay_signature or not verify_webhook_signature(raw_body, x_razorpay_signature):
            logger.warning("Razorpay webhook signature verification failed")
            raise UnauthorizedException("Invalid webhook signature")

    try:
        data = json.loads(raw_body.decode("utf-8"))
    except Exception:
        raise BadRequestException("Invalid webhook JSON payload")

    event = data.get("event")
    payload = data.get("payload", {})
    payment_entity = payload.get("payment", {}).get("entity", {})

    order_id = payment_entity.get("order_id")
    payment_id = payment_entity.get("id")

    logger.info(f"Received webhook event '{event}' for order '{order_id}'")

    if event == "payment.captured" and order_id:
        await mark_payment_captured(
            payment_id_or_order_id=order_id,
            razorpay_payment_id=payment_id,
        )
    elif event == "payment.failed" and order_id:
        await mark_payment_failed(order_id)

    return {"status": "ok"}


@router.get("", response_model=List[PaymentDetailResponse])
async def list_payments(
    limit: int = Query(50, ge=1, le=200),
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """
    List recent payments captured across properties.
    Visible to both Owners and Wardens in real time.
    """
    payments = await Payment.find(Payment.status == "captured").sort("-created_at").limit(limit).to_list()
    results = []

    for p in payments:
        inv = await RentInvoice.get(p.invoice_id)
        if not inv:
            continue

        tenant = await User.get(inv.tenant_id)
        prop = await Property.get(inv.property_id)
        room_no = None

        if inv.tenancy_id:
            tenancy = await Tenancy.get(inv.tenancy_id)
            if tenancy:
                bed = await Bed.get(tenancy.bed_id)
                if bed:
                    room = await Room.get(bed.room_id)
                    if room:
                        room_no = room.room_no

        results.append(
            PaymentDetailResponse(
                id=str(p.id),
                invoice_id=str(p.invoice_id),
                tenant_name=tenant.name if tenant else "Customer",
                tenant_phone=tenant.phone if tenant else None,
                property_name=prop.name if prop else "Hostel",
                room_no=room_no,
                period_month=inv.period_month,
                amount=p.amount,
                method=p.method,
                razorpay_order_id=p.razorpay_order_id,
                razorpay_payment_id=p.razorpay_payment_id,
                status=p.status,
                created_at=p.created_at,
            )
        )

    return results


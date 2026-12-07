import json
import hmac
import hashlib
from datetime import datetime, timezone, timedelta
import pytest
from httpx import AsyncClient

from app.core.config import settings
from app.models.bed import Bed
from app.models.invoice import RentInvoice
from app.models.property import Property
from app.models.room import Room
from app.models.tenancy import Tenancy
from app.models.user import User


@pytest.mark.asyncio
async def test_razorpay_payment_and_webhook_idempotency(
    owner_user: User,
    tenant_a: User,
    tenant_a_client: AsyncClient,
    client: AsyncClient,
):
    # Setup
    prop = Property(
        owner_id=owner_user.id,
        name="Pay Test PG",
        address="Indiranagar",
        city="Bengaluru",
    )
    await prop.insert()

    room = Room(property_id=prop.id, owner_id=owner_user.id, room_no="101", rent_amount=1500000)
    await room.insert()

    bed = Bed(
        room_id=room.id,
        property_id=prop.id,
        owner_id=owner_user.id,
        label="Bed 1",
        status="occupied",
    )
    await bed.insert()

    now = datetime.now(timezone.utc)
    tenancy = Tenancy(
        tenant_id=tenant_a.id,
        bed_id=bed.id,
        property_id=prop.id,
        owner_id=owner_user.id,
        monthly_rent=1500000,
        deposit=3000000,
        due_day=5,
        start_date=now - timedelta(days=30),
        status="active",
    )
    await tenancy.insert()

    invoice = RentInvoice(
        tenancy_id=tenancy.id,
        tenant_id=tenant_a.id,
        property_id=prop.id,
        owner_id=owner_user.id,
        period_month=f"{now.year:04d}-{now.month:02d}",
        base_amount=1500000,  # ₹15,000
        late_fee=0,
        paid_amount=0,
        due_date=now + timedelta(days=5),
        status="pending",
    )
    await invoice.insert()

    # 1. Create order
    order_res = await tenant_a_client.post(
        "/api/payments/order",
        json={"invoice_id": str(invoice.id), "amount": 1500000},
    )
    assert order_res.status_code == 200, order_res.text
    order_data = order_res.json()
    order_id = order_data["order_id"]
    assert order_data["amount"] == 1500000

    # 2. Simulate Razorpay Webhook Payload
    webhook_payload = {
        "entity": "event",
        "account_id": "acc_demo",
        "event": "payment.captured",
        "contains": ["payment"],
        "payload": {
            "payment": {
                "entity": {
                    "id": "pay_test_razorpay_99999",
                    "entity": "payment",
                    "amount": 1500000,
                    "currency": "INR",
                    "status": "captured",
                    "order_id": order_id,
                }
            }
        },
    }
    raw_payload_bytes = json.dumps(webhook_payload).encode("utf-8")
    sig = hmac.new(
        settings.RAZORPAY_WEBHOOK_SECRET.encode("utf-8"),
        raw_payload_bytes,
        hashlib.sha256,
    ).hexdigest()

    headers = {
        "X-Razorpay-Signature": sig,
        "Content-Type": "application/json",
    }

    # 3. Send Webhook First Time
    hook_res_1 = await client.post(
        "/api/payments/webhook", content=raw_payload_bytes, headers=headers
    )
    assert hook_res_1.status_code == 200

    # Verify invoice is credited
    updated_inv_1 = await RentInvoice.get(invoice.id)
    assert updated_inv_1.paid_amount == 1500000
    assert updated_inv_1.status == "paid"

    # 4. Idempotency Test: Send the exact same webhook a second time!
    hook_res_2 = await client.post(
        "/api/payments/webhook", content=raw_payload_bytes, headers=headers
    )
    assert hook_res_2.status_code == 200

    # Verify invoice paid_amount did NOT double to 3000000!
    updated_inv_2 = await RentInvoice.get(invoice.id)
    assert updated_inv_2.paid_amount == 1500000  # Still exactly ₹15,000!


@pytest.mark.asyncio
async def test_verify_payment_simulated_checkout(
    owner_user: User,
    tenant_a: User,
    tenant_a_client: AsyncClient,
):
    now = datetime.now(timezone.utc)
    invoice = RentInvoice(
        tenancy_id=None,
        tenant_id=tenant_a.id,
        property_id=None,
        owner_id=owner_user.id,
        period_month=f"{now.year:04d}-{now.month:02d}",
        base_amount=1000000,
        late_fee=0,
        paid_amount=0,
        due_date=now + timedelta(days=5),
        status="pending",
    )
    await invoice.insert()

    # 1. Tenant creates payment order
    order_res = await tenant_a_client.post(
        "/api/payments/order",
        json={"invoice_id": str(invoice.id), "amount": 1000000},
    )
    assert order_res.status_code == 200
    order_id = order_res.json()["order_id"]

    # 2. Invalid signature returns 400
    bad_res = await tenant_a_client.post(
        "/api/payments/verify",
        json={
            "razorpay_order_id": order_id,
            "razorpay_payment_id": "pay_real_invalid",
            "razorpay_signature": "invalid_signature_string",
        },
    )
    assert bad_res.status_code == 400

    # 3. Simulated dev checkout returns 200 and marks invoice as paid
    verify_res = await tenant_a_client.post(
        "/api/payments/verify",
        json={
            "razorpay_order_id": order_id,
            "razorpay_payment_id": "pay_sim_123456789",
            "razorpay_signature": "mock_signature_dev_pass",
        },
    )
    assert verify_res.status_code == 200, verify_res.text
    assert verify_res.json()["status"] == "success"

    # Verify invoice status
    inv = await RentInvoice.get(invoice.id)
    assert inv.status == "paid"
    assert inv.paid_amount == 1000000
    assert inv.outstanding_amount == 0


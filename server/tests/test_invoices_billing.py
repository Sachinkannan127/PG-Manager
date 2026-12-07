from datetime import datetime, timezone, timedelta
import pytest
from httpx import AsyncClient
from app.models.invoice import RentInvoice
from app.models.property import Property
from app.models.room import Room
from app.models.bed import Bed
from app.models.tenancy import Tenancy
from app.models.user import User


@pytest.mark.asyncio
async def test_invoice_ownership_and_isolation(
    owner_user: User,
    tenant_a: User,
    tenant_b: User,
    tenant_a_client: AsyncClient,
    tenant_b_client: AsyncClient,
    owner_client: AsyncClient,
):
    # Setup Property, Room, Bed, Tenancy for Tenant A
    prop = Property(
        owner_id=owner_user.id,
        name="Alpha PG",
        address="Koramangala",
        city="Bengaluru",
        late_fee_per_day=5000,
        grace_days=5,
    )
    await prop.insert()

    room = Room(
        property_id=prop.id,
        owner_id=owner_user.id,
        room_no="101",
        rent_amount=1000000,
    )
    await room.insert()

    bed_a = Bed(
        room_id=room.id,
        property_id=prop.id,
        owner_id=owner_user.id,
        label="Bed 1",
        status="occupied",
    )
    await bed_a.insert()

    now = datetime.now(timezone.utc)
    tenancy_a = Tenancy(
        tenant_id=tenant_a.id,
        bed_id=bed_a.id,
        property_id=prop.id,
        owner_id=owner_user.id,
        monthly_rent=1000000,
        deposit=2000000,
        due_day=5,
        start_date=now - timedelta(days=60),
        status="active",
    )
    await tenancy_a.insert()

    inv_a = RentInvoice(
        tenancy_id=tenancy_a.id,
        tenant_id=tenant_a.id,
        property_id=prop.id,
        owner_id=owner_user.id,
        period_month=f"{now.year:04d}-{now.month:02d}",
        base_amount=1000000,
        late_fee=0,
        paid_amount=0,
        due_date=now + timedelta(days=5),
        status="pending",
    )
    await inv_a.insert()

    # Tenant A can view their own invoice
    res_a = await tenant_a_client.get(f"/api/invoices/{inv_a.id}")
    assert res_a.status_code == 200
    assert res_a.json()["id"] == str(inv_a.id)

    # Tenant B tries to view Tenant A's invoice -> Must return 404 (not 403, for strict security)
    res_b = await tenant_b_client.get(f"/api/invoices/{inv_a.id}")
    assert res_b.status_code == 404

    # Owner can view invoice
    res_owner = await owner_client.get(f"/api/invoices/{inv_a.id}")
    assert res_owner.status_code == 200

    # Owner records manual payment
    # 1. Reject payment greater than outstanding
    excess_pay = await owner_client.post(
        f"/api/invoices/{inv_a.id}/manual-payment",
        json={"amount": 2000000, "method": "cash"},
    )
    assert excess_pay.status_code == 400

    # 2. Record partial payment: ₹4,000 (400,000 paise)
    partial_pay = await owner_client.post(
        f"/api/invoices/{inv_a.id}/manual-payment",
        json={"amount": 400000, "method": "cash"},
    )
    assert partial_pay.status_code == 200
    assert partial_pay.json()["new_paid_amount"] == 400000
    assert partial_pay.json()["invoice_status"] == "partial"

    # 3. Pay remaining balance: ₹6,000 (600,000 paise)
    full_pay = await owner_client.post(
        f"/api/invoices/{inv_a.id}/manual-payment",
        json={"amount": 600000, "method": "upi_manual"},
    )
    assert full_pay.status_code == 200
    assert full_pay.json()["new_paid_amount"] == 1000000
    assert full_pay.json()["invoice_status"] == "paid"

    # 4. Download PDF receipt
    pdf_res = await tenant_a_client.get(f"/api/invoices/{inv_a.id}/receipt")
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert len(pdf_res.content) > 1000  # Valid generated PDF file

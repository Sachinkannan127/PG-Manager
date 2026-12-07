from datetime import datetime, timezone
import pytest
from httpx import AsyncClient
from app.models.bed import Bed


@pytest.mark.asyncio
async def test_tenant_onboarding_proration_and_double_assignment(
    owner_client: AsyncClient,
):
    # 1. Create Property
    prop_res = await owner_client.post(
        "/api/properties",
        json={
            "name": "Cozy PG",
            "address": "45 Green Road",
            "city": "Bengaluru",
            "late_fee_per_day": 5000,
            "grace_days": 5,
        },
    )
    assert prop_res.status_code == 201
    prop_id = prop_res.json()["id"]

    # 2. Create Room with 1 bed
    room_res = await owner_client.post(
        f"/api/properties/{prop_id}/rooms",
        json={
            "room_no": "A-101",
            "floor": 1,
            "type": "single",
            "rent_amount": 1000000,  # ₹10,000
            "bed_count": 1,
        },
    )
    assert room_res.status_code == 201
    room_data = room_res.json()
    room_id = room_data["id"]
    bed_id = room_data["beds"][0]["id"]

    # 3. Onboard Tenant mid-month (16th of November 2026: 15 days of 30)
    move_in_dt = datetime(2026, 11, 16, 10, 0, 0, tzinfo=timezone.utc)
    onboard_res = await owner_client.post(
        "/api/tenancies",
        json={
            "property_id": prop_id,
            "room_id": room_id,
            "bed_id": bed_id,
            "name": "Arjun Kumar",
            "email": "arjun.k@example.com",
            "phone": "+919876500111",
            "emergency_contact": "+919876500999",
            "monthly_rent": 1000000,  # ₹10,000
            "deposit": 2000000,  # ₹20,000
            "due_day": 5,
            "start_date": move_in_dt.isoformat(),
        },
    )
    assert onboard_res.status_code == 201, onboard_res.text
    onboard_data = onboard_res.json()
    assert onboard_data["temporary_password"] is not None
    assert onboard_data["first_invoice_amount"] == 500000  # Exactly half of ₹10,000 (₹5,000)
    tenancy_id = onboard_data["tenancy_id"]

    # Check bed is occupied
    bed = await Bed.get(bed_id)
    assert bed.status == "occupied"

    # 4. Double assignment prevention:
    # Attempting to assign another tenant to the same occupied bed MUST fail (409 Conflict)
    duplicate_onboard = await owner_client.post(
        "/api/tenancies",
        json={
            "property_id": prop_id,
            "room_id": room_id,
            "bed_id": bed_id,
            "name": "Second Tenant",
            "email": "second.t@example.com",
            "phone": "+919876500222",
            "monthly_rent": 1000000,
            "deposit": 2000000,
            "due_day": 5,
            "start_date": move_in_dt.isoformat(),
        },
    )
    assert duplicate_onboard.status_code == 409

    # 5. Move-out workflow:
    # End tenancy, record damages, check deposit settlement
    end_dt = datetime(2026, 12, 15, 18, 0, 0, tzinfo=timezone.utc)
    move_out_res = await owner_client.put(
        f"/api/tenancies/{tenancy_id}/end",
        json={
            "end_date": end_dt.isoformat(),
            "damages_amount": 200000,  # ₹2,000 damages
            "settlement_notes": "Wall painting required after move out",
        },
    )
    assert move_out_res.status_code == 200, move_out_res.text
    move_out_data = move_out_res.json()
    assert move_out_data["status"] == "ended"
    assert move_out_data["damages"] == 200000

    # Bed should now be vacant again
    bed_after = await Bed.get(bed_id)
    assert bed_after.status == "vacant"


@pytest.mark.asyncio
async def test_warden_can_onboard_tenant_without_404(
    owner_client: AsyncClient,
    client: AsyncClient,
    app,
):
    # 1. Owner creates Property & Room with 1 bed
    prop_res = await owner_client.post(
        "/api/properties",
        json={
            "name": "Warden Onboard PG",
            "address": "88 City Center",
            "city": "Bengaluru",
            "late_fee_per_day": 5000,
            "grace_days": 5,
        },
    )
    assert prop_res.status_code == 201
    prop_id = prop_res.json()["id"]

    room_res = await owner_client.post(
        f"/api/properties/{prop_id}/rooms",
        json={
            "room_no": "B-202",
            "floor": 2,
            "type": "single",
            "rent_amount": 1200000,
            "bed_count": 1,
        },
    )
    assert room_res.status_code == 201
    room_data = room_res.json()
    room_id = room_data["id"]
    bed_id = room_data["beds"][0]["id"]

    # 2. Warden registers
    from httpx import ASGITransport

    warden_reg = await client.post(
        "/api/auth/register",
        json={
            "name": "Warden Sunita",
            "email": "sunita.warden@example.com",
            "phone": "+919988776611",
            "password": "SunitaWarden@123",
            "role": "warden",
        },
    )
    assert warden_reg.status_code == 201
    w_token = warden_reg.json()["access_token"]

    transport = ASGITransport(app=app)
    warden_client = AsyncClient(
        transport=transport,
        base_url="http://test",
        headers={"Authorization": f"Bearer {w_token}"},
    )

    # 3. Warden onboards customer into the owner's property
    move_in_dt = datetime.now(timezone.utc)
    onboard_res = await warden_client.post(
        "/api/tenancies",
        json={
            "property_id": prop_id,
            "room_id": room_id,
            "bed_id": bed_id,
            "name": "Rahul Resident",
            "email": "rahul.res@example.com",
            "phone": "+919988771122",
            "monthly_rent": 1200000,
            "deposit": 2400000,
            "due_day": 5,
            "start_date": move_in_dt.isoformat(),
        },
    )
    # Must succeed with 201, never 404
    assert onboard_res.status_code == 201, onboard_res.text
    data = onboard_res.json()
    assert data["tenant_name"] == "Rahul Resident"
    assert data["bed_id"] == bed_id

    # Check bed is occupied
    bed = await Bed.get(bed_id)
    assert bed.status == "occupied"

    await warden_client.aclose()


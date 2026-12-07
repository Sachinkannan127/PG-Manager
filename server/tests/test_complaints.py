from datetime import datetime, timezone, timedelta
import pytest
from httpx import AsyncClient
from app.models.bed import Bed
from app.models.property import Property
from app.models.room import Room
from app.models.tenancy import Tenancy
from app.models.user import User


@pytest.mark.asyncio
async def test_complaint_full_lifecycle_and_reopen(
    owner_user: User,
    staff_user: User,
    tenant_a: User,
    tenant_a_client: AsyncClient,
    owner_client: AsyncClient,
    staff_client: AsyncClient,
):
    # Setup Tenancy for Tenant A
    prop = Property(owner_id=owner_user.id, name="Civic PG", address="HSR", city="Bengaluru")
    await prop.insert()

    room = Room(property_id=prop.id, owner_id=owner_user.id, room_no="101", rent_amount=1000000)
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
        monthly_rent=1000000,
        deposit=2000000,
        due_day=5,
        start_date=now - timedelta(days=10),
        status="active",
    )
    await tenancy.insert()

    # 1. Tenant A raises complaint
    create_res = await tenant_a_client.post(
        "/api/complaints",
        json={
            "category": "Plumbing",
            "title": "Shower leak",
            "description": "Continuous leak in bathroom shower",
            "priority": "high",
            "photos": [],
        },
    )
    assert create_res.status_code == 201, create_res.text
    c_data = create_res.json()
    complaint_id = c_data["id"]
    assert c_data["status"] == "open"
    assert len(c_data["comments"]) == 1
    assert c_data["comments"][0]["is_status_log"] is True

    # 2. Owner assigns complaint to Staff
    assign_res = await owner_client.patch(
        f"/api/complaints/{complaint_id}/assign",
        json={"assigned_to": str(staff_user.id), "comment": "Assigned to Ramesh"},
    )
    assert assign_res.status_code == 200
    assert assign_res.json()["status"] == "assigned"
    assert assign_res.json()["assigned_to"] == str(staff_user.id)

    # 3. Staff updates status to in_progress
    prog_res = await staff_client.patch(
        f"/api/complaints/{complaint_id}/status",
        json={"status": "in_progress", "comment": "Plumber arrived on site"},
    )
    assert prog_res.status_code == 200
    assert prog_res.json()["status"] == "in_progress"

    # 4. Staff marks resolved
    resolve_res = await staff_client.patch(
        f"/api/complaints/{complaint_id}/status",
        json={"status": "resolved", "comment": "Washer replaced, leak stopped"},
    )
    assert resolve_res.status_code == 200
    assert resolve_res.json()["status"] == "resolved"
    assert resolve_res.json()["resolved_at"] is not None

    # 5. Tenant reopens complaint within 48h
    reopen_res = await tenant_a_client.post(
        f"/api/complaints/{complaint_id}/reopen",
        json={"message": "Still dripping slightly"},
    )
    assert reopen_res.status_code == 200
    assert reopen_res.json()["status"] == "open"
    assert reopen_res.json()["resolved_at"] is None
    # Verify embedded comments captured every status log
    comments = reopen_res.json()["comments"]
    assert len(comments) >= 5

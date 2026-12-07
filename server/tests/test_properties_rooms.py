import pytest
from httpx import AsyncClient
from app.core.security import create_access_token, get_password_hash
from app.models.user import User


@pytest.mark.asyncio
async def test_properties_crud_and_ownership_isolation(
    owner_client: AsyncClient,
    owner_user: User,
    app,
):
    # Owner 1 creates property
    prop_res = await owner_client.post(
        "/api/properties",
        json={
            "name": "Sunshine PG",
            "address": "123 Main Street",
            "city": "Bengaluru",
            "late_fee_per_day": 5000,
            "grace_days": 5,
            "late_fee_cap": 100000,
        },
    )
    assert prop_res.status_code == 201
    prop_data = prop_res.json()
    prop_id = prop_data["id"]
    assert prop_data["name"] == "Sunshine PG"

    # Create room with 2 beds
    room_res = await owner_client.post(
        f"/api/properties/{prop_id}/rooms",
        json={
            "room_no": "101",
            "floor": 1,
            "type": "double",
            "rent_amount": 1000000,
            "bed_count": 2,
        },
    )
    assert room_res.status_code == 201
    room_data = room_res.json()
    assert len(room_data["beds"]) == 2
    assert room_data["beds"][0]["status"] == "vacant"

    # Create Owner 2
    owner2 = User(
        name="Owner Two",
        email="owner2@example.com",
        phone="+919800000099",
        password_hash=get_password_hash("Password@123"),
        role="owner",
        must_change_password=False,
    )
    await owner2.insert()
    owner2_token = create_access_token(subject=str(owner2.id), role="owner")

    from httpx import ASGITransport

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
        headers={"Authorization": f"Bearer {owner2_token}"},
    ) as owner2_client:
        # Owner 2 attempts to fetch Owner 1's property -> Must return 404
        forbidden_get = await owner2_client.get(f"/api/properties/{prop_id}")
        assert forbidden_get.status_code == 404

        # Owner 2 attempts to update Owner 1's property -> Must return 404
        forbidden_put = await owner2_client.put(
            f"/api/properties/{prop_id}",
            json={"name": "Hacked Name"},
        )
        assert forbidden_put.status_code == 404

        # Owner 2 properties list should be empty
        o2_list = await owner2_client.get("/api/properties")
        assert o2_list.status_code == 200
        assert len(o2_list.json()) == 0

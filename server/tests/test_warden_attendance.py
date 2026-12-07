import pytest
from datetime import datetime, timezone
from httpx import ASGITransport, AsyncClient

from app.core.security import create_access_token, get_password_hash
from app.models.property import Property
from app.models.room import Room
from app.models.bed import Bed
from app.models.tenancy import Tenancy
from app.models.user import User
from app.main import app


@pytest.mark.asyncio
async def test_warden_full_lifecycle(owner_client: AsyncClient, owner_user: User, app):
    # 1. Owner creates a property
    prop_res = await owner_client.post(
        "/api/properties",
        json={
            "name": "Warden Managed Hostel",
            "address": "45 Green Park",
            "city": "Bengaluru",
            "late_fee_per_day": 5000,
            "grace_days": 5,
            "late_fee_cap": 100000,
        },
    )
    assert prop_res.status_code == 201
    prop_id = prop_res.json()["id"]

    # 2. Create Warden user linked to owner
    warden_user = User(
        name="Warden Suresh",
        email="warden.suresh@example.com",
        phone="+919876543210",
        password_hash=get_password_hash("Warden@123"),
        role="warden",
        must_change_password=False,
        owner_id=owner_user.id,
    )
    await warden_user.insert()

    warden_token = create_access_token(subject=str(warden_user.id), role="warden")
    transport = ASGITransport(app=app)
    warden_client = AsyncClient(
        transport=transport,
        base_url="http://test",
        headers={"Authorization": f"Bearer {warden_token}"},
    )

    # 3. Warden creates a room with 2 beds
    room_res = await warden_client.post(
        f"/api/properties/{prop_id}/rooms",
        json={
            "room_no": "201",
            "floor": 2,
            "type": "double",
            "rent_amount": 1200000,
            "bed_count": 2,
        },
    )
    assert room_res.status_code == 201
    room_data = room_res.json()
    room_id = room_data["id"]
    bed_id = room_data["beds"][0]["id"]
    assert len(room_data["beds"]) == 2

    # 4. Warden onboards a customer into bed 1
    onboard_res = await warden_client.post(
        "/api/tenancies",
        json={
            "property_id": prop_id,
            "room_id": room_id,
            "bed_id": bed_id,
            "name": "Karthik Raja",
            "email": "karthik.raja@example.com",
            "phone": "+919988776655",
            "monthly_rent": 1200000,
            "deposit": 2400000,
            "due_day": 5,
            "start_date": datetime.now(timezone.utc).isoformat(),
        },
    )
    assert onboard_res.status_code == 201
    onboard_data = onboard_res.json()
    tenant_id = onboard_data["tenant_id"]
    first_invoice_id = onboard_data["first_invoice_id"]
    assert onboard_data["tenant_name"] == "Karthik Raja"

    # 5. Warden checks attendance list for today
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    att_list_res = await warden_client.get(f"/api/attendance?date={today_str}")
    assert att_list_res.status_code == 200
    att_list = att_list_res.json()
    assert len(att_list) >= 1
    assert att_list[0]["user_id"] == tenant_id
    assert att_list[0]["status"] == "unmarked"

    # 6. Warden marks tenant as absent with remarks
    mark_res = await warden_client.post(
        "/api/attendance/mark",
        json={
            "user_id": tenant_id,
            "date": today_str,
            "status": "absent",
            "remarks": "Gone home for weekend",
        },
    )
    assert mark_res.status_code == 200
    assert mark_res.json()["status"] == "absent"

    # 7. Verify summary
    summary_res = await warden_client.get(f"/api/attendance/summary?date={today_str}")
    assert summary_res.status_code == 200
    summary = summary_res.json()
    assert summary["total_tenants"] >= 1
    assert summary["absent_count"] == 1

    # 8. Warden toggles to present
    mark_res2 = await warden_client.post(
        "/api/attendance/mark",
        json={
            "user_id": tenant_id,
            "date": today_str,
            "status": "present",
        },
    )
    assert mark_res2.status_code == 200
    assert mark_res2.json()["status"] == "present"

    # 9. Warden checks rent invoices
    invoices_res = await warden_client.get("/api/invoices")
    assert invoices_res.status_code == 200
    invoices = invoices_res.json()
    assert len(invoices) >= 1
    matching_inv = next(i for i in invoices if i["id"] == first_invoice_id)
    assert matching_inv["status"] == "pending"

    # 10. Customer pays warden in cash -> Warden records manual payment
    pay_res = await warden_client.post(
        f"/api/invoices/{first_invoice_id}/manual-payment",
        json={
            "amount": matching_inv["outstanding_amount"],
            "method": "cash",
        },
    )
    assert pay_res.status_code == 200
    pay_data = pay_res.json()
    assert pay_data["invoice_status"] == "paid"
    assert pay_data["outstanding_amount"] == 0

    await warden_client.aclose()


@pytest.mark.asyncio
async def test_owner_created_properties_and_rooms_visible_to_warden(
    owner_client: AsyncClient,
    client: AsyncClient,
    owner_user: User,
    app,
):
    # 1. Owner creates a new property
    prop_res = await owner_client.post(
        "/api/properties",
        json={
            "name": "Sunrise Grand PG",
            "address": "12 Residency Road",
            "city": "Chennai",
            "late_fee_per_day": 4000,
            "grace_days": 3,
            "late_fee_cap": 80000,
        },
    )
    assert prop_res.status_code == 201
    prop_id = prop_res.json()["id"]

    # 2. Owner creates 2 rooms in this property: Room 101 (2 beds) and Room 102 (3 beds)
    r101_res = await owner_client.post(
        f"/api/properties/{prop_id}/rooms",
        json={
            "room_no": "101",
            "floor": 1,
            "type": "double",
            "rent_amount": 1000000,
            "bed_count": 2,
        },
    )
    assert r101_res.status_code == 201

    r102_res = await owner_client.post(
        f"/api/properties/{prop_id}/rooms",
        json={
            "room_no": "102",
            "floor": 1,
            "type": "triple",
            "rent_amount": 800000,
            "bed_count": 3,
        },
    )
    assert r102_res.status_code == 201

    # 3. Warden registers independently through public registration
    reg_res = await client.post(
        "/api/auth/register",
        json={
            "name": "Warden Meena",
            "email": "meena.warden@example.com",
            "phone": "+919876543322",
            "password": "WardenMeena@123",
            "role": "warden",
        },
    )
    assert reg_res.status_code == 201
    warden_token = reg_res.json()["access_token"]

    transport = ASGITransport(app=app)
    warden_client = AsyncClient(
        transport=transport,
        base_url="http://test",
        headers={"Authorization": f"Bearer {warden_token}"},
    )

    # 4. Warden lists properties: MUST see "Sunrise Grand PG" created by Owner
    props_res = await warden_client.get("/api/properties")
    assert props_res.status_code == 200
    props = props_res.json()
    assert len(props) >= 1
    matched = next((p for p in props if p["id"] == prop_id), None)
    assert matched is not None
    assert matched["name"] == "Sunrise Grand PG"
    assert matched["total_rooms"] == 2
    assert matched["total_beds"] == 5

    # 5. Warden lists rooms for the property: MUST see Room 101 and Room 102
    rooms_res = await warden_client.get(f"/api/properties/{prop_id}/rooms")
    assert rooms_res.status_code == 200
    rooms = rooms_res.json()
    assert len(rooms) == 2
    room_nos = [r["room_no"] for r in rooms]
    assert "101" in room_nos
    assert "102" in room_nos

    # 6. Warden creates Room 103
    r103_res = await warden_client.post(
        f"/api/properties/{prop_id}/rooms",
        json={
            "room_no": "103",
            "floor": 1,
            "type": "single",
            "rent_amount": 1500000,
            "bed_count": 1,
        },
    )
    assert r103_res.status_code == 201

    # 7. Owner also sees Room 103 created by Warden
    owner_rooms_res = await owner_client.get(f"/api/properties/{prop_id}/rooms")
    assert owner_rooms_res.status_code == 200
    assert len(owner_rooms_res.json()) == 3

    await warden_client.aclose()


@pytest.mark.asyncio
async def test_warden_room_wise_customer_and_pg_details(client: AsyncClient):
    """
    Verify warden sees PG name, room numbers, bed allocations, and customer details (phone, name, email)
    both on the property rooms endpoint and on the attendance register.
    """
    now_ts = int(datetime.now(timezone.utc).timestamp())
    owner_email = f"owner_roomwise_{now_ts}@example.com"
    warden_email = f"warden_roomwise_{now_ts}@example.com"
    tenant_email = f"tenant_roomwise_{now_ts}@example.com"

    # 1. Owner registers
    owner_user = User(
        name="Owner Rajesh",
        email=owner_email,
        phone="+919876543110",
        password_hash=get_password_hash("Owner@123"),
        role="owner",
        must_change_password=False,
    )
    await owner_user.insert()

    # 2. Owner creates PG Property
    prop = Property(
        owner_id=owner_user.id,
        name="Dolphin Elite PG",
        address="100 Feet Road",
        city="Coimbatore",
        late_fee_per_day=5000,
        grace_days=3,
        late_fee_cap=50000,
    )
    await prop.insert()

    # 3. Create Room 201 with 2 beds
    room = Room(
        property_id=prop.id,
        owner_id=owner_user.id,
        room_no="201",
        floor=2,
        type="double",
        rent_amount=900000,
    )
    await room.insert()

    bed1 = Bed(room_id=room.id, property_id=prop.id, owner_id=owner_user.id, label="Bed A", status="vacant")
    bed2 = Bed(room_id=room.id, property_id=prop.id, owner_id=owner_user.id, label="Bed B", status="vacant")
    await bed1.insert()
    await bed2.insert()

    # 4. Onboard Customer into Bed A
    customer = User(
        name="Karthik Resident",
        email=tenant_email,
        phone="+919123456789",
        password_hash=get_password_hash("Customer@123"),
        role="customer",
        owner_id=owner_user.id,
        must_change_password=False,
    )
    await customer.insert()

    tenancy = Tenancy(
        tenant_id=customer.id,
        bed_id=bed1.id,
        property_id=prop.id,
        owner_id=owner_user.id,
        monthly_rent=900000,
        deposit=1800000,
        due_day=5,
        start_date=datetime.now(timezone.utc),
        status="active",
    )
    await tenancy.insert()
    bed1.status = "occupied"
    await bed1.save()

    # 5. Warden registers (linked or auto-linked to active properties)
    warden = User(
        name="Warden Senthil",
        email=warden_email,
        phone="+919876543999",
        password_hash=get_password_hash("Warden@123"),
        role="warden",
        must_change_password=False,
        owner_id=owner_user.id,
    )
    await warden.insert()

    warden_token = create_access_token(subject=str(warden.id), role="warden")
    transport = ASGITransport(app=app)
    warden_client = AsyncClient(
        transport=transport,
        base_url="http://test",
        headers={"Authorization": f"Bearer {warden_token}"},
    )

    # 6. Verify room-wise endpoint returns occupied bed with customer details
    rooms_res = await warden_client.get(f"/api/properties/{prop.id}/rooms")
    assert rooms_res.status_code == 200
    rooms_data = rooms_res.json()
    assert len(rooms_data) == 1
    assert rooms_data[0]["room_no"] == "201"
    beds = rooms_data[0]["beds"]
    assert len(beds) == 2

    occupied_bed = next(b for b in beds if b["status"] == "occupied")
    assert occupied_bed["label"] == "Bed A"
    assert occupied_bed["tenant_name"] == "Karthik Resident"
    assert occupied_bed["tenant_phone"] == "+919123456789"
    assert occupied_bed["tenant_email"] == tenant_email
    assert occupied_bed["monthly_rent"] == 900000

    vacant_bed = next(b for b in beds if b["status"] == "vacant")
    assert vacant_bed["label"] == "Bed B"
    assert vacant_bed["tenant_name"] is None

    # 7. Verify daily attendance endpoint returns customer with PG name and Room wise details
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    att_res = await warden_client.get(f"/api/attendance?date={today_str}")
    assert att_res.status_code == 200
    att_records = att_res.json()
    assert len(att_records) >= 1
    matched_rec = next(r for r in att_records if r["user_id"] == str(customer.id))
    assert matched_rec["user_name"] == "Karthik Resident"
    assert matched_rec["property_name"] == "Dolphin Elite PG"
    assert matched_rec["room_no"] == "201"
    assert matched_rec["bed_label"] == "Bed A"
    assert matched_rec["user_phone"] == "+919123456789"

    await warden_client.aclose()


@pytest.mark.asyncio
async def test_warden_payments_and_complaints_visibility(
    owner_client: AsyncClient,
    owner_user: User,
    tenant_a: User,
    tenant_a_client: AsyncClient,
    app,
):
    from datetime import timedelta
    from app.models.bed import Bed
    from app.models.room import Room
    from app.models.tenancy import Tenancy
    from app.models.invoice import RentInvoice

    now = datetime.now(timezone.utc)

    # 1. Setup Property, Room, Bed, and Tenancy
    prop = Property(
        owner_id=owner_user.id,
        name="Apex Residency",
        address="Koramangala 5th Block",
        city="Bengaluru",
    )
    await prop.insert()

    room = Room(property_id=prop.id, owner_id=owner_user.id, room_no="201", rent_amount=1200000)
    await room.insert()

    bed = Bed(
        room_id=room.id,
        property_id=prop.id,
        owner_id=owner_user.id,
        label="Bed A",
        status="occupied",
    )
    await bed.insert()

    tenancy = Tenancy(
        tenant_id=tenant_a.id,
        bed_id=bed.id,
        property_id=prop.id,
        owner_id=owner_user.id,
        monthly_rent=1200000,
        deposit=2400000,
        due_day=5,
        start_date=now - timedelta(days=15),
        status="active",
    )
    await tenancy.insert()

    invoice = RentInvoice(
        tenancy_id=tenancy.id,
        tenant_id=tenant_a.id,
        property_id=prop.id,
        owner_id=owner_user.id,
        period_month=f"{now.year:04d}-{now.month:02d}",
        base_amount=1200000,
        late_fee=0,
        paid_amount=0,
        due_date=now + timedelta(days=5),
        status="pending",
    )
    await invoice.insert()

    # 2. Tenant raises a complaint
    comp_res = await tenant_a_client.post(
        "/api/complaints",
        json={
            "category": "Electrical",
            "title": "Geyser not working in Room 201",
            "description": "Geyser has no power supply since yesterday",
            "priority": "high",
            "photos": [],
        },
    )
    assert comp_res.status_code == 201
    complaint_id = comp_res.json()["id"]

    # 3. Tenant completes an online Razorpay payment
    order_res = await tenant_a_client.post(
        "/api/payments/order",
        json={"invoice_id": str(invoice.id), "amount": 1200000},
    )
    assert order_res.status_code == 200
    order_id = order_res.json()["order_id"]

    verify_res = await tenant_a_client.post(
        "/api/payments/verify",
        json={
            "razorpay_order_id": order_id,
            "razorpay_payment_id": "pay_test_rzp_apex_01",
            "razorpay_signature": "mock_signature_dev_pass",
        },
    )
    assert verify_res.status_code == 200

    # 4. Create Warden user linked to owner
    warden_user = User(
        name="Warden Jayanth",
        email="warden.jayanth@example.com",
        phone="+919876543999",
        password_hash=get_password_hash("Warden@123"),
        role="warden",
        must_change_password=False,
        owner_id=owner_user.id,
    )
    await warden_user.insert()

    warden_token = create_access_token(subject=str(warden_user.id), role="warden")
    transport = ASGITransport(app=app)
    warden_client = AsyncClient(
        transport=transport,
        base_url="http://test",
        headers={"Authorization": f"Bearer {warden_token}"},
    )

    # 5. Warden retrieves complaints list -> MUST see tenant's open complaint
    warden_complaints_res = await warden_client.get("/api/complaints")
    assert warden_complaints_res.status_code == 200
    warden_complaints = warden_complaints_res.json()
    assert len(warden_complaints) >= 1
    found_c = next((c for c in warden_complaints if c["id"] == complaint_id), None)
    assert found_c is not None
    assert found_c["title"] == "Geyser not working in Room 201"
    assert found_c["category"] == "Electrical"
    assert found_c["priority"] == "high"
    assert found_c["status"] == "open"

    # 6. Warden updates complaint status to in_progress
    update_c_res = await warden_client.patch(
        f"/api/complaints/{complaint_id}/status",
        json={"status": "in_progress", "comment": "Electrician arriving at 3 PM"},
    )
    assert update_c_res.status_code == 200
    assert update_c_res.json()["status"] == "in_progress"

    # 7. Warden retrieves completed payments list -> MUST see tenant's captured payment
    warden_payments_res = await warden_client.get("/api/payments")
    assert warden_payments_res.status_code == 200
    warden_payments = warden_payments_res.json()
    assert len(warden_payments) >= 1
    found_p = next((p for p in warden_payments if p["invoice_id"] == str(invoice.id)), None)
    assert found_p is not None
    assert found_p["amount"] == 1200000
    assert found_p["tenant_name"] == tenant_a.name
    assert found_p["property_name"] == "Apex Residency"
    assert found_p["room_no"] == "201"
    assert found_p["status"] == "captured"
    assert found_p["razorpay_payment_id"] == "pay_test_rzp_apex_01"

    await warden_client.aclose()


@pytest.mark.asyncio
async def test_customer_self_checkin_and_warden_verification(
    owner_user: User,
    tenant_a: User,
    tenant_a_client: AsyncClient,
    app,
):
    from datetime import timedelta
    from app.models.bed import Bed
    from app.models.room import Room
    from app.models.tenancy import Tenancy

    now = datetime.now(timezone.utc)
    today_str = now.strftime("%Y-%m-%d")

    prop = Property(
        owner_id=owner_user.id,
        name="Serene PG",
        address="BTM Layout",
        city="Bengaluru",
    )
    await prop.insert()

    room = Room(property_id=prop.id, owner_id=owner_user.id, room_no="301", rent_amount=1000000)
    await room.insert()

    bed = Bed(
        room_id=room.id,
        property_id=prop.id,
        owner_id=owner_user.id,
        label="Bed 1",
        status="occupied",
    )
    await bed.insert()

    tenancy = Tenancy(
        tenant_id=tenant_a.id,
        bed_id=bed.id,
        property_id=prop.id,
        owner_id=owner_user.id,
        monthly_rent=1000000,
        deposit=2000000,
        due_day=5,
        start_date=now - timedelta(days=20),
        status="active",
    )
    await tenancy.insert()

    # 1. Customer checks status: initially unmarked
    status_res = await tenant_a_client.get("/api/attendance/my-status")
    assert status_res.status_code == 200
    assert status_res.json()["status"] == "unmarked"
    assert status_res.json()["date"] == today_str

    # 2. Customer performs self check-in ("present")
    checkin_res = await tenant_a_client.post(
        "/api/attendance/self-checkin",
        json={"status": "present", "remarks": "Checked in via mobile"},
    )
    assert checkin_res.status_code == 200
    checkin_data = checkin_res.json()
    assert checkin_data["status"] == "present"
    assert checkin_data["is_self_checkin"] is True
    assert checkin_data["month_present_days"] == 1

    # 3. Warden creates account and checks attendance list
    warden_user = User(
        name="Warden Murugan",
        email="warden.murugan@example.com",
        phone="+919876543888",
        password_hash=get_password_hash("Warden@123"),
        role="warden",
        must_change_password=False,
        owner_id=owner_user.id,
    )
    await warden_user.insert()

    warden_token = create_access_token(subject=str(warden_user.id), role="warden")
    transport = ASGITransport(app=app)
    warden_client = AsyncClient(
        transport=transport,
        base_url="http://test",
        headers={"Authorization": f"Bearer {warden_token}"},
    )

    att_list_res = await warden_client.get(f"/api/attendance?date={today_str}")
    assert att_list_res.status_code == 200
    records = att_list_res.json()
    assert len(records) == 1
    rec = records[0]
    assert rec["user_id"] == str(tenant_a.id)
    assert rec["status"] == "present"
    assert rec["is_self_checkin"] is True
    assert "Self" in rec["marked_by_name"]

    # 4. Warden tests bulk mark selected users: marks tenant_a as absent
    bulk_res = await warden_client.post(
        "/api/attendance/mark-all",
        json={
            "date": today_str,
            "status": "absent",
            "user_ids": [str(tenant_a.id)],
        },
    )
    assert bulk_res.status_code == 200
    assert bulk_res.json()["count"] == 1

    # Check that tenant_a is now absent
    att_list_res2 = await warden_client.get(f"/api/attendance?date={today_str}")
    assert att_list_res2.status_code == 200
    assert att_list_res2.json()[0]["status"] == "absent"

    # Customer verifies updated status
    status_res2 = await tenant_a_client.get("/api/attendance/my-status")
    assert status_res2.status_code == 200
    assert status_res2.json()["status"] == "absent"

    await warden_client.aclose()


@pytest.mark.asyncio
async def test_warden_room_wise_customer_and_pg_details(client: AsyncClient):
    """
    Verify warden sees PG name, room numbers, bed allocations, and customer details (phone, name, email)
    both on the property rooms endpoint and on the attendance register.
    """
    now_ts = int(datetime.now(timezone.utc).timestamp())
    owner_email = f"owner_roomwise_{now_ts}@example.com"
    warden_email = f"warden_roomwise_{now_ts}@example.com"
    tenant_email = f"tenant_roomwise_{now_ts}@example.com"

    # 1. Owner registers
    owner_user = User(
        name="Owner Rajesh",
        email=owner_email,
        phone="+919876543110",
        password_hash=get_password_hash("Owner@123"),
        role="owner",
        must_change_password=False,
    )
    await owner_user.insert()

    # 2. Owner creates PG Property
    prop = Property(
        owner_id=owner_user.id,
        name="Dolphin Elite PG",
        address="100 Feet Road",
        city="Coimbatore",
        late_fee_per_day=5000,
        grace_days=3,
        late_fee_cap=50000,
    )
    await prop.insert()

    # 3. Create Room 201 with 2 beds
    room = Room(
        property_id=prop.id,
        owner_id=owner_user.id,
        room_no="201",
        floor=2,
        type="double",
        rent_amount=900000,
    )
    await room.insert()

    bed1 = Bed(room_id=room.id, property_id=prop.id, owner_id=owner_user.id, label="Bed A", status="vacant")
    bed2 = Bed(room_id=room.id, property_id=prop.id, owner_id=owner_user.id, label="Bed B", status="vacant")
    await bed1.insert()
    await bed2.insert()

    # 4. Onboard Customer into Bed A
    customer = User(
        name="Karthik Resident",
        email=tenant_email,
        phone="+919123456789",
        password_hash=get_password_hash("Customer@123"),
        role="customer",
        owner_id=owner_user.id,
        must_change_password=False,
    )
    await customer.insert()

    tenancy = Tenancy(
        tenant_id=customer.id,
        bed_id=bed1.id,
        property_id=prop.id,
        owner_id=owner_user.id,
        monthly_rent=900000,
        deposit=1800000,
        due_day=5,
        start_date=datetime.now(timezone.utc),
        status="active",
    )
    await tenancy.insert()
    bed1.status = "occupied"
    await bed1.save()

    # 5. Warden registers (linked or auto-linked to active properties)
    warden = User(
        name="Warden Senthil",
        email=warden_email,
        phone="+919876543999",
        password_hash=get_password_hash("Warden@123"),
        role="warden",
        must_change_password=False,
        owner_id=owner_user.id,
    )
    await warden.insert()

    warden_token = create_access_token(subject=str(warden.id), role="warden")
    transport = ASGITransport(app=app)
    warden_client = AsyncClient(
        transport=transport,
        base_url="http://test",
        headers={"Authorization": f"Bearer {warden_token}"},
    )

    # 6. Verify room-wise endpoint returns occupied bed with customer details
    rooms_res = await warden_client.get(f"/api/properties/{prop.id}/rooms")
    assert rooms_res.status_code == 200
    rooms_data = rooms_res.json()
    assert len(rooms_data) == 1
    assert rooms_data[0]["room_no"] == "201"
    beds = rooms_data[0]["beds"]
    assert len(beds) == 2

    occupied_bed = next(b for b in beds if b["status"] == "occupied")
    assert occupied_bed["label"] == "Bed A"
    assert occupied_bed["tenant_name"] == "Karthik Resident"
    assert occupied_bed["tenant_phone"] == "+919123456789"
    assert occupied_bed["tenant_email"] == tenant_email
    assert occupied_bed["monthly_rent"] == 900000

    vacant_bed = next(b for b in beds if b["status"] == "vacant")
    assert vacant_bed["label"] == "Bed B"
    assert vacant_bed["tenant_name"] is None

    # 7. Verify daily attendance endpoint returns customer with PG name and Room wise details
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    att_res = await warden_client.get(f"/api/attendance?date={today_str}")
    assert att_res.status_code == 200
    att_records = att_res.json()
    assert len(att_records) >= 1
    matched_rec = next(r for r in att_records if r["user_id"] == str(customer.id))
    assert matched_rec["user_name"] == "Karthik Resident"
    assert matched_rec["property_name"] == "Dolphin Elite PG"
    assert matched_rec["room_no"] == "201"
    assert matched_rec["bed_label"] == "Bed A"
    assert matched_rec["user_phone"] == "+919123456789"

    await warden_client.aclose()


@pytest.mark.asyncio
async def test_owner_attendance_is_read_only(owner_client: AsyncClient, owner_user: User):
    """
    Verify Owner can view attendance list and summary, but cannot edit/mark attendance (403 Forbidden).
    """
    prop = Property(
        owner_id=owner_user.id,
        name="Owner ReadOnly PG",
        address="10 Main St",
        city="Bengaluru",
        late_fee_per_day=5000,
        grace_days=5,
        late_fee_cap=100000,
    )
    await prop.insert()

    room = Room(
        owner_id=owner_user.id,
        property_id=prop.id,
        room_no="101",
        floor=1,
        type="single",
        rent_amount=1000000,
    )
    await room.insert()

    bed = Bed(
        owner_id=owner_user.id,
        property_id=prop.id,
        room_id=room.id,
        label="Bed 1",
        status="occupied",
    )
    await bed.insert()

    tenant = User(
        name="Arjun Tenant",
        email=f"arjun_{int(datetime.now(timezone.utc).timestamp())}@example.com",
        phone="+919000000001",
        password_hash=get_password_hash("Pass@123"),
        role="tenant",
        must_change_password=False,
        owner_id=owner_user.id,
    )
    await tenant.insert()

    tenancy = Tenancy(
        owner_id=owner_user.id,
        property_id=prop.id,
        room_id=room.id,
        bed_id=bed.id,
        tenant_id=tenant.id,
        monthly_rent=1000000,
        deposit=2000000,
        due_day=5,
        start_date=datetime.now(timezone.utc),
        status="active",
    )
    await tenancy.insert()

    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    # Owner CAN view attendance list & summary
    list_res = await owner_client.get(f"/api/attendance?date={today_str}")
    assert list_res.status_code == 200
    assert len(list_res.json()) >= 1

    summary_res = await owner_client.get(f"/api/attendance/summary?date={today_str}")
    assert summary_res.status_code == 200

    # Owner CANNOT mark single or bulk attendance
    mark_res = await owner_client.post(
        "/api/attendance/mark",
        json={"user_id": str(tenant.id), "date": today_str, "status": "present"},
    )
    assert mark_res.status_code == 403

    bulk_res = await owner_client.post(
        "/api/attendance/mark-all",
        json={"date": today_str, "status": "present", "property_id": str(prop.id)},
    )
    assert bulk_res.status_code == 403






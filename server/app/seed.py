import asyncio
from datetime import datetime, timezone, timedelta
from typing import List

from app.core.config import settings
from app.core.database import DatabaseManager
from app.core.security import get_password_hash
from app.models.bed import Bed
from app.models.complaint import Complaint, ComplaintComment
from app.models.invoice import RentInvoice
from app.models.notice import Notice
from app.models.payment import Payment
from app.models.property import Property
from app.models.room import Room
from app.models.tenancy import Tenancy
from app.models.user import User
from app.services.late_fee import calculate_due_date, calculate_late_fee


async def run_seed():
    print("Connecting to MongoDB Atlas...")
    try:
        from motor.motor_asyncio import AsyncIOMotorClient
        from beanie import init_beanie
        from app.models import ALL_DOCUMENT_MODELS

        raw_client = AsyncIOMotorClient(settings.MONGODB_URL)
        db = raw_client[settings.DATABASE_NAME]
        print("Cleaning existing database collections and conflicting indexes...")
        await db.users.drop()
        await db.properties.drop()
        await db.rooms.drop()
        await db.beds.drop()
        await db.tenancies.drop()
        await db.rent_invoices.drop()
        await db.payments.drop()
        await db.complaints.drop()
        await db.notices.drop()

        DatabaseManager.client = raw_client
        await init_beanie(database=db, document_models=ALL_DOCUMENT_MODELS)
        print("Beanie initialized with all fresh indexes.")
    except Exception as e:
        print(f"\n❌ Error: Could not connect to MongoDB ({e}).")
        print("Please check your network and MongoDB URL in .env\n")
        return

    now = datetime.now(timezone.utc)
    current_month_str = f"{now.year:04d}-{now.month:02d}"
    last_month_dt = now - timedelta(days=32)
    last_month_str = f"{last_month_dt.year:04d}-{last_month_dt.month:02d}"

    print("Creating Demo Owner and Staff...")
    owner = User(
        name="Rajesh Sharma",
        email="owner@pgmanager.com",
        phone="+919876543210",
        password_hash=get_password_hash("Password@123"),
        role="owner",
        must_change_password=False,
    )
    await owner.insert()

    staff = User(
        name="Ramesh Caretaker",
        email="caretaker@pgmanager.com",
        phone="+919876543219",
        password_hash=get_password_hash("Password@123"),
        role="staff",
        must_change_password=False,
        owner_id=owner.id,
    )
    await staff.insert()

    print("Creating Properties...")
    prop1 = Property(
        owner_id=owner.id,
        name="Greenfield Luxury PG for Men",
        address="#42, 4th Cross, 5th Block, Koramangala",
        city="Bengaluru",
        late_fee_per_day=5000,  # ₹50 / day
        grace_days=5,
        late_fee_cap=100000,  # ₹1,000 cap
    )
    await prop1.insert()

    prop2 = Property(
        owner_id=owner.id,
        name="Sunrise Heights PG for Women",
        address="#18, 14th Main, Sector 4, HSR Layout",
        city="Bengaluru",
        late_fee_per_day=10000,  # ₹100 / day
        grace_days=3,
        late_fee_cap=150000,  # ₹1,500 cap
    )
    await prop2.insert()

    print("Creating Rooms and Beds...")
    # Property 1: 5 rooms, 14 beds
    p1_rooms_data = [
        ("101", 1, "double", 1200000, 2),  # ₹12,000/bed
        ("102", 1, "triple", 900000, 3),  # ₹9,000/bed
        ("201", 2, "single", 1800000, 1),  # ₹18,000/bed
        ("202", 2, "double", 1300000, 2),  # ₹13,000/bed
        ("301", 3, "triple", 950000, 3),  # ₹9,500/bed
        ("302", 3, "triple", 950000, 3),  # ₹9,500/bed
    ]

    p1_beds: List[Bed] = []
    p1_rooms: List[Room] = []
    for r_no, flr, r_type, rent, count in p1_rooms_data:
        rm = Room(
            property_id=prop1.id,
            owner_id=owner.id,
            room_no=r_no,
            floor=flr,
            type=r_type,
            rent_amount=rent,
        )
        await rm.insert()
        p1_rooms.append(rm)
        for b_idx in range(1, count + 1):
            bed = Bed(
                room_id=rm.id,
                property_id=prop1.id,
                owner_id=owner.id,
                label=f"Bed {chr(64 + b_idx)}",
                status="vacant",
            )
            await bed.insert()
            p1_beds.append(bed)

    # Property 2: 5 rooms, 12 beds
    p2_rooms_data = [
        ("101", 1, "double", 1400000, 2),
        ("102", 1, "single", 2000000, 1),
        ("201", 2, "double", 1400000, 2),
        ("202", 2, "triple", 1100000, 3),
        ("301", 3, "four", 850000, 4),
    ]

    p2_beds: List[Bed] = []
    p2_rooms: List[Room] = []
    for r_no, flr, r_type, rent, count in p2_rooms_data:
        rm = Room(
            property_id=prop2.id,
            owner_id=owner.id,
            room_no=r_no,
            floor=flr,
            type=r_type,
            rent_amount=rent,
        )
        await rm.insert()
        p2_rooms.append(rm)
        for b_idx in range(1, count + 1):
            bed = Bed(
                room_id=rm.id,
                property_id=prop2.id,
                owner_id=owner.id,
                label=f"Bed {chr(64 + b_idx)}",
                status="vacant",
            )
            await bed.insert()
            p2_beds.append(bed)

    total_beds = p1_beds + p2_beds
    print(f"Created {len(p1_rooms) + len(p2_rooms)} rooms and {len(total_beds)} beds total.")

    print("Creating 12 Tenants with Tenancies and Invoices...")
    tenants_info = [
        # (name, email, phone, prop, bed_index, rent_paise, payment_state)
        ("Amit Patel", "tenant@pgmanager.com", "+919811111101", prop1, 0, 1200000, "paid"),
        ("Rohan Verma", "rohan.v@example.com", "+919811111102", prop1, 1, 1200000, "partial"),
        ("Suresh Nair", "suresh.n@example.com", "+919811111103", prop1, 2, 900000, "overdue"),
        ("Vikram Singh", "vikram.s@example.com", "+919811111104", prop1, 3, 900000, "paid"),
        ("Ananya Iyer", "ananya.i@example.com", "+919811111105", prop1, 4, 900000, "partial"),
        ("Kavita Reddy", "kavita.r@example.com", "+919811111106", prop1, 5, 1800000, "overdue"),
        ("Neha Gupta", "neha.g@example.com", "+919811111107", prop2, 14, 1400000, "paid"),
        ("Pooja Sharma", "pooja.s@example.com", "+919811111108", prop2, 15, 1400000, "partial"),
        ("Sneha Joshi", "sneha.j@example.com", "+919811111109", prop2, 16, 2000000, "overdue"),
        ("Deepika Sen", "deepika.s@example.com", "+919811111110", prop2, 17, 1400000, "paid"),
        ("Meera Rao", "meera.r@example.com", "+919811111111", prop2, 18, 1400000, "partial"),
        ("Divya Pillai", "divya.p@example.com", "+919811111112", prop2, 19, 1100000, "overdue"),
    ]

    created_tenancies: List[Tenancy] = []
    created_tenants: List[User] = []

    for idx, (t_name, t_email, t_phone, t_prop, bed_idx, rent_amount, state) in enumerate(
        tenants_info
    ):
        t_user = User(
            name=t_name,
            email=t_email,
            phone=t_phone,
            password_hash=get_password_hash("Password@123"),
            role="tenant",
            must_change_password=False,
            owner_id=owner.id,
            emergency_contact="+919899001122",
        )
        await t_user.insert()
        created_tenants.append(t_user)

        target_bed = total_beds[bed_idx]
        target_bed.status = "occupied"
        await target_bed.save()

        # Tenancy started 3 months ago
        start_date = now - timedelta(days=90)
        tenancy = Tenancy(
            tenant_id=t_user.id,
            bed_id=target_bed.id,
            property_id=t_prop.id,
            owner_id=owner.id,
            monthly_rent=rent_amount,
            deposit=rent_amount * 2,
            due_day=5,
            start_date=start_date,
            status="active",
        )
        await tenancy.insert()
        created_tenancies.append(tenancy)

        # Historical last month invoice (marked paid)
        last_due = calculate_due_date(last_month_dt.year, last_month_dt.month, 5)
        last_inv = RentInvoice(
            tenancy_id=tenancy.id,
            tenant_id=t_user.id,
            property_id=t_prop.id,
            owner_id=owner.id,
            period_month=last_month_str,
            base_amount=rent_amount,
            late_fee=0,
            paid_amount=rent_amount,
            due_date=last_due,
            status="paid",
            reminders_sent=["before_due", "due_day"],
        )
        await last_inv.insert()

        # Payment for last month
        pay_last = Payment(
            invoice_id=last_inv.id,
            amount=rent_amount,
            method="upi_manual",
            status="captured",
            recorded_by=owner.id,
        )
        await pay_last.insert()

        # Current month invoice with designated payment state
        current_due = calculate_due_date(now.year, now.month, 5)

        if state == "paid":
            curr_inv = RentInvoice(
                tenancy_id=tenancy.id,
                tenant_id=t_user.id,
                property_id=t_prop.id,
                owner_id=owner.id,
                period_month=current_month_str,
                base_amount=rent_amount,
                late_fee=0,
                paid_amount=rent_amount,
                due_date=current_due,
                status="paid",
                reminders_sent=["before_due", "due_day"],
            )
            await curr_inv.insert()
            p = Payment(
                invoice_id=curr_inv.id,
                amount=rent_amount,
                method="razorpay",
                razorpay_order_id=f"order_demo_{idx}_paid",
                razorpay_payment_id=f"pay_demo_{idx}_captured",
                status="captured",
            )
            await p.insert()

        elif state == "partial":
            partial_amount = rent_amount // 2
            curr_inv = RentInvoice(
                tenancy_id=tenancy.id,
                tenant_id=t_user.id,
                property_id=t_prop.id,
                owner_id=owner.id,
                period_month=current_month_str,
                base_amount=rent_amount,
                late_fee=0,
                paid_amount=partial_amount,
                due_date=current_due,
                status="partial",
                reminders_sent=["before_due", "due_day"],
            )
            await curr_inv.insert()
            p = Payment(
                invoice_id=curr_inv.id,
                amount=partial_amount,
                method="cash",
                status="captured",
                recorded_by=owner.id,
            )
            await p.insert()

        elif state == "overdue":
            # Simulate overdue invoice with late fee
            # Due date 10 days ago
            fake_past_due = now - timedelta(days=12)
            calculated_fee = calculate_late_fee(
                due_date=fake_past_due,
                grace_days=t_prop.grace_days,
                per_day_paise=t_prop.late_fee_per_day,
                current_date=now,
                late_fee_cap=t_prop.late_fee_cap,
            )
            curr_inv = RentInvoice(
                tenancy_id=tenancy.id,
                tenant_id=t_user.id,
                property_id=t_prop.id,
                owner_id=owner.id,
                period_month=current_month_str,
                base_amount=rent_amount,
                late_fee=calculated_fee,
                paid_amount=0,
                due_date=fake_past_due,
                status="overdue",
                reminders_sent=["before_due", "due_day", "overdue"],
            )
            await curr_inv.insert()

    print(
        f"Created {len(created_tenants)} tenants with varied payment states (Paid, Partial, Overdue)."
    )

    print("Creating 15 Complaints across categories & statuses...")
    complaints_data = [
        (
            "Plumbing",
            "Leaking bathroom faucet",
            "The washbasin tap has a constant drip causing water waste.",
            "medium",
            "open",
            None,
        ),
        (
            "WiFi",
            "5GHz Wi-Fi disconnecting frequently",
            "Internet drops every 10-15 minutes on the 2nd floor router.",
            "high",
            "in_progress",
            staff.id,
        ),
        (
            "Electrical",
            "Switchboard sparking near bed",
            "The plug point next to Bed A sparks when plugging in laptop charger.",
            "urgent",
            "assigned",
            staff.id,
        ),
        (
            "Cleaning",
            "Corridor dusting requested",
            "Dust buildup outside room 101 corridor.",
            "low",
            "resolved",
            staff.id,
        ),
        (
            "Noise",
            "Late night loud music on 3rd floor",
            "Loud music playing past 11:30 PM consistently.",
            "medium",
            "closed",
            owner.id,
        ),
        (
            "Plumbing",
            "Geyser not heating properly",
            "Hot water runs out in 2 minutes.",
            "high",
            "assigned",
            staff.id,
        ),
        (
            "Other",
            "AC remote battery dead",
            "Need replacement AAA batteries for room air conditioner.",
            "low",
            "resolved",
            staff.id,
        ),
        (
            "Cleaning",
            "Washroom deep clean requested",
            "Stains on tiles require acid wash.",
            "medium",
            "open",
            None,
        ),
        (
            "WiFi",
            "Extender not reaching balcony",
            "Signal drops when working from balcony desk.",
            "low",
            "open",
            None,
        ),
        (
            "Electrical",
            "Ceiling fan making clicking sound",
            "Regulator speeds 3 and 4 cause loud rattling noise.",
            "medium",
            "in_progress",
            staff.id,
        ),
        (
            "Plumbing",
            "Low water pressure in shower",
            "Morning shower pressure is very weak on the top floor.",
            "medium",
            "assigned",
            staff.id,
        ),
        (
            "Other",
            "Cupboard lock sticking",
            "Key gets jammed when opening locker cabinet.",
            "low",
            "closed",
            staff.id,
        ),
        (
            "Cleaning",
            "Garbage disposal full",
            "Bin in common pantry has not been cleared.",
            "medium",
            "resolved",
            staff.id,
        ),
        (
            "Electrical",
            "Balcony light not turning on",
            "Bulb appears fused in room 202 balcony.",
            "low",
            "open",
            None,
        ),
        (
            "WiFi",
            "Slow upload speeds for video calls",
            "Upload speed is throttled below 2 Mbps during office hours.",
            "high",
            "in_progress",
            staff.id,
        ),
    ]

    for i, (cat, title, desc, priority, stat, assigned_user) in enumerate(complaints_data):
        t_user = created_tenants[i % len(created_tenants)]
        tenancy = created_tenancies[i % len(created_tenancies)]

        resolved_dt = now - timedelta(hours=12) if stat in ["resolved", "closed"] else None

        comments = [
            ComplaintComment(
                user_id=t_user.id,
                user_name=t_user.name,
                user_role="tenant",
                message="Complaint logged by tenant.",
                is_status_log=True,
                created_at=now - timedelta(days=2),
            )
        ]
        if assigned_user:
            comments.append(
                ComplaintComment(
                    user_id=owner.id,
                    user_name=owner.name,
                    user_role="owner",
                    message="Assigned to Ramesh Caretaker for inspection.",
                    is_status_log=True,
                    created_at=now - timedelta(days=1, hours=20),
                )
            )
            comments.append(
                ComplaintComment(
                    user_id=staff.id,
                    user_name=staff.name,
                    user_role="staff",
                    message="Inspected on site. Parts ordered or work underway.",
                    is_status_log=False,
                    created_at=now - timedelta(days=1),
                )
            )
        if stat in ["resolved", "closed"]:
            comments.append(
                ComplaintComment(
                    user_id=staff.id,
                    user_name=staff.name,
                    user_role="staff",
                    message="Issue has been fully inspected and resolved.",
                    is_status_log=True,
                    created_at=now - timedelta(hours=12),
                )
            )

        c = Complaint(
            tenancy_id=tenancy.id,
            tenant_id=t_user.id,
            property_id=tenancy.property_id,
            owner_id=owner.id,
            category=cat,
            title=title,
            description=desc,
            priority=priority,
            status=stat,
            assigned_to=assigned_user,
            created_at=now - timedelta(days=3),
            resolved_at=resolved_dt,
            comments=comments,
        )
        await c.insert()

    print("Created 15 Complaints.")

    print("Creating 5 Notices...")
    notices_data = [
        (
            "Diwali Celebration & Community Dinner",
            "Dear Residents, We are hosting a special festive dinner this Friday at 8:00 PM in the dining hall. All residents are warmly invited!",
            None,
        ),
        (
            "Emergency Contacts & Security Protocols",
            "Please note the front gate security number (+919876543299) and night warden (+919876543219). Report any unfamiliar visitors immediately.",
            None,
        ),
        (
            "Monthly Maintenance Notice - Greenfields",
            "Water tank cleaning and RO filter servicing will occur this Saturday between 10:00 AM and 2:00 PM. Water supply may experience brief disruptions.",
            prop1.id,
        ),
        (
            "Wi-Fi Router Firmware Upgrade - Sunrise Heights",
            "Network equipment firmware upgrade scheduled tonight at 2:00 AM for 20 minutes.",
            prop2.id,
        ),
        (
            "Pest Control Schedule",
            "Quarterly eco-friendly herbal pest control scheduled for all rooms next Tuesday starting 11:00 AM. Please ensure personal food items are covered.",
            None,
        ),
    ]

    for title, body, p_id in notices_data:
        n = Notice(
            owner_id=owner.id,
            property_id=p_id,
            title=title,
            body=body,
            created_by=owner.id,
            created_at=now - timedelta(days=2),
        )
        await n.insert()

    print("Created 5 Notices.")

    print("\n" + "=" * 60)
    print("✅ DATABASE SEEDING COMPLETED SUCCESSFULLY!")
    print("=" * 60)
    print("Demo Logins:")
    print("1. OWNER:")
    print("   Email:    owner@pgmanager.com")
    print("   Password: Password@123")
    print("2. STAFF (Caretaker):")
    print("   Email:    caretaker@pgmanager.com")
    print("   Password: Password@123")
    print("3. TENANT (Amit Patel):")
    print("   Email:    tenant@pgmanager.com")
    print("   Password: Password@123")
    print("=" * 60 + "\n")


if __name__ == "__main__":
    import sys
    if "--force-seed" not in sys.argv:
        print("\n⛔ SEEDING BLOCKED: Demo data has been permanently disabled to start as fresh.")
        print("To deliberately re-seed demo data, run with: python -m app.seed --force-seed\n")
        sys.exit(0)
    asyncio.run(run_seed())

import argparse
import asyncio
import sys
from motor.motor_asyncio import AsyncIOMotorClient
from beanie import init_beanie

from app.core.config import settings
from app.models import ALL_DOCUMENT_MODELS
from app.models.user import User
from app.models.property import Property
from app.models.room import Room
from app.models.bed import Bed
from app.models.tenancy import Tenancy
from app.models.invoice import RentInvoice
from app.models.payment import Payment
from app.models.complaint import Complaint
from app.models.notice import Notice


async def clean_database(wipe_all: bool = False, dry_run: bool = False):
    print("=" * 60)
    print(" PG MANAGER - DATABASE CLEANUP & DYNAMIC MIGRATION")
    print("=" * 60)
    print(f"Connecting to MongoDB: {settings.MONGODB_URL.split('@')[-1] if '@' in settings.MONGODB_URL else 'localhost'}")
    print(f"Database: {settings.DATABASE_NAME}")
    print(f"Mode: {'WIPE ALL' if wipe_all else 'REMOVE DEMO SEED DATA ONLY'}")
    print(f"Dry run: {dry_run}")
    print("-" * 60)

    raw_client = AsyncIOMotorClient(settings.MONGODB_URL)
    db = raw_client[settings.DATABASE_NAME]
    await init_beanie(database=db, document_models=ALL_DOCUMENT_MODELS)

    if wipe_all:
        print("⚠️  Wiping ALL collections and re-indexing...")
        if not dry_run:
            cols = [
                "users", "properties", "rooms", "beds",
                "tenancies", "rent_invoices", "payments",
                "complaints", "notices"
            ]
            for col in cols:
                count = await db[col].count_documents({})
                await db[col].drop()
                print(f"  - Dropped collection '{col}' ({count} records deleted)")

            await init_beanie(database=db, document_models=ALL_DOCUMENT_MODELS)
            print("✅ All collections wiped and fresh Beanie indexes established.")
        else:
            print("[Dry Run] Would drop all collections.")
        return

    # Clean demo data only
    demo_emails = [
        "owner@pgmanager.com",
        "caretaker@pgmanager.com",
        "tenant@pgmanager.com",
    ]
    # Find all users with demo emails or @example.com without a clerk_id
    demo_users = await User.find({
        "$or": [
            {"email": {"$in": demo_emails}},
            {"email": {"$regex": r"@example\.com$", "$options": "i"}},
            {"email": {"$regex": r"@pgmanager\.com$", "$options": "i"}}
        ],
        "clerk_id": None
    }).to_list()

    demo_user_ids = [u.id for u in demo_users]
    print(f"Found {len(demo_users)} demo users:")
    for u in demo_users:
        print(f"  - {u.name} ({u.email}, role={u.role})")

    # Find real users that will be PRESERVED
    real_users = await User.find({
        "_id": {"$nin": demo_user_ids}
    }).to_list()

    print(f"\nPreserving {len(real_users)} real / active user accounts:")
    for u in real_users:
        print(f"  ⭐ {u.name} ({u.email}, role={u.role}, clerk_id={u.clerk_id})")

    # Find demo properties owned by demo users
    demo_properties = await Property.find({
        "owner_id": {"$in": demo_user_ids}
    }).to_list()
    demo_prop_ids = [p.id for p in demo_properties]
    print(f"\nFound {len(demo_properties)} demo properties:")
    for p in demo_properties:
        print(f"  - {p.name} ({p.city})")

    # Find associated child records
    rooms_count = await Room.find({"property_id": {"$in": demo_prop_ids}}).count()
    beds_count = await Bed.find({"property_id": {"$in": demo_prop_ids}}).count()
    tenancies_count = await Tenancy.find({
        "$or": [
            {"property_id": {"$in": demo_prop_ids}},
            {"tenant_id": {"$in": demo_user_ids}}
        ]
    }).count()
    invoices_count = await RentInvoice.find({
        "$or": [
            {"owner_id": {"$in": demo_user_ids}},
            {"tenant_id": {"$in": demo_user_ids}}
        ]
    }).count()
    payments_count = await Payment.find({
        "tenant_id": {"$in": demo_user_ids}
    }).count()
    complaints_count = await Complaint.find({
        "$or": [
            {"owner_id": {"$in": demo_user_ids}},
            {"tenant_id": {"$in": demo_user_ids}}
        ]
    }).count()
    notices_count = await Notice.find({
        "$or": [
            {"owner_id": {"$in": demo_user_ids}},
            {"property_id": {"$in": demo_prop_ids}}
        ]
    }).count()

    print("\nIdentified records to clean:")
    print(f"  • Demo Users:     {len(demo_users)}")
    print(f"  • Properties:     {len(demo_properties)}")
    print(f"  • Rooms:          {rooms_count}")
    print(f"  • Beds:           {beds_count}")
    print(f"  • Tenancies:      {tenancies_count}")
    print(f"  • Invoices:       {invoices_count}")
    print(f"  • Payments:       {payments_count}")
    print(f"  • Complaints:     {complaints_count}")
    print(f"  • Notices:        {notices_count}")

    if dry_run:
        print("\n[Dry Run] No records deleted. Run without --dry-run to execute cleanup.")
        return

    print("\nExecuting deletion of demo records...")
    await Notice.find({
        "$or": [
            {"owner_id": {"$in": demo_user_ids}},
            {"property_id": {"$in": demo_prop_ids}}
        ]
    }).delete()

    await Complaint.find({
        "$or": [
            {"owner_id": {"$in": demo_user_ids}},
            {"tenant_id": {"$in": demo_user_ids}}
        ]
    }).delete()

    await Payment.find({"tenant_id": {"$in": demo_user_ids}}).delete()

    await RentInvoice.find({
        "$or": [
            {"owner_id": {"$in": demo_user_ids}},
            {"tenant_id": {"$in": demo_user_ids}}
        ]
    }).delete()

    await Tenancy.find({
        "$or": [
            {"property_id": {"$in": demo_prop_ids}},
            {"tenant_id": {"$in": demo_user_ids}}
        ]
    }).delete()

    await Bed.find({"property_id": {"$in": demo_prop_ids}}).delete()
    await Room.find({"property_id": {"$in": demo_prop_ids}}).delete()
    await Property.find({"owner_id": {"$in": demo_user_ids}}).delete()
    await User.find({"_id": {"$in": demo_user_ids}}).delete()

    print("✅ Demo user data successfully removed!")
    print(f"Application is now 100% dynamic. Real accounts preserved: {len(real_users)}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Clean demo user data from PG Manager MongoDB database.")
    parser.add_argument("--wipe-all", action="store_true", help="Completely drop all collections for a fresh start.")
    parser.add_argument("--dry-run", action="store_true", help="Preview what would be removed without deleting.")
    args = parser.parse_args()

    asyncio.run(clean_database(wipe_all=args.wipe_all, dry_run=args.dry_run))


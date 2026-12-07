import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
from beanie import init_beanie

from app.core.config import settings
from app.models import ALL_DOCUMENT_MODELS


async def clear_all_data():
    print(f"Connecting to MongoDB database: '{settings.DATABASE_NAME}'...")
    client = AsyncIOMotorClient(settings.MONGODB_URL)
    db = client[settings.DATABASE_NAME]

    collection_names = await db.list_collection_names()
    print(f"Found {len(collection_names)} collections in database: {collection_names}")

    # Display counts before deletion
    print("\n--- Current Document Counts Before Deletion ---")
    for col_name in collection_names:
        if not col_name.startswith("system."):
            count = await db[col_name].count_documents({})
            print(f" • {col_name}: {count} documents")

    # Drop all application collections to remove all data and stale indexes
    print("\nDropping all application collections...")
    targets = [
        "users",
        "properties",
        "rooms",
        "beds",
        "tenancies",
        "rent_invoices",
        "payments",
        "complaints",
        "notices",
    ]

    for col in targets:
        if col in collection_names:
            await db[col].drop()
            print(f" ✔ Dropped '{col}'")

    # Re-initialize Beanie so fresh schemas and unique indexes are created in clean collections
    print("\nRe-creating clean collections and fresh indexes with Beanie...")
    await init_beanie(database=db, document_models=ALL_DOCUMENT_MODELS, allow_index_dropping=True)
    print(" ✔ Beanie schemas & indexes initialized successfully.")

    # Verify counts after deletion
    print("\n--- Verified Document Counts After Deletion ---")
    all_empty = True
    for model in ALL_DOCUMENT_MODELS:
        col_name = model.get_collection_name()
        count = await model.count()
        print(f" • {col_name}: {count} documents")
        if count != 0:
            all_empty = False

    if all_empty:
        print("\n🎉 SUCCESS: All demo data removed! Database is fresh, clean, and ready for new users.\n")
    else:
        print("\n⚠ Warning: Some collections still have data.\n")

    client.close()


if __name__ == "__main__":
    asyncio.run(clear_all_data())


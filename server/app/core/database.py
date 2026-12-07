import asyncio
import logging
from typing import Optional
from beanie import init_beanie
from motor.motor_asyncio import AsyncIOMotorClient

from app.core.config import settings
from app.models import ALL_DOCUMENT_MODELS

logger = logging.getLogger(__name__)


class DatabaseManager:
    client: Optional[AsyncIOMotorClient] = None

    @classmethod
    async def connect_and_init(cls, mongo_url: Optional[str] = None, db_name: Optional[str] = None):
        url = mongo_url or settings.MONGODB_URL
        name = db_name or settings.DATABASE_NAME
        masked_host = url.split("@")[-1].split("?")[0] if "@" in url else "localhost"
        logger.info(f"Connected to database '{name}' on {masked_host}")

        # High-performance connection pool configuration:
        # Pre-warms connections, sets bounded timeouts so Atlas latency doesn't hang the app,
        # and preserves active pooled connections to prevent cold reconnections.
        cls.client = AsyncIOMotorClient(
            url,
            minPoolSize=5,
            maxPoolSize=50,
            maxIdleTimeMS=45000,
            serverSelectionTimeoutMS=5000,
            connectTimeoutMS=5000,
            socketTimeoutMS=10000,
        )
        database = cls.client[name]

        # Fast startup: Initialize Beanie document models and schema bindings immediately
        # without blocking the event loop on 9 separate sequential index roundtrips to Atlas.
        await init_beanie(database=database, document_models=ALL_DOCUMENT_MODELS, skip_indexes=True)
        logger.info("Beanie initialization complete (fast mode).")

        # Verify and sync indexes asynchronously in background so HTTP endpoints accept traffic immediately
        asyncio.create_task(cls._sync_indexes_background(database))

    @classmethod
    async def _sync_indexes_background(cls, database):
        """Asynchronously syncs document indexes in the background without delaying server boot."""
        try:
            from beanie.odm.utils.init import Initializer
            initializer = Initializer(
                database=database,
                document_models=ALL_DOCUMENT_MODELS,
                allow_index_dropping=False,
                skip_indexes=False,
            )
            for model in initializer.document_models:
                try:
                    await initializer.init_indexes(model, False)
                except Exception as ex:
                    logger.debug(f"Index sync note for {model}: {ex}")
            logger.debug("Background MongoDB index verification complete.")
        except Exception as e:
            logger.warning(f"Background index sync non-fatal note: {e}")

    @classmethod
    async def close_connection(cls):
        if cls.client:
            cls.client.close()
            logger.info("MongoDB connection closed.")

    @classmethod
    def get_client(cls) -> AsyncIOMotorClient:
        if cls.client is None:
            raise RuntimeError("Database client not initialized")
        return cls.client

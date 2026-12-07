from datetime import datetime, timezone
from typing import Optional
from beanie import Document, PydanticObjectId
from pydantic import Field
from pymongo import ASCENDING, IndexModel


class Notice(Document):
    owner_id: PydanticObjectId
    property_id: Optional[PydanticObjectId] = (
        None  # None indicates broadcast to all owner's properties
    )
    title: str
    body: str
    created_by: PydanticObjectId  # user_id of owner
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "notices"
        indexes = [
            "owner_id",
            "property_id",
            IndexModel([("owner_id", ASCENDING), ("created_at", ASCENDING)]),
        ]

from datetime import datetime, timezone
from typing import Optional
from beanie import Document, PydanticObjectId
from pydantic import Field
from pymongo import ASCENDING, IndexModel


class Bed(Document):
    room_id: PydanticObjectId
    property_id: PydanticObjectId
    owner_id: PydanticObjectId
    label: str  # e.g. "Bed A", "Bed B"
    status: str = "vacant"  # "vacant" | "occupied" | "maintenance"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    deleted_at: Optional[datetime] = None

    class Settings:
        name = "beds"
        indexes = [
            "room_id",
            "property_id",
            "owner_id",
            "status",
            IndexModel(
                [("room_id", ASCENDING), ("label", ASCENDING)],
                unique=True,
            ),
            IndexModel([("deleted_at", ASCENDING)]),
        ]


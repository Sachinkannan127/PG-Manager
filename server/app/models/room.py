from datetime import datetime, timezone
from typing import Optional
from beanie import Document, PydanticObjectId
from pydantic import Field
from pymongo import ASCENDING, IndexModel


class Room(Document):
    property_id: PydanticObjectId
    owner_id: PydanticObjectId  # Denormalized for fast ownership checks
    room_no: str
    floor: int = 1
    type: str = "double"  # "single" | "double" | "triple" | "four"
    rent_amount: int  # in paise
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    deleted_at: Optional[datetime] = None

    class Settings:
        name = "rooms"
        indexes = [
            "property_id",
            "owner_id",
            IndexModel(
                [("property_id", ASCENDING), ("room_no", ASCENDING)],
                unique=True,
            ),
            IndexModel([("deleted_at", ASCENDING)]),
        ]


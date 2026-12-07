from datetime import datetime, timezone
from typing import Optional
from beanie import Document, PydanticObjectId
from pydantic import Field
from pymongo import ASCENDING, IndexModel


class Property(Document):
    owner_id: PydanticObjectId
    name: str
    address: str
    city: str
    late_fee_per_day: int = 5000  # in paise (e.g. 5000 = ₹50/day)
    grace_days: int = 5
    late_fee_cap: Optional[int] = None  # in paise (e.g. 100000 = ₹1,000 cap), nullable
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    deleted_at: Optional[datetime] = None

    class Settings:
        name = "properties"
        indexes = [
            "owner_id",
            IndexModel([("owner_id", ASCENDING), ("name", ASCENDING)]),
            IndexModel([("deleted_at", ASCENDING)]),
        ]


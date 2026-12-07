from datetime import datetime, timezone
from typing import Optional
from beanie import Document, PydanticObjectId
from pydantic import Field
from pymongo import ASCENDING, IndexModel


class Attendance(Document):
    user_id: PydanticObjectId
    owner_id: PydanticObjectId
    property_id: Optional[PydanticObjectId] = None
    date: str  # YYYY-MM-DD
    status: str = "present"  # "present" | "absent" | "leave"
    remarks: Optional[str] = None
    marked_by: PydanticObjectId
    marked_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "attendances"
        indexes = [
            IndexModel([("user_id", ASCENDING), ("date", ASCENDING)], unique=True),
            "owner_id",
            "property_id",
            "date",
            "status",
        ]

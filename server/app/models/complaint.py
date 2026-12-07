from datetime import datetime, timezone
from typing import List, Optional
from beanie import Document, PydanticObjectId
from pydantic import BaseModel, Field
from pymongo import ASCENDING, IndexModel


class ComplaintComment(BaseModel):
    user_id: PydanticObjectId
    user_name: str
    user_role: str
    message: str
    attachment_url: Optional[str] = None
    is_status_log: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class Complaint(Document):
    tenancy_id: Optional[PydanticObjectId] = None
    tenant_id: PydanticObjectId
    property_id: PydanticObjectId
    owner_id: PydanticObjectId
    category: str  # Plumbing, Electrical, WiFi, Cleaning, Noise, Other
    title: str
    description: str
    photos: List[str] = Field(default_factory=list)
    priority: str = "medium"  # "low" | "medium" | "high" | "urgent"
    status: str = "open"  # "open" | "assigned" | "in_progress" | "resolved" | "closed"
    assigned_to: Optional[PydanticObjectId] = None  # user_id of staff
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    resolved_at: Optional[datetime] = None
    comments: List[ComplaintComment] = Field(default_factory=list)

    class Settings:
        name = "complaints"
        indexes = [
            "tenant_id",
            "property_id",
            IndexModel([("owner_id", ASCENDING), ("status", ASCENDING)]),
            IndexModel([("assigned_to", ASCENDING), ("status", ASCENDING)]),
            IndexModel([("tenant_id", ASCENDING), ("status", ASCENDING)]),
        ]


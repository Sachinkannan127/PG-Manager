from datetime import datetime, timezone
from typing import Optional
from beanie import Document, Indexed, PydanticObjectId
from pydantic import Field
from pymongo import ASCENDING, IndexModel


class User(Document):
    name: str
    email: Indexed(str, unique=True)
    phone: str = ""
    password_hash: str = ""
    clerk_id: Optional[str] = None
    role: str = "tenant"  # "owner" | "tenant" | "staff"
    must_change_password: bool = False
    owner_id: Optional[PydanticObjectId] = (
        None  # None for owners; for tenant/staff, references the owner
    )
    id_proof_url: Optional[str] = None
    emergency_contact: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    deleted_at: Optional[datetime] = None

    class Settings:
        name = "users"
        indexes = [
            "email",
            "role",
            "owner_id",
            "clerk_id",
            IndexModel([("deleted_at", ASCENDING)]),
        ]

from datetime import datetime, timezone
from typing import Optional
from beanie import Document, PydanticObjectId
from pydantic import Field
from pymongo import ASCENDING, IndexModel


class Tenancy(Document):
    tenant_id: PydanticObjectId
    bed_id: PydanticObjectId
    property_id: PydanticObjectId
    owner_id: PydanticObjectId
    monthly_rent: int  # in paise
    deposit: int  # in paise
    due_day: int = 5  # day of the month (1-31)
    start_date: datetime
    end_date: Optional[datetime] = None
    status: str = "active"  # "active" | "ended"
    deposit_settlement_amount: Optional[int] = None  # in paise (refunded/adjusted)
    settlement_notes: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    deleted_at: Optional[datetime] = None

    class Settings:
        name = "tenancies"
        indexes = [
            "tenant_id",
            "property_id",
            "owner_id",
            "status",
            IndexModel(
                [("bed_id", ASCENDING)],
                unique=True,
                partialFilterExpression={"status": "active"},
            ),
            IndexModel([("deleted_at", ASCENDING)]),
        ]


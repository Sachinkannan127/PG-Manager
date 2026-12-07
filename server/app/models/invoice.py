from datetime import datetime, timezone
from typing import List, Optional
from beanie import Document, PydanticObjectId
from pydantic import Field
from pymongo import ASCENDING, IndexModel


class RentInvoice(Document):
    tenancy_id: PydanticObjectId
    tenant_id: PydanticObjectId
    property_id: PydanticObjectId
    owner_id: PydanticObjectId
    period_month: str  # Format: "YYYY-MM", e.g. "2026-11"
    base_amount: int  # in paise
    late_fee: int = 0  # in paise
    paid_amount: int = 0  # in paise
    due_date: datetime
    status: str = "pending"  # "pending" | "partial" | "paid" | "overdue"
    reminders_sent: List[str] = Field(
        default_factory=list
    )  # e.g. ["before_due", "due_day", "overdue"]
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    deleted_at: Optional[datetime] = None

    @property
    def total_amount(self) -> int:
        return self.base_amount + self.late_fee

    @property
    def outstanding_amount(self) -> int:
        return max(0, (self.base_amount + self.late_fee) - self.paid_amount)

    class Settings:
        name = "rent_invoices"
        indexes = [
            "tenant_id",
            "property_id",
            "owner_id",
            IndexModel(
                [("tenancy_id", ASCENDING), ("period_month", ASCENDING)],
                unique=True,
            ),
            IndexModel([("status", ASCENDING), ("due_date", ASCENDING)]),
            IndexModel([("owner_id", ASCENDING), ("period_month", ASCENDING)]),
            IndexModel([("deleted_at", ASCENDING)]),
        ]

from datetime import datetime, timezone
from typing import Optional
from beanie import Document, PydanticObjectId
from pydantic import Field
from pymongo import ASCENDING, IndexModel


class Payment(Document):
    invoice_id: PydanticObjectId
    amount: int  # in paise
    method: str  # "razorpay" | "cash" | "upi_manual"
    razorpay_order_id: Optional[str] = None
    razorpay_payment_id: Optional[str] = None
    status: str = "created"  # "created" | "captured" | "failed"
    recorded_by: Optional[PydanticObjectId] = None  # user_id of owner/staff if manual payment
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "payments"
        indexes = [
            "invoice_id",
            "status",
            IndexModel([("razorpay_order_id", ASCENDING)]),
            IndexModel(
                [("razorpay_payment_id", ASCENDING)],
                unique=True,
                partialFilterExpression={"razorpay_payment_id": {"$type": "string"}},
            ),
        ]


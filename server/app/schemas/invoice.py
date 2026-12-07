from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class InvoiceResponse(BaseModel):
    id: str
    tenancy_id: str
    tenant_id: str
    tenant_name: Optional[str] = None
    tenant_phone: Optional[str] = None
    property_id: str
    property_name: Optional[str] = None
    room_no: Optional[str] = None
    period_month: str
    base_amount: int
    late_fee: int
    paid_amount: int
    total_amount: int
    outstanding_amount: int
    due_date: datetime
    status: str
    reminders_sent: List[str] = []
    created_at: datetime


class ManualPaymentRequest(BaseModel):
    amount: int = Field(..., gt=0, description="Amount in paise")
    method: str = Field(..., pattern="^(cash|upi_manual)$")
    notes: Optional[str] = None


class ManualPaymentResponse(BaseModel):
    payment_id: str
    invoice_id: str
    amount: int
    new_paid_amount: int
    outstanding_amount: int
    invoice_status: str
    message: str


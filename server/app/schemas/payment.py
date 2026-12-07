from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class CreateOrderRequest(BaseModel):
    invoice_id: str
    amount: Optional[int] = Field(
        None, gt=0, description="Optional custom amount in paise, defaults to remaining balance"
    )


class CreateOrderResponse(BaseModel):
    order_id: str
    amount: int
    currency: str = "INR"
    key_id: str
    invoice_id: str
    tenant_name: str
    tenant_email: str
    tenant_phone: str


class VerifyPaymentRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


class PaymentResponse(BaseModel):
    id: str
    invoice_id: str
    amount: int
    method: str
    razorpay_order_id: Optional[str] = None
    razorpay_payment_id: Optional[str] = None
    status: str
    created_at: datetime


class PaymentDetailResponse(BaseModel):
    id: str
    invoice_id: str
    tenant_name: str
    tenant_phone: Optional[str] = None
    property_name: str
    room_no: Optional[str] = None
    period_month: str
    amount: int
    method: str
    razorpay_order_id: Optional[str] = None
    razorpay_payment_id: Optional[str] = None
    status: str
    created_at: datetime


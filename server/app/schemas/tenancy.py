from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field
from app.schemas.auth import UserProfile


class OnboardTenantRequest(BaseModel):
    property_id: str
    room_id: str
    bed_id: str
    # Tenant info
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    phone: str = Field(..., min_length=10, max_length=15)
    emergency_contact: Optional[str] = None
    id_proof_url: Optional[str] = None
    # Financial & terms
    monthly_rent: int = Field(..., gt=0, description="Monthly rent in paise")
    deposit: int = Field(default=0, ge=0, description="Security deposit in paise")
    due_day: int = Field(default=5, ge=1, le=31, description="Day of month when rent is due")
    start_date: datetime = Field(..., description="Move-in date UTC")


class OnboardTenantResponse(BaseModel):
    tenancy_id: str
    tenant_id: str
    tenant_name: str
    tenant_email: str
    temporary_password: Optional[str] = None  # Returned only if a new user was created
    bed_id: str
    first_invoice_id: Optional[str] = None
    first_invoice_amount: Optional[int] = None
    message: str = "Tenant onboarded successfully."


class MoveOutRequest(BaseModel):
    end_date: datetime
    damages_amount: int = Field(
        default=0, ge=0, description="Damages to deduct from deposit in paise"
    )
    settlement_notes: Optional[str] = None


class MoveOutResponse(BaseModel):
    tenancy_id: str
    status: str
    deposit_original: int
    unpaid_dues: int
    damages: int
    refund_or_due_amount: int  # Positive means refund to tenant, negative means tenant still owes
    final_invoice_id: Optional[str] = None
    message: str


class TenancyResponse(BaseModel):
    id: str
    tenant_id: str
    tenant_name: Optional[str] = None
    tenant_email: Optional[str] = None
    tenant_phone: Optional[str] = None
    property_id: str
    property_name: Optional[str] = None
    room_id: Optional[str] = None
    room_no: Optional[str] = None
    bed_id: str
    bed_label: Optional[str] = None
    monthly_rent: int
    deposit: int
    due_day: int
    start_date: datetime
    end_date: Optional[datetime] = None
    status: str
    deposit_settlement_amount: Optional[int] = None
    settlement_notes: Optional[str] = None
    created_at: datetime


class TenantProfileDetail(BaseModel):
    user: UserProfile
    active_tenancy: Optional[TenancyResponse] = None
    past_tenancies: List[TenancyResponse] = []

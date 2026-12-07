from typing import Optional
from pydantic import BaseModel, EmailStr, Field


class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    phone: str = Field(..., min_length=10, max_length=15)
    password: str = Field(..., min_length=6, max_length=100)
    role: Optional[str] = Field(default="owner", description="Role: 'owner' or 'customer'")


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class ChangePassword(BaseModel):
    old_password: str
    new_password: str = Field(..., min_length=6, max_length=100)


class InviteCustomerRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    phone: str = Field(..., min_length=10, max_length=15)
    emergency_contact: Optional[str] = None


InviteTenantRequest = InviteCustomerRequest


class InviteResponse(BaseModel):
    id: str
    name: str
    email: str
    phone: str
    role: str
    temporary_password: str
    message: str = "User invited successfully. Share the temporary password with the user."


class UserProfile(BaseModel):
    id: str
    name: str
    email: str
    phone: str
    role: str
    must_change_password: bool
    owner_id: Optional[str] = None
    id_proof_url: Optional[str] = None
    emergency_contact: Optional[str] = None
    created_at: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: Optional[str] = None
    token_type: str = "bearer"
    user: UserProfile


class RefreshTokenRequest(BaseModel):
    refresh_token: str


class CreateWardenRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    phone: str = Field(..., min_length=10, max_length=15)
    password: Optional[str] = Field(None, min_length=6, max_length=100)


class ClerkSyncRequest(BaseModel):
    clerk_id: str
    email: EmailStr
    name: Optional[str] = "User"
    phone: Optional[str] = ""
    role: Optional[str] = "owner"



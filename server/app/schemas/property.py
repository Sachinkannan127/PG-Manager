from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class PropertyCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    address: str = Field(..., min_length=5, max_length=300)
    city: str = Field(..., min_length=2, max_length=100)
    late_fee_per_day: int = Field(default=5000, ge=0, description="Late fee per day in paise")
    grace_days: int = Field(default=5, ge=0, le=30, description="Grace period in days")
    late_fee_cap: Optional[int] = Field(default=None, ge=0, description="Maximum late fee in paise")


class PropertyUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=150)
    address: Optional[str] = Field(None, min_length=5, max_length=300)
    city: Optional[str] = Field(None, min_length=2, max_length=100)
    late_fee_per_day: Optional[int] = Field(None, ge=0)
    grace_days: Optional[int] = Field(None, ge=0, le=30)
    late_fee_cap: Optional[int] = Field(None, ge=0)


class PropertyResponse(BaseModel):
    id: str
    owner_id: str
    name: str
    address: str
    city: str
    late_fee_per_day: int
    grace_days: int
    late_fee_cap: Optional[int] = None
    created_at: datetime
    total_rooms: int = 0
    total_beds: int = 0
    occupied_beds: int = 0
    vacant_beds: int = 0


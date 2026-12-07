from typing import List, Optional
from pydantic import BaseModel, Field


class BedCreate(BaseModel):
    label: str = Field(..., min_length=1, max_length=50)
    status: str = Field(default="vacant", pattern="^(vacant|occupied|maintenance)$")


class BedUpdate(BaseModel):
    label: Optional[str] = Field(None, min_length=1, max_length=50)
    status: Optional[str] = Field(None, pattern="^(vacant|occupied|maintenance)$")


class BedResponse(BaseModel):
    id: str
    room_id: str
    property_id: str
    owner_id: str
    label: str
    status: str
    tenant_name: Optional[str] = None
    tenant_id: Optional[str] = None
    tenant_phone: Optional[str] = None
    tenant_email: Optional[str] = None
    tenancy_id: Optional[str] = None
    start_date: Optional[str] = None
    monthly_rent: Optional[int] = None


class RoomCreate(BaseModel):
    room_no: str = Field(..., min_length=1, max_length=50)
    floor: int = Field(default=1, ge=0, le=100)
    type: str = Field(default="double", pattern="^(single|double|triple|four|dormitory)$")
    rent_amount: int = Field(..., gt=0, description="Monthly rent in paise")
    bed_count: Optional[int] = Field(
        default=None, ge=1, le=10, description="Auto-create N beds if provided"
    )


class RoomUpdate(BaseModel):
    room_no: Optional[str] = Field(None, min_length=1, max_length=50)
    floor: Optional[int] = Field(None, ge=0, le=100)
    type: Optional[str] = Field(None, pattern="^(single|double|triple|four|dormitory)$")
    rent_amount: Optional[int] = Field(None, gt=0)


class RoomResponse(BaseModel):
    id: str
    property_id: str
    owner_id: str
    room_no: str
    floor: int
    type: str
    rent_amount: int
    beds: List[BedResponse] = []

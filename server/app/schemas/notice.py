from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class NoticeCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=150)
    body: str = Field(..., min_length=5, max_length=5000)
    property_id: Optional[str] = Field(
        None, description="Optional property ID, null for broadcast to all properties"
    )


class NoticeResponse(BaseModel):
    id: str
    owner_id: str
    property_id: Optional[str] = None
    property_name: Optional[str] = None
    title: str
    body: str
    created_by: str
    created_at: datetime

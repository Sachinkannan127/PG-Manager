from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class CommentItem(BaseModel):
    user_id: str
    user_name: str
    user_role: str
    message: str
    attachment_url: Optional[str] = None
    is_status_log: bool = False
    created_at: datetime


class ComplaintCreate(BaseModel):
    category: str = Field(..., min_length=2, max_length=50)
    title: str = Field(..., min_length=3, max_length=150)
    description: str = Field(..., min_length=5, max_length=2000)
    photos: List[str] = Field(default_factory=list, max_length=3)
    priority: str = Field(default="medium", pattern="^(low|medium|high|urgent)$")


class ComplaintStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(open|assigned|in_progress|resolved|closed)$")
    comment: Optional[str] = Field(None, max_length=1000)


class ComplaintAssignUpdate(BaseModel):
    assigned_to: str = Field(..., description="Staff User ID")
    comment: Optional[str] = Field(None, max_length=1000)


class ComplaintCommentCreate(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    attachment_url: Optional[str] = None


class ComplaintReopenRequest(BaseModel):
    message: str = Field(..., min_length=3, max_length=1000)


class ComplaintResponse(BaseModel):
    id: str
    tenancy_id: Optional[str] = None
    tenant_id: str
    tenant_name: Optional[str] = None
    tenant_phone: Optional[str] = None
    property_id: str
    property_name: Optional[str] = None
    room_no: Optional[str] = None
    category: str
    title: str
    description: str
    photos: List[str] = []
    priority: str
    status: str
    assigned_to: Optional[str] = None
    assigned_to_name: Optional[str] = None
    created_at: datetime
    resolved_at: Optional[datetime] = None
    comments: List[CommentItem] = []


from typing import List, Optional
from pydantic import BaseModel, Field


class AttendanceRecord(BaseModel):
    id: Optional[str] = None
    user_id: str
    user_name: str
    user_email: Optional[str] = None
    user_phone: Optional[str] = None
    room_no: Optional[str] = None
    bed_label: Optional[str] = None
    property_id: str
    property_name: str
    date: str
    status: str = "unmarked"  # "present" | "absent" | "leave" | "unmarked"
    remarks: Optional[str] = None
    marked_at: Optional[str] = None
    marked_by_name: Optional[str] = None
    is_self_checkin: bool = False
    rent_status: Optional[str] = "paid"
    rent_outstanding: int = 0


class MarkAttendanceRequest(BaseModel):
    user_id: str
    date: str  # YYYY-MM-DD
    status: str = Field(..., pattern="^(present|absent|leave|late|half_day)$")
    remarks: Optional[str] = None


class BulkMarkAttendanceRequest(BaseModel):
    date: str  # YYYY-MM-DD
    status: str = Field("present", pattern="^(present|absent|leave|late|half_day)$")
    property_id: Optional[str] = None
    user_ids: Optional[List[str]] = None


class SelfCheckInRequest(BaseModel):
    status: str = Field("present", pattern="^(present|leave|late)$")
    remarks: Optional[str] = None


class TenantAttendanceStatusResponse(BaseModel):
    date: str
    status: str  # "present" | "absent" | "leave" | "late" | "unmarked"
    marked_at: Optional[str] = None
    marked_by_name: Optional[str] = None
    remarks: Optional[str] = None
    is_self_checkin: bool = False
    month_present_days: int = 0
    month_absent_days: int = 0
    month_leave_days: int = 0


class AttendanceSummaryResponse(BaseModel):
    date: str
    total_tenants: int
    present_count: int
    absent_count: int
    leave_count: int
    late_count: int = 0
    unmarked_count: int

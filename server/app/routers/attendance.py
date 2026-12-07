from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from beanie import PydanticObjectId

from app.core.deps import get_effective_owner_id, require_role
from app.core.errors import BadRequestException, NotFoundException
from app.models.attendance import Attendance
from app.models.bed import Bed
from app.models.invoice import RentInvoice
from app.models.property import Property
from app.models.room import Room
from app.models.tenancy import Tenancy
from app.models.user import User
from app.schemas.attendance import (
    AttendanceRecord,
    AttendanceSummaryResponse,
    BulkMarkAttendanceRequest,
    MarkAttendanceRequest,
    SelfCheckInRequest,
    TenantAttendanceStatusResponse,
)

router = APIRouter()


@router.get("", response_model=List[AttendanceRecord])
async def list_attendance(
    date: Optional[str] = Query(None, description="Format: YYYY-MM-DD"),
    property_id: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """
    List daily attendance for all active residents under the owner's properties.
    Includes room & bed info, current presence status, and rent payment status.
    """
    effective_owner_id = get_effective_owner_id(current_user)
    target_date = date or datetime.now(timezone.utc).strftime("%Y-%m-%d")

    # Fetch active tenancies
    query = {"owner_id": effective_owner_id, "status": "active", "deleted_at": None}
    if property_id:
        try:
            query["property_id"] = PydanticObjectId(property_id)
        except Exception:
            return []

    tenancies = await Tenancy.find(query).to_list()
    if not tenancies and current_user.role in ("warden", "staff"):
        fallback_query = {"status": "active", "deleted_at": None}
        if property_id:
            try:
                fallback_query["property_id"] = PydanticObjectId(property_id)
            except Exception:
                return []
        tenancies = await Tenancy.find(fallback_query).to_list()

    if not tenancies:
        return []

    tenant_ids = [t.tenant_id for t in tenancies]
    bed_ids = [t.bed_id for t in tenancies]
    prop_ids = list({t.property_id for t in tenancies})
    tenancy_ids = [t.id for t in tenancies]

    # Batch load users, beds, properties
    users_list = await User.find({"_id": {"$in": tenant_ids}}).to_list()
    user_map = {u.id: u for u in users_list}

    beds_list = await Bed.find({"_id": {"$in": bed_ids}}).to_list()
    bed_map = {b.id: b for b in beds_list}

    room_ids = list({b.room_id for b in beds_list if b.room_id})
    rooms_list = await Room.find({"_id": {"$in": room_ids}}).to_list()
    room_map = {r.id: r for r in rooms_list}

    props_list = await Property.find({"_id": {"$in": prop_ids}}).to_list()
    prop_map = {p.id: p for p in props_list}

    # Fetch attendance records for target_date
    att_list = await Attendance.find(
        {
            "owner_id": effective_owner_id,
            "date": target_date,
            "user_id": {"$in": tenant_ids},
        }
    ).to_list()
    att_map = {a.user_id: a for a in att_list}

    # Fetch marker users
    marker_ids = list({a.marked_by for a in att_list if a.marked_by})
    marker_users = await User.find({"_id": {"$in": marker_ids}}).to_list() if marker_ids else []
    marker_map = {m.id: m.name for m in marker_users}

    # Fetch current month invoices to show rent payment status
    month_str = target_date[:7]
    invoices_list = await RentInvoice.find(
        {
            "tenancy_id": {"$in": tenancy_ids},
            "period_month": month_str,
            "deleted_at": None,
        }
    ).to_list()
    inv_map = {inv.tenancy_id: inv for inv in invoices_list}

    records: List[AttendanceRecord] = []
    for t in tenancies:
        user = user_map.get(t.tenant_id)
        if not user:
            continue

        bed = bed_map.get(t.bed_id)
        room = room_map.get(bed.room_id) if bed and bed.room_id else None
        prop = prop_map.get(t.property_id)

        att = att_map.get(t.tenant_id)
        inv = inv_map.get(t.id)

        current_status = att.status if att else "unmarked"
        if status_filter and status_filter != "all" and current_status != status_filter:
            continue

        is_self = bool(att and att.marked_by == user.id)
        marker_name = (
            "Self (Resident Check-in)"
            if is_self
            else (marker_map.get(att.marked_by) if att and att.marked_by else None)
        )

        records.append(
            AttendanceRecord(
                id=str(att.id) if att else None,
                user_id=str(user.id),
                user_name=user.name,
                user_email=user.email,
                user_phone=user.phone,
                room_no=room.room_no if room else None,
                bed_label=bed.label if bed else None,
                property_id=str(t.property_id),
                property_name=prop.name if prop else "Unknown",
                date=target_date,
                status=current_status,
                remarks=att.remarks if att else None,
                marked_at=att.marked_at.isoformat() if att and att.marked_at else None,
                marked_by_name=marker_name,
                is_self_checkin=is_self,
                rent_status=inv.status if inv else "no_invoice",
                rent_outstanding=inv.outstanding_amount if inv else 0,
            )
        )

    # Sort records: Room number, then user name
    records.sort(key=lambda r: (r.room_no or "", r.user_name))
    return records


@router.post("/mark")
async def mark_attendance(
    payload: MarkAttendanceRequest,
    current_user: User = Depends(require_role("warden", "staff")),
):
    """
    Mark or toggle attendance for a resident on a given date (present, absent, leave).
    Only Wardens / Staff can mark or modify resident attendance; Owners have read-only access.
    """
    try:
        u_id = PydanticObjectId(payload.user_id)
    except Exception:
        raise BadRequestException("Invalid user ID")

    effective_owner_id = get_effective_owner_id(current_user)

    # Verify resident has tenancy with this owner
    tenancy = await Tenancy.find_one(
        Tenancy.tenant_id == u_id,
        Tenancy.owner_id == effective_owner_id,
        Tenancy.status == "active",
        Tenancy.deleted_at == None,
    )
    if not tenancy:
        raise NotFoundException("Active resident tenancy")

    att = await Attendance.find_one(
        Attendance.user_id == u_id,
        Attendance.date == payload.date,
    )

    now = datetime.now(timezone.utc)
    if att:
        att.status = payload.status
        att.remarks = payload.remarks
        att.marked_by = current_user.id
        att.marked_at = now
        await att.save()
    else:
        att = Attendance(
            user_id=u_id,
            owner_id=effective_owner_id,
            property_id=tenancy.property_id,
            date=payload.date,
            status=payload.status,
            remarks=payload.remarks,
            marked_by=current_user.id,
            marked_at=now,
        )
        await att.insert()

    return {
        "success": True,
        "id": str(att.id),
        "user_id": str(u_id),
        "date": att.date,
        "status": att.status,
        "message": f"Resident attendance marked as {att.status}",
    }


@router.post("/mark-all")
async def bulk_mark_attendance(
    payload: BulkMarkAttendanceRequest,
    current_user: User = Depends(require_role("warden", "staff")),
):
    """
    Bulk mark active residents as present/absent for a given date.
    Can mark all residents in a property or only selected user_ids.
    Only Wardens / Staff can mark or modify resident attendance; Owners have read-only access.
    """
    effective_owner_id = get_effective_owner_id(current_user)

    query = {"owner_id": effective_owner_id, "status": "active", "deleted_at": None}
    if payload.property_id:
        try:
            query["property_id"] = PydanticObjectId(payload.property_id)
        except Exception:
            return {"count": 0, "message": "Invalid property ID"}

    if payload.user_ids:
        try:
            u_object_ids = [PydanticObjectId(uid) for uid in payload.user_ids]
            query["tenant_id"] = {"$in": u_object_ids}
        except Exception:
            raise BadRequestException("Invalid user IDs provided")

    tenancies = await Tenancy.find(query).to_list()
    if not tenancies and current_user.role in ("warden", "staff"):
        fallback_query = {"status": "active", "deleted_at": None}
        if payload.property_id:
            try:
                fallback_query["property_id"] = PydanticObjectId(payload.property_id)
            except Exception:
                pass
        if payload.user_ids:
            try:
                u_object_ids = [PydanticObjectId(uid) for uid in payload.user_ids]
                fallback_query["tenant_id"] = {"$in": u_object_ids}
            except Exception:
                raise BadRequestException("Invalid user IDs provided")
        tenancies = await Tenancy.find(fallback_query).to_list()
    now = datetime.now(timezone.utc)
    count = 0

    for t in tenancies:
        att = await Attendance.find_one(
            Attendance.user_id == t.tenant_id,
            Attendance.date == payload.date,
        )
        if att:
            att.status = payload.status
            att.marked_by = current_user.id
            att.marked_at = now
            await att.save()
        else:
            att = Attendance(
                user_id=t.tenant_id,
                owner_id=effective_owner_id,
                property_id=t.property_id,
                date=payload.date,
                status=payload.status,
                marked_by=current_user.id,
                marked_at=now,
            )
            await att.insert()
        count += 1

    return {"success": True, "count": count, "date": payload.date, "status": payload.status}


@router.get("/summary", response_model=AttendanceSummaryResponse)
async def get_attendance_summary(
    date: Optional[str] = Query(None, description="Format: YYYY-MM-DD"),
    property_id: Optional[str] = Query(None),
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """
    Get summary stats of daily attendance (total residents, present, absent, leave, unmarked).
    """
    effective_owner_id = get_effective_owner_id(current_user)
    target_date = date or datetime.now(timezone.utc).strftime("%Y-%m-%d")

    query = {"owner_id": effective_owner_id, "status": "active", "deleted_at": None}
    if property_id:
        try:
            query["property_id"] = PydanticObjectId(property_id)
        except Exception:
            pass

    tenancies = await Tenancy.find(query).to_list()
    if not tenancies and current_user.role in ("warden", "staff"):
        fallback_query = {"status": "active", "deleted_at": None}
        if property_id:
            try:
                fallback_query["property_id"] = PydanticObjectId(property_id)
            except Exception:
                pass
        tenancies = await Tenancy.find(fallback_query).to_list()
    total_tenants = len(tenancies)
    if total_tenants == 0:
        return AttendanceSummaryResponse(
            date=target_date,
            total_tenants=0,
            present_count=0,
            absent_count=0,
            leave_count=0,
            late_count=0,
            unmarked_count=0,
        )

    tenant_ids = [t.tenant_id for t in tenancies]
    att_list = await Attendance.find(
        {
            "owner_id": effective_owner_id,
            "date": target_date,
            "user_id": {"$in": tenant_ids},
        }
    ).to_list()

    present_count = sum(1 for a in att_list if a.status == "present")
    absent_count = sum(1 for a in att_list if a.status == "absent")
    leave_count = sum(1 for a in att_list if a.status == "leave")
    late_count = sum(1 for a in att_list if a.status == "late")
    marked_count = len(att_list)
    unmarked_count = max(0, total_tenants - marked_count)

    return AttendanceSummaryResponse(
        date=target_date,
        total_tenants=total_tenants,
        present_count=present_count,
        absent_count=absent_count,
        leave_count=leave_count,
        late_count=late_count,
        unmarked_count=unmarked_count,
    )


@router.get("/my-status", response_model=TenantAttendanceStatusResponse)
async def get_my_attendance_status(
    date: Optional[str] = Query(None, description="Format: YYYY-MM-DD"),
    current_user: User = Depends(require_role("tenant")),
):
    """
    Get resident's personal attendance status for a given date, with monthly presence summary.
    """
    target_date = date or datetime.now(timezone.utc).strftime("%Y-%m-%d")
    month_str = target_date[:7]

    tenancy = await Tenancy.find_one(
        Tenancy.tenant_id == current_user.id,
        Tenancy.status == "active",
        Tenancy.deleted_at == None,
    )
    if not tenancy:
        raise NotFoundException("Active resident tenancy")

    att = await Attendance.find_one(
        Attendance.user_id == current_user.id,
        Attendance.date == target_date,
    )

    # Monthly attendance records
    month_records = await Attendance.find(
        {
            "user_id": current_user.id,
            "date": {"$regex": f"^{month_str}"},
        }
    ).to_list()

    month_present = sum(1 for a in month_records if a.status == "present")
    month_absent = sum(1 for a in month_records if a.status == "absent")
    month_leave = sum(1 for a in month_records if a.status == "leave")

    is_self = bool(att and att.marked_by == current_user.id)
    marker_name = None
    if att and att.marked_by:
        if is_self:
            marker_name = "Self (Resident Check-in)"
        else:
            m_user = await User.get(att.marked_by)
            marker_name = m_user.name if m_user else "Warden"

    return TenantAttendanceStatusResponse(
        date=target_date,
        status=att.status if att else "unmarked",
        marked_at=att.marked_at.isoformat() if att and att.marked_at else None,
        marked_by_name=marker_name,
        remarks=att.remarks if att else None,
        is_self_checkin=is_self,
        month_present_days=month_present,
        month_absent_days=month_absent,
        month_leave_days=month_leave,
    )


@router.post("/self-checkin", response_model=TenantAttendanceStatusResponse)
async def self_checkin_attendance(
    payload: SelfCheckInRequest,
    current_user: User = Depends(require_role("tenant")),
):
    """
    Allow resident/customer to mark themselves present (self check-in) or request leave for today.
    """
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    tenancy = await Tenancy.find_one(
        Tenancy.tenant_id == current_user.id,
        Tenancy.status == "active",
        Tenancy.deleted_at == None,
    )
    if not tenancy:
        raise NotFoundException("Active resident tenancy required for check-in")

    att = await Attendance.find_one(
        Attendance.user_id == current_user.id,
        Attendance.date == today,
    )

    now = datetime.now(timezone.utc)
    remarks = payload.remarks or (
        "Self Check-In (Present)" if payload.status == "present" else "Leave Request"
    )

    if att:
        att.status = payload.status
        att.remarks = remarks
        att.marked_by = current_user.id
        att.marked_at = now
        await att.save()
    else:
        att = Attendance(
            user_id=current_user.id,
            owner_id=tenancy.owner_id,
            property_id=tenancy.property_id,
            date=today,
            status=payload.status,
            remarks=remarks,
            marked_by=current_user.id,
            marked_at=now,
        )
        await att.insert()

    return await get_my_attendance_status(date=today, current_user=current_user)


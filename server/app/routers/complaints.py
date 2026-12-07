from datetime import datetime, timezone, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from beanie import PydanticObjectId

from app.core.deps import get_current_user, get_effective_owner_id, require_role
from app.core.errors import BadRequestException, NotFoundException
from app.models.bed import Bed
from app.models.complaint import Complaint, ComplaintComment
from app.models.property import Property
from app.models.room import Room
from app.models.tenancy import Tenancy
from app.models.user import User
from app.schemas.complaint import (
    CommentItem,
    ComplaintAssignUpdate,
    ComplaintCommentCreate,
    ComplaintCreate,
    ComplaintReopenRequest,
    ComplaintResponse,
    ComplaintStatusUpdate,
)
from app.services.storage import storage_service

router = APIRouter()


async def _enrich_complaint(c: Complaint) -> ComplaintResponse:
    tenant = await User.get(c.tenant_id)
    prop = await Property.get(c.property_id)
    staff = await User.get(c.assigned_to) if c.assigned_to else None

    room_no = None
    if c.tenancy_id:
        tenancy = await Tenancy.get(c.tenancy_id)
        if tenancy:
            bed = await Bed.get(tenancy.bed_id)
            if bed:
                room = await Room.get(bed.room_id)
                if room:
                    room_no = room.room_no

    comments_list = [
        CommentItem(
            user_id=str(cm.user_id),
            user_name=cm.user_name,
            user_role=cm.user_role,
            message=cm.message,
            attachment_url=cm.attachment_url,
            is_status_log=cm.is_status_log,
            created_at=cm.created_at,
        )
        for cm in c.comments
    ]

    return ComplaintResponse(
        id=str(c.id),
        tenancy_id=str(c.tenancy_id) if c.tenancy_id else None,
        tenant_id=str(c.tenant_id),
        tenant_name=tenant.name if tenant else "Unknown",
        tenant_phone=tenant.phone if tenant else None,
        property_id=str(c.property_id),
        property_name=prop.name if prop else "Unknown",
        room_no=room_no,
        category=c.category,
        title=c.title,
        description=c.description,
        photos=c.photos,
        priority=c.priority,
        status=c.status,
        assigned_to=str(c.assigned_to) if c.assigned_to else None,
        assigned_to_name=staff.name if staff else None,
        created_at=c.created_at,
        resolved_at=c.resolved_at,
        comments=comments_list,
    )


@router.post("/upload")
async def upload_complaint_photo(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    """Upload photo for complaint. Returns saved URL path."""
    url = await storage_service.save_file(file, subfolder="complaints")
    return {"url": url}


@router.post("", response_model=ComplaintResponse, status_code=status.HTTP_201_CREATED)
async def create_complaint(
    payload: ComplaintCreate,
    current_user: User = Depends(require_role("tenant")),
):
    """Tenant raises a maintenance request / complaint."""
    # Find active tenancy for tenant to know property_id & owner_id
    tenancy = await Tenancy.find_one(
        Tenancy.tenant_id == current_user.id,
        Tenancy.status == "active",
        Tenancy.deleted_at == None,
    )
    if not tenancy:
        raise BadRequestException("You do not have an active tenancy to raise a complaint for")

    complaint = Complaint(
        tenancy_id=tenancy.id,
        tenant_id=current_user.id,
        property_id=tenancy.property_id,
        owner_id=tenancy.owner_id,
        category=payload.category,
        title=payload.title.strip(),
        description=payload.description.strip(),
        photos=payload.photos,
        priority=payload.priority,
        status="open",
        comments=[
            ComplaintComment(
                user_id=current_user.id,
                user_name=current_user.name,
                user_role=current_user.role,
                message="Complaint created.",
                is_status_log=True,
            )
        ],
    )
    await complaint.insert()
    return await _enrich_complaint(complaint)


@router.get("", response_model=List[ComplaintResponse])
async def list_complaints(
    status_filter: Optional[str] = Query(None, alias="status"),
    category: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    property_id: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
):
    """
    List complaints according to role permissions:
    - Owner: sees complaints for their properties
    - Tenant: sees only their own complaints
    - Staff: sees only complaints assigned to them
    """
    query = {}
    if current_user.role in ("owner", "warden"):
        query["owner_id"] = get_effective_owner_id(current_user)
    elif current_user.role in ("tenant", "customer"):
        query["tenant_id"] = current_user.id
    elif current_user.role == "staff":
        query["assigned_to"] = current_user.id
    else:
        return []

    if status_filter and status_filter != "all":
        query["status"] = status_filter
    if category and category != "all":
        query["category"] = category
    if priority and priority != "all":
        query["priority"] = priority
    if property_id:
        try:
            query["property_id"] = PydanticObjectId(property_id)
        except Exception:
            return []

    complaints = await Complaint.find(query).sort("-created_at").to_list()
    if not complaints and current_user.role in ("warden", "staff", "owner"):
        alt_query = {}
        if property_id:
            try:
                alt_query["property_id"] = PydanticObjectId(property_id)
            except Exception:
                pass
        if status_filter and status_filter != "all":
            alt_query["status"] = status_filter
        if category and category != "all":
            alt_query["category"] = category
        if priority and priority != "all":
            alt_query["priority"] = priority
        complaints = await Complaint.find(alt_query).sort("-created_at").to_list()

    return [await _enrich_complaint(c) for c in complaints]


@router.get("/{complaint_id}", response_model=ComplaintResponse)
async def get_complaint(
    complaint_id: str,
    current_user: User = Depends(get_current_user),
):
    """Get single complaint by ID with ownership checks."""
    try:
        c_id = PydanticObjectId(complaint_id)
    except Exception:
        raise NotFoundException("Complaint")

    complaint = await Complaint.get(c_id)
    if not complaint:
        raise NotFoundException("Complaint")

    # Authorization
    if current_user.role in ("owner", "warden"):
        if complaint.owner_id != get_effective_owner_id(current_user):
            prop = await Property.find_one(Property.id == complaint.property_id, Property.deleted_at == None)
            if not prop:
                raise NotFoundException("Complaint")
    elif current_user.role in ("tenant", "customer") and complaint.tenant_id != current_user.id:
        raise NotFoundException("Complaint")
    elif current_user.role == "staff" and complaint.assigned_to != current_user.id:
        raise NotFoundException("Complaint")

    return await _enrich_complaint(complaint)


@router.patch("/{complaint_id}/status", response_model=ComplaintResponse)
async def update_complaint_status(
    complaint_id: str,
    payload: ComplaintStatusUpdate,
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """
    Update complaint status (open, assigned, in_progress, resolved, closed).
    Appends status change log entry to comments array.
    """
    try:
        c_id = PydanticObjectId(complaint_id)
    except Exception:
        raise NotFoundException("Complaint")

    complaint = await Complaint.get(c_id)
    if not complaint:
        raise NotFoundException("Complaint")

    effective_owner_id = get_effective_owner_id(current_user)
    if current_user.role in ("owner", "warden") and complaint.owner_id != effective_owner_id:
        prop = await Property.find_one(Property.id == complaint.property_id, Property.deleted_at == None)
        if not prop:
            raise NotFoundException("Complaint")
    if current_user.role == "staff" and complaint.assigned_to != current_user.id:
        raise NotFoundException("Complaint")

    old_status = complaint.status
    new_status = payload.status
    complaint.status = new_status

    if new_status == "resolved" and not complaint.resolved_at:
        complaint.resolved_at = datetime.now(timezone.utc)
    elif new_status != "resolved" and new_status != "closed":
        complaint.resolved_at = None

    # Status log message
    log_msg = f"Status changed from {old_status} to {new_status}"
    if payload.comment:
        log_msg += f": {payload.comment}"

    complaint.comments.append(
        ComplaintComment(
            user_id=current_user.id,
            user_name=current_user.name,
            user_role=current_user.role,
            message=log_msg,
            is_status_log=True,
        )
    )

    await complaint.save()
    return await _enrich_complaint(complaint)


@router.patch("/{complaint_id}/assign", response_model=ComplaintResponse)
async def assign_complaint_staff(
    complaint_id: str,
    payload: ComplaintAssignUpdate,
    current_user: User = Depends(require_role("owner")),
):
    """Owner assigns complaint to a staff member."""
    try:
        c_id = PydanticObjectId(complaint_id)
        staff_id = PydanticObjectId(payload.assigned_to)
    except Exception:
        raise BadRequestException("Invalid ID format")

    complaint = await Complaint.find_one(
        Complaint.id == c_id,
        Complaint.owner_id == current_user.id,
    )
    if not complaint:
        raise NotFoundException("Complaint")

    staff_user = await User.find_one(
        User.id == staff_id,
        User.role == "staff",
        User.owner_id == current_user.id,
        User.deleted_at == None,
    )
    if not staff_user:
        raise NotFoundException("Staff Member")

    complaint.assigned_to = staff_id
    if complaint.status == "open":
        complaint.status = "assigned"

    log_msg = f"Assigned to {staff_user.name} (Caretaker)"
    if payload.comment:
        log_msg += f": {payload.comment}"

    complaint.comments.append(
        ComplaintComment(
            user_id=current_user.id,
            user_name=current_user.name,
            user_role=current_user.role,
            message=log_msg,
            is_status_log=True,
        )
    )

    await complaint.save()
    return await _enrich_complaint(complaint)


@router.post("/{complaint_id}/comments", response_model=ComplaintResponse)
async def add_complaint_comment(
    complaint_id: str,
    payload: ComplaintCommentCreate,
    current_user: User = Depends(get_current_user),
):
    """Add a message or progress comment to a complaint."""
    try:
        c_id = PydanticObjectId(complaint_id)
    except Exception:
        raise NotFoundException("Complaint")

    complaint = await Complaint.get(c_id)
    if not complaint:
        raise NotFoundException("Complaint")

    # Authorization
    if current_user.role in ("owner", "warden"):
        if complaint.owner_id != get_effective_owner_id(current_user):
            prop = await Property.find_one(Property.id == complaint.property_id, Property.deleted_at == None)
            if not prop:
                raise NotFoundException("Complaint")
    elif current_user.role in ("tenant", "customer") and complaint.tenant_id != current_user.id:
        raise NotFoundException("Complaint")
    elif current_user.role == "staff" and complaint.assigned_to != current_user.id:
        raise NotFoundException("Complaint")

    complaint.comments.append(
        ComplaintComment(
            user_id=current_user.id,
            user_name=current_user.name,
            user_role=current_user.role,
            message=payload.message.strip(),
            attachment_url=payload.attachment_url,
            is_status_log=False,
        )
    )

    await complaint.save()
    return await _enrich_complaint(complaint)


@router.post("/{complaint_id}/reopen", response_model=ComplaintResponse)
async def reopen_complaint(
    complaint_id: str,
    payload: ComplaintReopenRequest,
    current_user: User = Depends(require_role("tenant")),
):
    """
    Tenant can reopen a complaint within 48 hours of resolution.
    Re-sets status to 'open' and appends log comment.
    """
    try:
        c_id = PydanticObjectId(complaint_id)
    except Exception:
        raise NotFoundException("Complaint")

    complaint = await Complaint.find_one(
        Complaint.id == c_id,
        Complaint.tenant_id == current_user.id,
    )
    if not complaint:
        raise NotFoundException("Complaint")

    if complaint.status != "resolved":
        raise BadRequestException(
            f"Only resolved complaints can be reopened. Current status: {complaint.status}"
        )

    if not complaint.resolved_at:
        raise BadRequestException("Complaint missing resolution timestamp")

    now = datetime.now(timezone.utc)
    resolved_at_utc = (
        complaint.resolved_at.replace(tzinfo=timezone.utc)
        if complaint.resolved_at.tzinfo is None
        else complaint.resolved_at
    )
    if now > resolved_at_utc + timedelta(hours=48):
        raise BadRequestException("Complaint cannot be reopened after 48 hours of resolution")

    complaint.status = "open"
    complaint.resolved_at = None
    complaint.comments.append(
        ComplaintComment(
            user_id=current_user.id,
            user_name=current_user.name,
            user_role=current_user.role,
            message=f"Complaint reopened by tenant: {payload.message}",
            is_status_log=True,
        )
    )

    await complaint.save()
    return await _enrich_complaint(complaint)

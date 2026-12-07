from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from beanie import PydanticObjectId

from app.core.deps import get_current_user, require_role
from app.core.errors import NotFoundException
from app.models.notice import Notice
from app.models.property import Property
from app.models.tenancy import Tenancy
from app.models.user import User
from app.schemas.notice import NoticeCreate, NoticeResponse

router = APIRouter()


async def _enrich_notice(n: Notice) -> NoticeResponse:
    prop_name = "All Properties"
    if n.property_id:
        prop = await Property.get(n.property_id)
        if prop:
            prop_name = prop.name

    return NoticeResponse(
        id=str(n.id),
        owner_id=str(n.owner_id),
        property_id=str(n.property_id) if n.property_id else None,
        property_name=prop_name,
        title=n.title,
        body=n.body,
        created_by=str(n.created_by),
        created_at=n.created_at,
    )


@router.get("", response_model=List[NoticeResponse])
async def list_notices(
    property_id: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
):
    """
    List notices:
    - Owners see all notices they have posted
    - Tenants see notices relevant to their active property and broadcast notices (property_id == None)
    """
    if current_user.role == "owner":
        query = {"owner_id": current_user.id}
        if property_id:
            try:
                query["property_id"] = PydanticObjectId(property_id)
            except Exception:
                return []
        notices = await Notice.find(query).sort("-created_at").to_list()
    elif current_user.role == "tenant":
        active_tenancy = await Tenancy.find_one(
            Tenancy.tenant_id == current_user.id,
            Tenancy.status == "active",
            Tenancy.deleted_at == None,
        )
        if not active_tenancy:
            # Check notices directed to this tenant's owner without property
            notices = []
        else:
            # Relevant to tenant's property OR broadcast (property_id is None)
            notices = (
                await Notice.find(
                    {
                        "owner_id": active_tenancy.owner_id,
                        "$or": [
                            {"property_id": active_tenancy.property_id},
                            {"property_id": None},
                        ],
                    }
                )
                .sort("-created_at")
                .to_list()
            )
    else:
        # Staff notices for their owner
        notices = (
            await Notice.find({"owner_id": current_user.owner_id}).sort("-created_at").to_list()
        )

    return [await _enrich_notice(n) for n in notices]


@router.post("", response_model=NoticeResponse, status_code=status.HTTP_201_CREATED)
async def create_notice(
    payload: NoticeCreate,
    current_user: User = Depends(require_role("owner")),
):
    """Owner posts a notice to a specific property or broadcasts to all properties."""
    prop_id = None
    if payload.property_id:
        try:
            prop_id = PydanticObjectId(payload.property_id)
            prop = await Property.find_one(
                Property.id == prop_id,
                Property.owner_id == current_user.id,
                Property.deleted_at == None,
            )
            if not prop:
                raise NotFoundException("Property")
        except Exception:
            raise NotFoundException("Property")

    notice = Notice(
        owner_id=current_user.id,
        property_id=prop_id,
        title=payload.title.strip(),
        body=payload.body.strip(),
        created_by=current_user.id,
    )
    await notice.insert()
    return await _enrich_notice(notice)


@router.delete("/{notice_id}")
async def delete_notice(
    notice_id: str,
    current_user: User = Depends(require_role("owner")),
):
    """Owner deletes a notice."""
    try:
        n_id = PydanticObjectId(notice_id)
    except Exception:
        raise NotFoundException("Notice")

    notice = await Notice.find_one(
        Notice.id == n_id,
        Notice.owner_id == current_user.id,
    )
    if not notice:
        raise NotFoundException("Notice")

    await notice.delete()
    return {"message": "Notice deleted successfully"}

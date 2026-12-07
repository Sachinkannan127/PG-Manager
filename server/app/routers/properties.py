from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, status
from beanie import PydanticObjectId

from app.core.deps import get_effective_owner_id, require_role
from app.core.errors import NotFoundException
from app.models.bed import Bed
from app.models.property import Property
from app.models.room import Room
from app.models.user import User
from app.schemas.property import PropertyCreate, PropertyResponse, PropertyUpdate

router = APIRouter()


async def _enrich_property(prop: Property) -> PropertyResponse:
    # Compute counts
    total_rooms = await Room.find(
        Room.property_id == prop.id,
        Room.deleted_at == None,
    ).count()

    total_beds = await Bed.find(
        Bed.property_id == prop.id,
        Bed.deleted_at == None,
    ).count()

    occupied_beds = await Bed.find(
        Bed.property_id == prop.id,
        Bed.status == "occupied",
        Bed.deleted_at == None,
    ).count()

    vacant_beds = await Bed.find(
        Bed.property_id == prop.id,
        Bed.status == "vacant",
        Bed.deleted_at == None,
    ).count()

    return PropertyResponse(
        id=str(prop.id),
        owner_id=str(prop.owner_id),
        name=prop.name,
        address=prop.address,
        city=prop.city,
        late_fee_per_day=prop.late_fee_per_day,
        grace_days=prop.grace_days,
        late_fee_cap=prop.late_fee_cap,
        created_at=prop.created_at,
        total_rooms=total_rooms,
        total_beds=total_beds,
        occupied_beds=occupied_beds,
        vacant_beds=vacant_beds,
    )


@router.get("", response_model=List[PropertyResponse])
async def list_properties(current_user: User = Depends(require_role("owner", "warden", "staff"))):
    """List all properties belonging to the logged-in owner or warden's owner."""
    owner_id = get_effective_owner_id(current_user)
    properties = await Property.find(
        Property.owner_id == owner_id,
        Property.deleted_at == None,
    ).to_list()

    # If warden/staff and no properties found with owner_id, look up active properties
    if not properties and current_user.role in ("warden", "staff"):
        properties = await Property.find(Property.deleted_at == None).to_list()
        if properties and not current_user.owner_id:
            current_user.owner_id = properties[0].owner_id
            await current_user.save()

    return [await _enrich_property(p) for p in properties]


@router.post("", response_model=PropertyResponse, status_code=status.HTTP_201_CREATED)
async def create_property(
    payload: PropertyCreate,
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """Create a new PG / Hostel property."""
    owner_id = get_effective_owner_id(current_user)
    prop = Property(
        owner_id=owner_id,
        name=payload.name.strip(),
        address=payload.address.strip(),
        city=payload.city.strip(),
        late_fee_per_day=payload.late_fee_per_day,
        grace_days=payload.grace_days,
        late_fee_cap=payload.late_fee_cap,
    )
    await prop.insert()
    return await _enrich_property(prop)


@router.get("/{property_id}", response_model=PropertyResponse)
async def get_property(
    property_id: str,
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """Get single property details. Enforces owner_id ownership check (returns 404 if not found/unauthorized)."""
    try:
        obj_id = PydanticObjectId(property_id)
    except Exception:
        raise NotFoundException("Property")

    owner_id = get_effective_owner_id(current_user)
    prop = await Property.find_one(
        Property.id == obj_id,
        Property.owner_id == owner_id,
        Property.deleted_at == None,
    )
    if not prop and current_user.role in ("warden", "staff"):
        prop = await Property.find_one(
            Property.id == obj_id,
            Property.deleted_at == None,
        )
    if not prop:
        raise NotFoundException("Property")

    return await _enrich_property(prop)


@router.put("/{property_id}", response_model=PropertyResponse)
async def update_property(
    property_id: str,
    payload: PropertyUpdate,
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """Update property settings (late fee, grace days, etc.)."""
    try:
        obj_id = PydanticObjectId(property_id)
    except Exception:
        raise NotFoundException("Property")

    owner_id = get_effective_owner_id(current_user)
    prop = await Property.find_one(
        Property.id == obj_id,
        Property.owner_id == owner_id,
        Property.deleted_at == None,
    )
    if not prop and current_user.role in ("warden", "staff"):
        prop = await Property.find_one(
            Property.id == obj_id,
            Property.deleted_at == None,
        )
    if not prop:
        raise NotFoundException("Property")

    update_dict = payload.model_dump(exclude_unset=True)
    for key, value in update_dict.items():
        if value is not None:
            setattr(prop, key, value)

    await prop.save()
    return await _enrich_property(prop)


@router.delete("/{property_id}")
async def delete_property(
    property_id: str,
    current_user: User = Depends(require_role("owner")),
):
    """Soft delete property."""
    try:
        obj_id = PydanticObjectId(property_id)
    except Exception:
        raise NotFoundException("Property")

    prop = await Property.find_one(
        Property.id == obj_id,
        Property.owner_id == current_user.id,
        Property.deleted_at == None,
    )
    if not prop:
        raise NotFoundException("Property")

    now = datetime.now(timezone.utc)
    prop.deleted_at = now
    await prop.save()

    # Soft delete rooms and beds
    await Room.find(Room.property_id == prop.id).update({"$set": {"deleted_at": now}})
    await Bed.find(Bed.property_id == prop.id).update({"$set": {"deleted_at": now}})

    return {"message": "Property deleted successfully"}


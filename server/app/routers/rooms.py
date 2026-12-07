from typing import List
from fastapi import APIRouter, Depends, status
from beanie import PydanticObjectId
from pymongo.errors import DuplicateKeyError

from app.core.deps import get_effective_owner_id, require_role
from app.core.errors import BadRequestException, ConflictException, NotFoundException
from app.models.bed import Bed
from app.models.property import Property
from app.models.room import Room
from app.models.tenancy import Tenancy
from app.models.user import User
from app.schemas.room import (
    BedCreate,
    BedResponse,
    BedUpdate,
    RoomCreate,
    RoomResponse,
    RoomUpdate,
)

router = APIRouter()


async def _enrich_bed(bed: Bed) -> BedResponse:
    tenant_name = None
    tenancy_id = None
    tenant_id = None
    tenant_phone = None
    tenant_email = None
    start_date = None
    monthly_rent = None

    if bed.status == "occupied":
        active_tenancy = await Tenancy.find_one(
            Tenancy.bed_id == bed.id,
            Tenancy.status == "active",
            Tenancy.deleted_at == None,
        )
        if active_tenancy:
            tenancy_id = str(active_tenancy.id)
            tenant_id = str(active_tenancy.tenant_id)
            start_date = active_tenancy.start_date.isoformat() if active_tenancy.start_date else None
            monthly_rent = active_tenancy.monthly_rent
            tenant = await User.get(active_tenancy.tenant_id)
            if tenant:
                tenant_name = tenant.name
                tenant_phone = tenant.phone
                tenant_email = tenant.email

    return BedResponse(
        id=str(bed.id),
        room_id=str(bed.room_id),
        property_id=str(bed.property_id),
        owner_id=str(bed.owner_id),
        label=bed.label,
        status=bed.status,
        tenant_name=tenant_name,
        tenant_id=tenant_id,
        tenant_phone=tenant_phone,
        tenant_email=tenant_email,
        tenancy_id=tenancy_id,
        start_date=start_date,
        monthly_rent=monthly_rent,
    )


async def _enrich_room(room: Room) -> RoomResponse:
    beds = (
        await Bed.find(
            Bed.room_id == room.id,
            Bed.deleted_at == None,
        )
        .sort("label")
        .to_list()
    )

    enriched_beds = [await _enrich_bed(b) for b in beds]

    return RoomResponse(
        id=str(room.id),
        property_id=str(room.property_id),
        owner_id=str(room.owner_id),
        room_no=room.room_no,
        floor=room.floor,
        type=room.type,
        rent_amount=room.rent_amount,
        beds=enriched_beds,
    )


@router.get("/properties/{property_id}/rooms", response_model=List[RoomResponse])
async def list_rooms(
    property_id: str,
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """List all rooms and beds in a property."""
    try:
        prop_id = PydanticObjectId(property_id)
    except Exception:
        raise NotFoundException("Property")

    owner_id = get_effective_owner_id(current_user)
    # Ownership check
    prop = await Property.find_one(
        Property.id == prop_id,
        Property.owner_id == owner_id,
        Property.deleted_at == None,
    )
    if not prop and current_user.role in ("warden", "staff"):
        prop = await Property.find_one(Property.id == prop_id, Property.deleted_at == None)
    if not prop:
        raise NotFoundException("Property")

    rooms = (
        await Room.find(
            Room.property_id == prop_id,
            Room.deleted_at == None,
        )
        .sort("room_no")
        .to_list()
    )

    return [await _enrich_room(r) for r in rooms]


@router.post(
    "/properties/{property_id}/rooms",
    response_model=RoomResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_room(
    property_id: str,
    payload: RoomCreate,
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """Create a new room in a property. Optionally auto-creates beds."""
    try:
        prop_id = PydanticObjectId(property_id)
    except Exception:
        raise NotFoundException("Property")

    owner_id = get_effective_owner_id(current_user)
    prop = await Property.find_one(
        Property.id == prop_id,
        Property.owner_id == owner_id,
        Property.deleted_at == None,
    )
    if not prop and current_user.role in ("warden", "staff"):
        prop = await Property.find_one(Property.id == prop_id, Property.deleted_at == None)
    if not prop:
        raise NotFoundException("Property")

    # Check for duplicate room_no
    existing_room = await Room.find_one(
        Room.property_id == prop_id,
        Room.room_no == payload.room_no.strip(),
        Room.deleted_at == None,
    )
    if existing_room:
        raise ConflictException(f"Room number '{payload.room_no}' already exists in this property")

    room = Room(
        property_id=prop_id,
        owner_id=prop.owner_id,
        room_no=payload.room_no.strip(),
        floor=payload.floor,
        type=payload.type,
        rent_amount=payload.rent_amount,
    )
    try:
        await room.insert()
    except DuplicateKeyError:
        raise ConflictException(f"Room number '{payload.room_no}' already exists in this property")

    # Auto-create beds if bed_count or inferred from type
    count = payload.bed_count
    if count is None:
        type_to_count = {"single": 1, "double": 2, "triple": 3, "four": 4}
        count = type_to_count.get(payload.type, 1)

    for i in range(1, count + 1):
        bed = Bed(
            room_id=room.id,
            property_id=prop_id,
            owner_id=owner_id,
            label=f"Bed {i}",
            status="vacant",
        )
        await bed.insert()

    return await _enrich_room(room)


@router.put("/rooms/{room_id}", response_model=RoomResponse)
async def update_room(
    room_id: str,
    payload: RoomUpdate,
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """Update room attributes."""
    try:
        r_id = PydanticObjectId(room_id)
    except Exception:
        raise NotFoundException("Room")

    owner_id = get_effective_owner_id(current_user)
    room = await Room.find_one(
        Room.id == r_id,
        Room.owner_id == owner_id,
        Room.deleted_at == None,
    )
    if not room and current_user.role in ("warden", "staff"):
        room = await Room.find_one(Room.id == r_id, Room.deleted_at == None)
    if not room:
        raise NotFoundException("Room")

    update_dict = payload.model_dump(exclude_unset=True)
    if "room_no" in update_dict and update_dict["room_no"]:
        # Check duplicate
        exists = await Room.find_one(
            Room.property_id == room.property_id,
            Room.room_no == update_dict["room_no"].strip(),
            Room.id != room.id,
            Room.deleted_at == None,
        )
        if exists:
            raise ConflictException(f"Room number '{update_dict['room_no']}' already exists")
        room.room_no = update_dict["room_no"].strip()

    if "floor" in update_dict and update_dict["floor"] is not None:
        room.floor = update_dict["floor"]
    if "type" in update_dict and update_dict["type"]:
        room.type = update_dict["type"]
    if "rent_amount" in update_dict and update_dict["rent_amount"] is not None:
        room.rent_amount = update_dict["rent_amount"]

    await room.save()
    return await _enrich_room(room)


@router.post(
    "/rooms/{room_id}/beds", response_model=BedResponse, status_code=status.HTTP_201_CREATED
)
async def add_bed_to_room(
    room_id: str,
    payload: BedCreate,
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """Add a new bed to a room."""
    try:
        r_id = PydanticObjectId(room_id)
    except Exception:
        raise NotFoundException("Room")

    owner_id = get_effective_owner_id(current_user)
    room = await Room.find_one(
        Room.id == r_id,
        Room.owner_id == owner_id,
        Room.deleted_at == None,
    )
    if not room and current_user.role in ("warden", "staff"):
        room = await Room.find_one(Room.id == r_id, Room.deleted_at == None)
    if not room:
        raise NotFoundException("Room")

    # Check duplicate bed label
    existing = await Bed.find_one(
        Bed.room_id == room.id,
        Bed.label == payload.label.strip(),
        Bed.deleted_at == None,
    )
    if existing:
        raise ConflictException(f"Bed '{payload.label}' already exists in this room")

    bed = Bed(
        room_id=room.id,
        property_id=room.property_id,
        owner_id=owner_id,
        label=payload.label.strip(),
        status=payload.status,
    )
    await bed.insert()
    return await _enrich_bed(bed)


@router.put("/beds/{bed_id}", response_model=BedResponse)
async def update_bed(
    bed_id: str,
    payload: BedUpdate,
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """Update bed status (vacant, maintenance) or label."""
    try:
        b_id = PydanticObjectId(bed_id)
    except Exception:
        raise NotFoundException("Bed")

    owner_id = get_effective_owner_id(current_user)
    bed = await Bed.find_one(
        Bed.id == b_id,
        Bed.owner_id == owner_id,
        Bed.deleted_at == None,
    )
    if not bed and current_user.role in ("warden", "staff"):
        bed = await Bed.find_one(Bed.id == b_id, Bed.deleted_at == None)
    if not bed:
        raise NotFoundException("Bed")

    if payload.status:
        # If trying to mark vacant while active tenancy exists, disallow
        if payload.status != "occupied" and bed.status == "occupied":
            active_tenancy = await Tenancy.find_one(
                Tenancy.bed_id == bed.id,
                Tenancy.status == "active",
                Tenancy.deleted_at == None,
            )
            if active_tenancy:
                raise BadRequestException(
                    "Cannot change bed status directly while an active tenancy exists. Use Move-out workflow."
                )
        bed.status = payload.status

    if payload.label:
        existing = await Bed.find_one(
            Bed.room_id == bed.room_id,
            Bed.label == payload.label.strip(),
            Bed.id != bed.id,
            Bed.deleted_at == None,
        )
        if existing:
            raise ConflictException(f"Bed '{payload.label}' already exists in this room")
        bed.label = payload.label.strip()

    await bed.save()
    return await _enrich_bed(bed)

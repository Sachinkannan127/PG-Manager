from fastapi import APIRouter, Depends, Request, status
from beanie import PydanticObjectId
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.deps import get_current_user, get_effective_owner_id, require_role
from app.core.errors import BadRequestException, ConflictException, UnauthorizedException
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_refresh_token,
    generate_temporary_password,
    get_password_hash,
    verify_password,
)
from app.models.user import User
from app.schemas.auth import (
    ChangePassword,
    ClerkSyncRequest,
    CreateWardenRequest,
    InviteCustomerRequest,
    InviteResponse,
    RefreshTokenRequest,
    TokenResponse,
    UserLogin,
    UserProfile,
    UserRegister,
)

router = APIRouter()
limiter = Limiter(key_func=get_remote_address)


def _user_to_profile(user: User) -> UserProfile:
    return UserProfile(
        id=str(user.id),
        name=user.name,
        email=user.email,
        phone=user.phone,
        role=user.role,
        must_change_password=user.must_change_password,
        owner_id=str(user.owner_id) if user.owner_id else None,
        id_proof_url=user.id_proof_url,
        emergency_contact=user.emergency_contact,
        created_at=user.created_at.isoformat(),
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(payload: UserRegister):
    """
    User signup endpoint for Owner, Warden or Customer.
    Supports seamless new customer account recreation and credentials setup.
    """
    clean_email = payload.email.lower().strip()
    existing_user = await User.find_one(User.email == clean_email)

    # Allowed roles: owner, warden, customer
    req_role = (payload.role or "owner").lower()
    if req_role in ["customer", "tenant"]:
        assigned_role = "customer"
    elif req_role in ["warden", "staff"]:
        assigned_role = "warden"
    else:
        assigned_role = "owner"

    if existing_user:
        if (assigned_role == "customer" and existing_user.role in ["customer", "tenant"]) or (
            assigned_role == "warden" and existing_user.role in ["warden", "staff"]
        ):
            # Customer / Warden Account Recreation / Password Setup:
            existing_user.name = payload.name.strip()
            if payload.phone:
                existing_user.phone = payload.phone.strip()
            existing_user.password_hash = get_password_hash(payload.password)
            existing_user.must_change_password = False
            existing_user.deleted_at = None
            if assigned_role == "warden" and not existing_user.owner_id:
                primary_owner = await User.find_one(User.role == "owner", User.deleted_at == None)
                if primary_owner:
                    existing_user.owner_id = primary_owner.id
            await existing_user.save()
            user_record = existing_user
        else:
            raise ConflictException("An account with this email address already exists")
    else:
        owner_link = None
        if assigned_role == "warden":
            primary_owner = await User.find_one(User.role == "owner", User.deleted_at == None)
            if primary_owner:
                owner_link = primary_owner.id

        new_user = User(
            name=payload.name.strip(),
            email=clean_email,
            phone=payload.phone.strip(),
            password_hash=get_password_hash(payload.password),
            role=assigned_role,
            must_change_password=False,
            owner_id=owner_link,
        )
        await new_user.insert()
        user_record = new_user

    access_token = create_access_token(subject=str(user_record.id), role=user_record.role)
    refresh_token = create_refresh_token(subject=str(user_record.id), role=user_record.role)
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        user=_user_to_profile(user_record),
    )


@router.post("/login", response_model=TokenResponse)
@limiter.limit("15/minute")
async def login(request: Request, payload: UserLogin):
    """Login for Owner and Customer roles. Rate limited."""
    user = await User.find_one(
        User.email == payload.email.lower(),
        User.deleted_at == None,
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise UnauthorizedException("Invalid email or password")

    access_token = create_access_token(subject=str(user.id), role=user.role)
    refresh_token = create_refresh_token(subject=str(user.id), role=user.role)
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        user=_user_to_profile(user),
    )


@router.post("/clerk-sync", response_model=TokenResponse)
async def clerk_sync(payload: ClerkSyncRequest):
    """
    Synchronizes a Clerk-authenticated user with the MongoDB database.
    Supported roles: 'owner' or 'customer'.
    """
    user = await User.find_one(User.clerk_id == payload.clerk_id, User.deleted_at == None)

    if not user:
        user = await User.find_one(User.email == payload.email.lower(), User.deleted_at == None)
        if user:
            user.clerk_id = payload.clerk_id
            await user.save()

    req_role = (payload.role or "customer").lower()
    if req_role == "owner":
        target_role = "owner"
    elif req_role in ["warden", "staff"]:
        target_role = "warden"
    else:
        target_role = "customer"

    if not user:
        owner_link = None
        if target_role in ("warden", "staff"):
            primary_owner = await User.find_one(User.role == "owner", User.deleted_at == None)
            if primary_owner:
                owner_link = primary_owner.id

        user = User(
            name=payload.name or "User",
            email=payload.email.lower(),
            phone=payload.phone or "",
            clerk_id=payload.clerk_id,
            role=target_role,
            must_change_password=False,
            owner_id=owner_link,
        )
        await user.insert()
    else:
        # Dynamically synchronize role if the user chose a specific role (e.g. Owner vs Customer)
        if payload.role and user.role != target_role:
            user.role = target_role
        if user.role in ("warden", "staff") and not user.owner_id:
            primary_owner = await User.find_one(User.role == "owner", User.deleted_at == None)
            if primary_owner:
                user.owner_id = primary_owner.id
        await user.save()

    access_token = create_access_token(subject=str(user.id), role=user.role)
    refresh_token = create_refresh_token(subject=str(user.id), role=user.role)
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        user=_user_to_profile(user),
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh_access_token(payload: RefreshTokenRequest):
    """
    Exchanges a valid refresh token for a fresh access token and a rotated refresh token.
    """
    token_data = decode_refresh_token(payload.refresh_token)
    if not token_data:
        raise UnauthorizedException("Invalid or expired refresh token")

    if token_data.get("type") != "refresh":
        raise UnauthorizedException("Provided token is not a refresh token")

    user_id = token_data.get("sub")
    if not user_id:
        raise UnauthorizedException("Token payload missing user identifier")

    try:
        obj_id = PydanticObjectId(user_id)
    except Exception:
        raise UnauthorizedException("Invalid user ID in refresh token")

    user = await User.find_one(User.id == obj_id, User.deleted_at == None)
    if not user:
        raise UnauthorizedException("User no longer exists or has been deactivated")

    new_access_token = create_access_token(subject=str(user.id), role=user.role)
    new_refresh_token = create_refresh_token(subject=str(user.id), role=user.role)

    return TokenResponse(
        access_token=new_access_token,
        refresh_token=new_refresh_token,
        token_type="bearer",
        user=_user_to_profile(user),
    )


@router.post("/change-password")
async def change_password(
    payload: ChangePassword,
    current_user: User = Depends(get_current_user),
):
    """Change password. Used for both forced first-time change and self-service updates."""
    if current_user.password_hash and not verify_password(
        payload.old_password, current_user.password_hash
    ):
        raise UnauthorizedException("Current password does not match")

    current_user.password_hash = get_password_hash(payload.new_password)
    current_user.must_change_password = False
    await current_user.save()

    return {"message": "Password updated successfully"}


@router.post("/invite-customer", response_model=InviteResponse)
@router.post("/invite-tenant", response_model=InviteResponse)
async def invite_customer(
    payload: InviteCustomerRequest,
    current_user: User = Depends(require_role("owner", "warden", "staff")),
):
    """
    Owner or Warden invites a customer or recreates customer credentials.
    Generates a new temporary password and returns it.
    """
    clean_email = payload.email.lower().strip()
    effective_owner_id = get_effective_owner_id(current_user)
    existing = await User.find_one(User.email == clean_email)
    temp_password = generate_temporary_password(10)

    if existing:
        if existing.role in ("customer", "tenant"):
            # Recreate / regenerate credentials for existing customer
            existing.name = payload.name.strip() or existing.name
            existing.phone = payload.phone.strip() or existing.phone
            existing.password_hash = get_password_hash(temp_password)
            existing.must_change_password = True
            existing.owner_id = effective_owner_id
            if payload.emergency_contact:
                existing.emergency_contact = payload.emergency_contact
            existing.deleted_at = None
            await existing.save()
            return InviteResponse(
                id=str(existing.id),
                name=existing.name,
                email=existing.email,
                phone=existing.phone,
                role=existing.role,
                temporary_password=temp_password,
            )
        else:
            raise ConflictException("A user with this email address already exists")

    customer_user = User(
        name=payload.name.strip(),
        email=clean_email,
        phone=payload.phone.strip(),
        password_hash=get_password_hash(temp_password),
        role="customer",
        must_change_password=True,
        owner_id=effective_owner_id,
        emergency_contact=payload.emergency_contact,
    )
    await customer_user.insert()

    return InviteResponse(
        id=str(customer_user.id),
        name=customer_user.name,
        email=customer_user.email,
        phone=customer_user.phone,
        role=customer_user.role,
        temporary_password=temp_password,
    )


@router.post("/create-warden")
async def create_warden(
    payload: CreateWardenRequest,
    current_user: User = Depends(require_role("owner")),
):
    """
    Owner creates a new Warden staff account tied to their property portfolio.
    """
    clean_email = payload.email.lower().strip()
    existing = await User.find_one(User.email == clean_email)
    temp_pwd = payload.password or generate_temporary_password(10)

    if existing:
        if existing.role in ("warden", "staff"):
            # Recreate credentials
            existing.name = payload.name.strip()
            existing.phone = payload.phone.strip()
            existing.password_hash = get_password_hash(temp_pwd)
            existing.owner_id = current_user.id
            existing.must_change_password = False if payload.password else True
            existing.deleted_at = None
            await existing.save()
            warden_user = existing
        else:
            raise ConflictException("An account with this email address already exists")
    else:
        warden_user = User(
            name=payload.name.strip(),
            email=clean_email,
            phone=payload.phone.strip(),
            password_hash=get_password_hash(temp_pwd),
            role="warden",
            must_change_password=False if payload.password else True,
            owner_id=current_user.id,
        )
        await warden_user.insert()

    return {
        "success": True,
        "id": str(warden_user.id),
        "name": warden_user.name,
        "email": warden_user.email,
        "phone": warden_user.phone,
        "role": warden_user.role,
        "password": temp_pwd,
        "message": "Warden account created successfully. Share these login credentials with your warden.",
    }



@router.get("/me", response_model=UserProfile)
async def get_current_user_profile(current_user: User = Depends(get_current_user)):
    """Returns current logged-in user profile."""
    return _user_to_profile(current_user)

from typing import Callable
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from beanie import PydanticObjectId

from app.core.errors import ForbiddenException, UnauthorizedException
from app.core.security import decode_access_token
from app.models.property import Property
from app.models.user import User

security_scheme = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security_scheme),
) -> User:
    if not credentials or not credentials.credentials:
        raise UnauthorizedException("Authentication token is missing")

    token = credentials.credentials
    payload = decode_access_token(token)
    if not payload:
        raise UnauthorizedException("Invalid or expired authentication token")

    token_type = payload.get("type", "access")
    if token_type != "access":
        raise UnauthorizedException("Invalid token type. Access token required.")

    user_id = payload.get("sub")
    if not user_id:
        raise UnauthorizedException("Token payload missing user identifier")

    try:
        obj_id = PydanticObjectId(user_id)
    except Exception:
        raise UnauthorizedException("Invalid user ID format in token")

    user = await User.find_one(User.id == obj_id, User.deleted_at == None)
    if not user:
        raise UnauthorizedException("User no longer exists or has been deactivated")

    # If user is warden/staff, ensure they are linked to an active owner with properties
    if user.role in ("warden", "staff"):
        needs_owner_sync = False
        if not user.owner_id:
            needs_owner_sync = True
        else:
            has_props = await Property.find_one(
                Property.owner_id == user.owner_id, Property.deleted_at == None
            )
            if not has_props:
                needs_owner_sync = True

        if needs_owner_sync:
            active_prop = await Property.find_one(Property.deleted_at == None)
            if active_prop:
                user.owner_id = active_prop.owner_id
                await user.save()
            else:
                primary_owner = await User.find_one(User.role == "owner", User.deleted_at == None)
                if primary_owner:
                    user.owner_id = primary_owner.id
                    await user.save()

    return user


def require_role(*allowed_roles: str) -> Callable:
    normalized_allowed = set()
    for r in allowed_roles:
        normalized_allowed.add(r)
        if r in ("customer", "tenant"):
            normalized_allowed.add("customer")
            normalized_allowed.add("tenant")
        if r in ("warden", "staff"):
            normalized_allowed.add("warden")
            normalized_allowed.add("staff")

    async def role_checker(current_user: User = Depends(get_current_user)) -> User:
        user_role = current_user.role
        if user_role not in normalized_allowed:
            raise ForbiddenException(
                f"Operation not permitted. Required role: {', '.join(allowed_roles)}. Your role: {user_role}"
            )
        return current_user

    return role_checker


def get_effective_owner_id(user: User) -> PydanticObjectId:
    """Returns the primary owner ID for owner, or associated owner ID for warden/staff."""
    if user.role == "owner":
        return user.id
    if user.owner_id:
        return user.owner_id
    return user.id

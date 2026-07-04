from dataclasses import dataclass

from fastapi import Header

from app.errors import AppError
from app.security import verify_token


@dataclass
class CurrentUser:
    user_id: str
    role: str


async def get_current_user(authorization: str | None = Header(default=None)) -> CurrentUser:
    if not authorization or not authorization.startswith("Bearer "):
        raise AppError(401, "Authentication required")

    token = authorization[7:]
    payload = verify_token(token)

    user_id = payload.get("userId")
    role = payload.get("role")
    if not user_id or not role:
        raise AppError(401, "Invalid or expired token")

    return CurrentUser(user_id=str(user_id), role=str(role))


def role_guard(*roles: str):
    """Return a dependency that enforces the caller has one of ``roles``."""

    async def dependency(authorization: str | None = Header(default=None)) -> CurrentUser:
        user = await get_current_user(authorization)
        if user.role not in roles:
            raise AppError(403, "Insufficient permissions")
        return user

    return dependency

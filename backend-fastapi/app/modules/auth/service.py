from datetime import datetime, timezone

from bson import ObjectId

from app.db import users_collection
from app.errors import AppError
from app.schemas import AuthResponse, PublicUser
from app.security import hash_password, sign_token, verify_password


def _to_public_user(doc: dict) -> PublicUser:
    return PublicUser(
        id=str(doc["_id"]),
        firstName=doc["firstName"],
        lastName=doc["lastName"],
        email=doc["email"],
        role=doc["role"],
    )


class AuthService:
    async def register(
        self,
        first_name: str,
        last_name: str,
        email: str,
        password: str,
        role: str,
    ) -> AuthResponse:
        col = users_collection()
        normalized_email = email.lower()

        existing = await col.find_one({"email": normalized_email})
        if existing:
            raise AppError(409, "Email is already registered")

        now = datetime.now(timezone.utc)
        doc = {
            "firstName": first_name,
            "lastName": last_name,
            "email": normalized_email,
            "password": hash_password(password),
            "role": role,
            "createdAt": now,
            "updatedAt": now,
            "__v": 0,
        }
        result = await col.insert_one(doc)
        doc["_id"] = result.inserted_id

        return AuthResponse(token=sign_token(str(doc["_id"]), role), user=_to_public_user(doc))

    async def login(self, email: str, password: str) -> AuthResponse:
        col = users_collection()
        user = await col.find_one({"email": email.lower()})
        if not user:
            raise AppError(401, "Invalid email or password")

        if not verify_password(password, user["password"]):
            raise AppError(401, "Invalid email or password")

        return AuthResponse(
            token=sign_token(str(user["_id"]), user["role"]),
            user=_to_public_user(user),
        )

    async def get_user_by_id(self, user_id: str) -> PublicUser:
        col = users_collection()
        if not ObjectId.is_valid(user_id):
            raise AppError(404, "User not found")
        user = await col.find_one({"_id": ObjectId(user_id)})
        if not user:
            raise AppError(404, "User not found")
        return _to_public_user(user)


auth_service = AuthService()

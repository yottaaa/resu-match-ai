from typing import Literal

from pydantic import BaseModel, EmailStr, Field

UserRole = Literal["candidate", "recruiter"]
JobStatus = Literal["active", "inactive"]
ApplicantStatus = Literal["applied", "reviewing", "matched", "rejected"]


# ---- Auth ----
class RegisterRequest(BaseModel):
    firstName: str
    lastName: str
    email: EmailStr
    password: str = Field(min_length=8)
    role: UserRole


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class PublicUser(BaseModel):
    id: str
    firstName: str
    lastName: str
    email: str
    role: UserRole


class AuthResponse(BaseModel):
    token: str
    user: PublicUser


# ---- Jobs ----
class JobCreateRequest(BaseModel):
    title: str
    department: str
    description: str
    requirements: str
    status: JobStatus = "active"


class JobUpdateRequest(BaseModel):
    title: str | None = None
    department: str | None = None
    description: str | None = None
    requirements: str | None = None
    status: JobStatus | None = None


# ---- Chat ----
class ChatMessageRequest(BaseModel):
    message: str
    sessionId: str


class ChatMessageResponse(BaseModel):
    text: str
    sessionId: str

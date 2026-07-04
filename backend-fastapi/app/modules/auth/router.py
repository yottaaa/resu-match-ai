from fastapi import APIRouter, Depends

from app.dependencies import CurrentUser, get_current_user
from app.modules.auth.service import auth_service
from app.schemas import AuthResponse, LoginRequest, RegisterRequest

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=AuthResponse, status_code=201)
async def register(body: RegisterRequest) -> AuthResponse:
    return await auth_service.register(
        first_name=body.firstName,
        last_name=body.lastName,
        email=body.email,
        password=body.password,
        role=body.role,
    )


@router.post("/login", response_model=AuthResponse)
async def login(body: LoginRequest) -> AuthResponse:
    return await auth_service.login(email=body.email, password=body.password)


@router.get("/me")
async def me(current: CurrentUser = Depends(get_current_user)) -> dict:
    user = await auth_service.get_user_by_id(current.user_id)
    return {"user": user.model_dump()}

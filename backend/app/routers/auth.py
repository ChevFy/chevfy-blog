"""Authentication endpoints (login, logout, session introspection)."""

from fastapi import APIRouter, HTTPException, Response, status

from app.dependencies import ADMIN_COOKIE_NAME, AppSettings, CurrentAdmin, DbSession
from app.schemas import AdminUserResponse, ErrorResponse, LoginRequest, LogoutResponse
from app.services.auth import authenticate_admin, create_access_token

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/login",
    response_model=AdminUserResponse,
    status_code=status.HTTP_200_OK,
    summary="Authenticate admin user",
    responses={
        status.HTTP_401_UNAUTHORIZED: {
            "model": ErrorResponse,
            "description": "Invalid username or password.",
        },
    },
)
async def login(
    payload: LoginRequest,
    response: Response,
    db: DbSession,
    settings: AppSettings,
) -> AdminUserResponse:
    """Verify admin credentials and set the ``admin_token`` HttpOnly JWT session cookie."""
    admin = await authenticate_admin(db, payload.username, payload.password)
    if admin is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )

    token = create_access_token(admin.id, admin.username, settings)
    response.set_cookie(
        key=ADMIN_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="strict",
        path="/",
        max_age=settings.jwt_expiry_seconds,
        secure=settings.cookie_secure,
    )
    return AdminUserResponse.model_validate(admin)


@router.post(
    "/logout",
    response_model=LogoutResponse,
    status_code=status.HTTP_200_OK,
    summary="Log out admin session",
)
async def logout(response: Response, settings: AppSettings) -> LogoutResponse:
    """Clear the ``admin_token`` cookie. Idempotent even when unauthenticated."""
    response.set_cookie(
        key=ADMIN_COOKIE_NAME,
        value="",
        httponly=True,
        samesite="strict",
        path="/",
        max_age=0,
        secure=settings.cookie_secure,
    )
    return LogoutResponse(detail="Logged out")


@router.get(
    "/me",
    response_model=AdminUserResponse,
    status_code=status.HTTP_200_OK,
    summary="Get current authenticated admin",
    responses={
        status.HTTP_401_UNAUTHORIZED: {
            "model": ErrorResponse,
            "description": "Not authenticated or invalid/expired token.",
        },
    },
)
async def get_me(current_admin: CurrentAdmin) -> AdminUserResponse:
    """Return the authenticated admin identity derived from the ``admin_token`` cookie."""
    return AdminUserResponse(id=current_admin.id, username=current_admin.username)

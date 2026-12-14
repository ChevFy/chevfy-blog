"""FastAPI dependencies (settings, database session, authentication guard)."""

from typing import Annotated
from uuid import UUID

import jwt
from fastapi import Depends, HTTPException, Request, Security, status
from fastapi.security import APIKeyCookie
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.database import get_db
from app.models.admin import Admin
from app.schemas.auth import AdminPrincipal
from app.services.auth import decode_access_token
from app.storage import StorageBackend, create_storage_backend

ADMIN_COOKIE_NAME = "admin_token"

admin_cookie_scheme = APIKeyCookie(
    name=ADMIN_COOKIE_NAME,
    scheme_name="AdminSessionCookie",
    description="HttpOnly HS256 JWT session cookie minted by POST /auth/login.",
    auto_error=False,
)


def get_app_settings(request: Request) -> Settings:
    """Return Settings attached to app.state if configured, else cached env Settings."""
    state_settings = getattr(request.app.state, "settings", None)
    if isinstance(state_settings, Settings):
        return state_settings
    return get_settings()


AppSettings = Annotated[Settings, Depends(get_app_settings)]
DbSession = Annotated[AsyncSession, Depends(get_db)]


def get_storage_backend(request: Request, settings: AppSettings) -> StorageBackend:
    """Return the configured StorageBackend attached to app.state or construct one lazily."""
    storage = getattr(request.app.state, "storage", None)
    if storage is None:
        storage = create_storage_backend(settings)
        request.app.state.storage = storage
    return storage


AppStorage = Annotated[StorageBackend, Depends(get_storage_backend)]


async def get_current_admin(
    db: DbSession,
    settings: AppSettings,
    token: Annotated[str | None, Security(admin_cookie_scheme)] = None,
) -> AdminPrincipal:
    """Validate the ``admin_token`` JWT cookie and return the authenticated admin principal."""
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
        )

    try:
        payload = decode_access_token(token, settings)
        admin_id = UUID(str(payload["sub"]))
    except (jwt.PyJWTError, ValueError, KeyError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        ) from exc

    result = await db.execute(select(Admin).where(Admin.id == admin_id))
    admin = result.scalar_one_or_none()
    if admin is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )

    return AdminPrincipal.model_validate(admin)


CurrentAdmin = Annotated[AdminPrincipal, Depends(get_current_admin)]

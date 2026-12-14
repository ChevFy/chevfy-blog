"""Authentication service: bcrypt verification with timing guard, HS256 JWT, and admin seeding."""

import time
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

import bcrypt
import jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings
from app.models.admin import Admin

# Precomputed valid bcrypt hash ($2b$, 12 rounds) executed when a username does not exist
# so login latency does not leak whether the username is registered.
_DUMMY_BCRYPT_HASH: str = bcrypt.hashpw(
    b"chevfy-blog-dummy-timing-guard", bcrypt.gensalt(12)
).decode("utf-8")

JWT_ALGORITHM = "HS256"


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    return bcrypt.hashpw(plain_password.encode("utf-8"), bcrypt.gensalt(12)).decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a bcrypt hash."""
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            password_hash.encode("utf-8"),
        )
    except ValueError:
        return False


async def authenticate_admin(
    session: AsyncSession,
    username: str,
    password: str,
) -> Admin | None:
    """Authenticate an admin user with constant-work dummy bcrypt verification on miss."""
    if "\x00" in username:
        verify_password(password, _DUMMY_BCRYPT_HASH)
        return None
    result = await session.execute(select(Admin).where(Admin.username == username))
    admin = result.scalar_one_or_none()
    if admin is None:
        verify_password(password, _DUMMY_BCRYPT_HASH)
        return None
    if not verify_password(password, admin.password_hash):
        return None
    return admin


def create_access_token(admin_id: UUID, username: str, settings: Settings) -> str:
    """Mint an HS256 JWT containing sub, username, iat, and exp claims."""
    now_ts = int(time.time())
    payload: dict[str, Any] = {
        "sub": str(admin_id),
        "username": username,
        "iat": now_ts,
        "exp": now_ts + settings.jwt_expiry_seconds,
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str, settings: Settings) -> dict[str, Any]:
    """Decode and validate an HS256 JWT requiring sub, exp, and iat claims."""
    return jwt.decode(
        token,
        settings.jwt_secret,
        algorithms=[JWT_ALGORITHM],
        options={"require": ["sub", "exp", "iat"]},
    )


async def seed_admin(session: AsyncSession, settings: Settings) -> Admin:
    """Idempotently upsert the single-admin record keyed by ADMIN_USERNAME."""
    result = await session.execute(select(Admin).where(Admin.username == settings.admin_username))
    admin = result.scalar_one_or_none()

    if admin is None:
        admin = Admin(
            username=settings.admin_username,
            password_hash=settings.admin_password_hash,
        )
        session.add(admin)
        await session.commit()
        await session.refresh(admin)
        return admin

    if admin.password_hash != settings.admin_password_hash:
        admin.password_hash = settings.admin_password_hash
        admin.updated_at = datetime.now(UTC)
        await session.commit()
        await session.refresh(admin)

    return admin

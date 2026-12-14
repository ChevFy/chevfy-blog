"""Shared pytest fixtures for PostgreSQL integration and ASGI HTTP testing."""

import os
from collections.abc import AsyncIterator
from pathlib import Path

import bcrypt
import pytest
import pytest_asyncio
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession
from sqlalchemy.pool import NullPool

import app.models  # noqa: F401 — ensure ORM metadata includes all tables
from app.config import Settings
from app.database import Base, create_engine_from_url, get_db
from app.main import create_app

DEFAULT_TEST_DATABASE_URL = "postgresql+asyncpg://blog:blog@localhost:5433/blog_test"
TEST_ADMIN_USERNAME = "admin"
TEST_ADMIN_PASSWORD = "chevfy2026"
# Low work factor (4 rounds) keeps bcrypt fast in tests while remaining a real $2b$ hash.
TEST_ADMIN_PASSWORD_HASH = bcrypt.hashpw(
    TEST_ADMIN_PASSWORD.encode("utf-8"),
    bcrypt.gensalt(rounds=4),
).decode("utf-8")
TEST_JWT_SECRET = "test-jwt-secret-key-with-at-least-32-characters-1234"


def get_test_database_url() -> str:
    """Resolve the test PostgreSQL URL from TEST_DATABASE_URL."""
    return os.getenv("TEST_DATABASE_URL", DEFAULT_TEST_DATABASE_URL)


@pytest.fixture
def test_settings(tmp_path: Path) -> Settings:
    """Build isolated Settings backed by TEST_DATABASE_URL and a temp upload directory."""
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    return Settings(
        database_url=get_test_database_url(),
        jwt_secret=TEST_JWT_SECRET,
        jwt_expiry_hours=24,
        cookie_secure=True,
        cors_origins="http://localhost:3000",
        admin_username=TEST_ADMIN_USERNAME,
        admin_password_hash=TEST_ADMIN_PASSWORD_HASH,
        public_base_url="https://testserver",
        local_upload_dir=str(upload_dir),
        max_upload_bytes=5_242_880,
        _env_file=None,
    )


@pytest_asyncio.fixture
async def db_engine() -> AsyncIterator[AsyncEngine]:
    """Create a NullPool async engine and ensure the schema exists on TEST_DATABASE_URL."""
    from sqlalchemy.ext.asyncio import create_async_engine

    engine = create_async_engine(get_test_database_url(), poolclass=NullPool)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield engine
    await engine.dispose()


@pytest_asyncio.fixture
async def db_session(db_engine: AsyncEngine) -> AsyncIterator[AsyncSession]:
    """Yield an AsyncSession wrapped in an outer transaction rolled back after each test.

    Uses SAVEPOINT mode so application code can freely call ``commit()`` and ``rollback()``
    (including recovering from IntegrityError) without leaking state between tests.
    """
    async with db_engine.connect() as conn:
        outer_tx = await conn.begin()
        session = AsyncSession(
            bind=conn,
            expire_on_commit=False,
            autoflush=False,
            join_transaction_mode="create_savepoint",
        )
        try:
            yield session
        finally:
            await session.close()
            await outer_tx.rollback()


@pytest_asyncio.fixture
async def seeded_admin(db_session: AsyncSession, test_settings: Settings) -> app.models.Admin:
    """Seed the default admin row inside the current test transaction."""
    from app.services.auth import seed_admin

    return await seed_admin(db_session, test_settings)


@pytest.fixture
def app_instance(test_settings: Settings, db_session: AsyncSession) -> FastAPI:
    """Build a FastAPI app wired to the isolated test Settings and rolled-back DB session."""
    application = create_app(settings=test_settings)

    async def _override_get_db() -> AsyncIterator[AsyncSession]:
        yield db_session

    application.dependency_overrides[get_db] = _override_get_db
    return application


@pytest_asyncio.fixture
async def client(
    app_instance: FastAPI,
    seeded_admin: app.models.Admin,
) -> AsyncIterator[AsyncClient]:
    """Unauthenticated ASGI AsyncClient backed by the seeded test DB."""
    _ = seeded_admin
    transport = ASGITransport(app=app_instance)
    async with AsyncClient(transport=transport, base_url="https://testserver") as ac:
        yield ac


@pytest_asyncio.fixture
async def auth_client(
    app_instance: FastAPI,
    seeded_admin: app.models.Admin,
) -> AsyncIterator[AsyncClient]:
    """Authenticated ASGI AsyncClient holding a valid ``admin_token`` cookie."""
    _ = seeded_admin
    transport = ASGITransport(app=app_instance)
    async with AsyncClient(transport=transport, base_url="https://testserver") as ac:
        resp = await ac.post(
            "/auth/login",
            json={"username": TEST_ADMIN_USERNAME, "password": TEST_ADMIN_PASSWORD},
        )
        assert resp.status_code == 200, f"auth_client login failed: {resp.status_code} {resp.text}"
        yield ac


# Ensure helper import is exercised cleanly in static analysis
_ = create_engine_from_url

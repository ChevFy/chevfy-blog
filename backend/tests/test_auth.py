"""Tests for auth, JWT cookies, config fail-fast, admin seeding, and health (SPEC Sec 4 & 7)."""

import time
import uuid
from collections.abc import AsyncIterator
from pathlib import Path
from unittest.mock import AsyncMock

import bcrypt
import jwt
import pytest
from httpx import ASGITransport, AsyncClient
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings
from app.database import get_db
from app.main import create_app
from app.models import Admin
from app.services.auth import create_access_token, seed_admin
from tests.conftest import (
    TEST_ADMIN_PASSWORD,
    TEST_ADMIN_PASSWORD_HASH,
    TEST_ADMIN_USERNAME,
    TEST_JWT_SECRET,
    get_test_database_url,
)


async def test_health_ok(client: AsyncClient) -> None:
    """GET /health returns 200 with ok status and database ok when Postgres is reachable."""
    resp = await client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok", "database": "ok"}


async def test_health_returns_503_when_db_unreachable(test_settings: Settings) -> None:
    """GET /health returns 503 when the database query fails."""
    application = create_app(settings=test_settings)
    broken_session = AsyncMock(spec=AsyncSession)
    broken_session.execute.side_effect = ConnectionRefusedError("DB down")

    async def _broken_db() -> AsyncIterator[AsyncSession]:
        yield broken_session

    application.dependency_overrides[get_db] = _broken_db
    async with AsyncClient(
        transport=ASGITransport(app=application),
        base_url="https://testserver",
    ) as ac:
        resp = await ac.get("/health")
    assert resp.status_code == 503
    assert "detail" in resp.json()


async def test_seed_admin_is_idempotent_and_updates_changed_hash(
    db_session: AsyncSession,
    test_settings: Settings,
) -> None:
    """Seeding twice does not duplicate admin rows and updates password_hash when env changes."""
    first = await seed_admin(db_session, test_settings)
    second = await seed_admin(db_session, test_settings)
    assert first.id == second.id

    rows = (await db_session.execute(select(Admin))).scalars().all()
    assert len(rows) == 1

    new_hash = bcrypt.hashpw(b"new-password-2026", bcrypt.gensalt(rounds=4)).decode("utf-8")
    updated_settings = test_settings.model_copy(update={"admin_password_hash": new_hash})
    third = await seed_admin(db_session, updated_settings)
    assert third.id == first.id
    assert third.password_hash == new_hash


def test_config_fail_fast_validation(tmp_path: Path) -> None:
    """Settings fails fast on short JWT_SECRET, non-bcrypt hash, or partial R2 config."""
    base_kwargs = {
        "database_url": get_test_database_url(),
        "jwt_secret": TEST_JWT_SECRET,
        "admin_username": TEST_ADMIN_USERNAME,
        "admin_password_hash": TEST_ADMIN_PASSWORD_HASH,
        "local_upload_dir": str(tmp_path),
        "_env_file": None,
    }

    with pytest.raises(ValidationError, match="JWT_SECRET"):
        Settings(**{**base_kwargs, "jwt_secret": "too-short"})

    with pytest.raises(ValidationError, match="ADMIN_PASSWORD_HASH"):
        Settings(**{**base_kwargs, "admin_password_hash": "plaintext-not-bcrypt"})

    # Regression guard: Docker Compose `$`-interpolation strips the salt segment after `$12$`,
    # leaving a truncated hash that still starts with `$2b$` but is not a valid 60-char hash.
    with pytest.raises(ValidationError, match="ADMIN_PASSWORD_HASH"):
        Settings(**{**base_kwargs, "admin_password_hash": "$2b$12/y3T.wD8D6xPbNfAZG"})

    # Quoted hashes (which `format: raw` preserves verbatim) must also fail fast.
    with pytest.raises(ValidationError, match="ADMIN_PASSWORD_HASH"):
        Settings(**{**base_kwargs, "admin_password_hash": f"'{TEST_ADMIN_PASSWORD_HASH}'"})

    with pytest.raises(ValidationError, match="Partial Cloudflare R2"):
        Settings(**{**base_kwargs, "cf_r2_account_id": "acc123"})

    with pytest.raises(ValidationError, match="wildcard"):
        Settings(**{**base_kwargs, "cors_origins": "*"})


def test_dotenv_loading_preserves_raw_bcrypt_hash_and_compose_uses_raw_format(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """pydantic-settings reads unquoted bcrypt hashes intact and compose disables interpolation."""
    for key in (
        "DATABASE_URL",
        "JWT_SECRET",
        "ADMIN_USERNAME",
        "ADMIN_PASSWORD_HASH",
        "LOCAL_UPLOAD_DIR",
    ):
        monkeypatch.delenv(key, raising=False)

    env_file = tmp_path / ".env"
    env_file.write_text(
        "\n".join(
            [
                f"DATABASE_URL={get_test_database_url()}",
                f"JWT_SECRET={TEST_JWT_SECRET}",
                f"ADMIN_USERNAME={TEST_ADMIN_USERNAME}",
                f"ADMIN_PASSWORD_HASH={TEST_ADMIN_PASSWORD_HASH}",
                f"LOCAL_UPLOAD_DIR={tmp_path}",
            ]
        )
        + "\n",
        encoding="utf-8",
    )
    loaded = Settings(_env_file=str(env_file))
    assert loaded.admin_password_hash == TEST_ADMIN_PASSWORD_HASH
    assert len(loaded.admin_password_hash) == 60

    compose_path = Path(__file__).resolve().parent.parent / "docker-compose.yml"
    compose_text = compose_path.read_text(encoding="utf-8")
    assert "format: raw" in compose_text


async def test_login_success_sets_secure_httponly_cookie(
    client: AsyncClient,
    seeded_admin: Admin,
) -> None:
    """POST /auth/login returns 200 with admin identity and sets admin_token security flags."""
    resp = await client.post(
        "/auth/login",
        json={"username": TEST_ADMIN_USERNAME, "password": TEST_ADMIN_PASSWORD},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body == {"id": str(seeded_admin.id), "username": TEST_ADMIN_USERNAME}
    assert "password_hash" not in body

    set_cookie = resp.headers.get("set-cookie", "")
    assert "admin_token=" in set_cookie
    assert "HttpOnly" in set_cookie
    assert "SameSite=strict" in set_cookie or "SameSite=Strict" in set_cookie
    assert "Path=/" in set_cookie
    assert "Max-Age=86400" in set_cookie
    assert "Secure" in set_cookie


async def test_login_cookie_omits_secure_when_cookie_secure_false(
    db_session: AsyncSession,
    test_settings: Settings,
) -> None:
    """When COOKIE_SECURE=false (local HTTP dev), Set-Cookie omits the Secure flag."""
    dev_settings = test_settings.model_copy(update={"cookie_secure": False})
    await seed_admin(db_session, dev_settings)
    application = create_app(settings=dev_settings)

    async def _override_db() -> AsyncIterator[AsyncSession]:
        yield db_session

    application.dependency_overrides[get_db] = _override_db
    async with AsyncClient(
        transport=ASGITransport(app=application),
        base_url="http://testserver",
    ) as ac:
        resp = await ac.post(
            "/auth/login",
            json={"username": TEST_ADMIN_USERNAME, "password": TEST_ADMIN_PASSWORD},
        )
    assert resp.status_code == 200
    set_cookie = resp.headers.get("set-cookie", "")
    assert "admin_token=" in set_cookie
    assert "HttpOnly" in set_cookie
    assert "; Secure" not in set_cookie


@pytest.mark.parametrize(
    ("username", "password"),
    [
        ("wrong-user", TEST_ADMIN_PASSWORD),
        (TEST_ADMIN_USERNAME, "wrong-password"),
        ("wrong-user", "wrong-password"),
    ],
)
async def test_login_bad_credentials_returns_401_without_cookie(
    client: AsyncClient,
    username: str,
    password: str,
) -> None:
    """POST /auth/login rejects invalid username/password with 401 and sets no cookie."""
    resp = await client.post("/auth/login", json={"username": username, "password": password})
    assert resp.status_code == 401
    assert resp.json() == {"detail": "Invalid username or password"}
    assert "admin_token" not in resp.headers.get("set-cookie", "")


async def test_me_authenticated_returns_admin_identity(
    auth_client: AsyncClient,
    seeded_admin: Admin,
) -> None:
    """GET /auth/me returns 200 with id and username when a valid admin_token cookie is sent."""
    resp = await auth_client.get("/auth/me")
    assert resp.status_code == 200
    assert resp.json() == {"id": str(seeded_admin.id), "username": TEST_ADMIN_USERNAME}


async def test_me_rejects_missing_tampered_expired_and_unknown_sub_tokens(
    client: AsyncClient,
    seeded_admin: Admin,
    test_settings: Settings,
) -> None:
    """GET /auth/me returns 401 for missing, tampered, expired, or unknown-admin JWTs."""
    # Missing cookie
    resp_missing = await client.get("/auth/me")
    assert resp_missing.status_code == 401
    assert resp_missing.json() == {"detail": "Not authenticated"}

    # Tampered signature
    valid_token = create_access_token(seeded_admin.id, seeded_admin.username, test_settings)
    tampered = valid_token[:-4] + "XXXX"
    resp_tampered = await client.get("/auth/me", headers={"Cookie": f"admin_token={tampered}"})
    assert resp_tampered.status_code == 401
    assert resp_tampered.json() == {"detail": "Invalid or expired token"}

    # Expired token
    expired_token = jwt.encode(
        {
            "sub": str(seeded_admin.id),
            "username": seeded_admin.username,
            "iat": int(time.time()) - 7200,
            "exp": int(time.time()) - 3600,
        },
        test_settings.jwt_secret,
        algorithm="HS256",
    )
    resp_expired = await client.get("/auth/me", headers={"Cookie": f"admin_token={expired_token}"})
    assert resp_expired.status_code == 401
    assert resp_expired.json() == {"detail": "Invalid or expired token"}

    # Token for deleted/non-existent admin UUID
    ghost_token = create_access_token(uuid.uuid4(), "ghost", test_settings)
    resp_ghost = await client.get("/auth/me", headers={"Cookie": f"admin_token={ghost_token}"})
    assert resp_ghost.status_code == 401
    assert resp_ghost.json() == {"detail": "Invalid or expired token"}


async def test_logout_clears_cookie_and_subsequent_me_fails(auth_client: AsyncClient) -> None:
    """POST /auth/logout clears admin_token with Max-Age=0 and invalidates subsequent /auth/me."""
    resp = await auth_client.post("/auth/logout")
    assert resp.status_code == 200
    assert resp.json() == {"detail": "Logged out"}

    set_cookie = resp.headers.get("set-cookie", "")
    assert "admin_token=" in set_cookie
    assert "Max-Age=0" in set_cookie
    assert "HttpOnly" in set_cookie
    assert "Path=/" in set_cookie

    me_resp = await auth_client.get("/auth/me")
    assert me_resp.status_code == 401


async def test_logout_is_idempotent_when_unauthenticated(client: AsyncClient) -> None:
    """POST /auth/logout returns 200 even without a session cookie."""
    resp = await client.post("/auth/logout")
    assert resp.status_code == 200
    assert resp.json() == {"detail": "Logged out"}


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/admin/posts"),
        ("GET", f"/admin/posts/{uuid.uuid4()}"),
        ("POST", "/admin/posts"),
        ("PUT", f"/admin/posts/{uuid.uuid4()}"),
        ("DELETE", f"/admin/posts/{uuid.uuid4()}"),
        ("POST", f"/admin/posts/{uuid.uuid4()}/publish"),
        ("POST", f"/admin/posts/{uuid.uuid4()}/unpublish"),
        ("POST", "/admin/upload"),
    ],
)
async def test_all_admin_routes_require_authentication(
    client: AsyncClient,
    method: str,
    path: str,
) -> None:
    """Every /admin/* endpoint returns 401 without a valid admin_token cookie."""
    resp = await client.request(method, path)
    assert resp.status_code == 401

"""OWASP-minded security, hardening, authz, isolation, injection, and error-hygiene tests."""

import re
import time
import uuid
from collections.abc import AsyncIterator
from pathlib import Path
from unittest.mock import AsyncMock
from urllib.parse import quote

import jwt
import pytest
from fastapi.middleware.cors import CORSMiddleware
from httpx import ASGITransport, AsyncClient
from pydantic import ValidationError
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings
from app.database import get_db
from app.main import create_app
from app.models import Admin, Post
from app.services.auth import create_access_token, seed_admin
from app.services.markdown import render_markdown
from tests.conftest import (
    TEST_ADMIN_PASSWORD,
    TEST_ADMIN_PASSWORD_HASH,
    TEST_ADMIN_USERNAME,
    TEST_JWT_SECRET,
    get_test_database_url,
)

VALID_PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
VALID_JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 32
KEY_PATTERN = re.compile(r"^images/\d{4}/\d{2}/[0-9a-f]{32}\.(jpg|png|gif|webp)$")

_PROTECTED_ROUTES: list[tuple[str, str]] = [
    ("GET", "/auth/me"),
    ("GET", "/admin/posts"),
    ("GET", f"/admin/posts/{uuid.uuid4()}"),
    ("POST", "/admin/posts"),
    ("PUT", f"/admin/posts/{uuid.uuid4()}"),
    ("DELETE", f"/admin/posts/{uuid.uuid4()}"),
    ("POST", f"/admin/posts/{uuid.uuid4()}/publish"),
    ("POST", f"/admin/posts/{uuid.uuid4()}/unpublish"),
    ("POST", "/admin/upload"),
]

_FORBIDDEN_ERROR_FRAGMENTS: tuple[str, ...] = (
    "traceback",
    'file "/',
    '.py", line',
    "select ",
    "insert into",
    "update posts",
    "delete from",
    "sqlalchemy",
    "asyncpg",
    "password_hash",
    "$2a$",
    "$2b$",
    "$2y$",
    TEST_ADMIN_PASSWORD_HASH.lower(),
    TEST_JWT_SECRET.lower(),
    "jwt_secret",
)


def _assert_error_hygiene(body_text: str) -> None:
    """Assert an error response never leaks stack traces, SQL, hashes, or secrets."""
    lowered = body_text.lower()
    for fragment in _FORBIDDEN_ERROR_FRAGMENTS:
        assert fragment not in lowered, f"Leaked forbidden fragment {fragment!r} in: {body_text!r}"


def _build_auth_token_for_mode(
    mode: str,
    admin: Admin,
    settings: Settings,
) -> tuple[dict[str, str], str]:
    """Return (request headers, expected 401 detail) for each AuthZ failure scenario."""
    if mode == "no_cookie":
        return {}, "Not authenticated"
    if mode == "malformed":
        return {"Cookie": "admin_token=not-a-valid.jwt.value"}, "Invalid or expired token"
    if mode == "nonexistent_sub":
        token = create_access_token(uuid.uuid4(), "ghost-admin", settings)
        return {"Cookie": f"admin_token={token}"}, "Invalid or expired token"
    if mode == "expired":
        now = int(time.time())
        token = jwt.encode(
            {
                "sub": str(admin.id),
                "username": admin.username,
                "iat": now - 7200,
                "exp": now - 60,
            },
            settings.jwt_secret,
            algorithm="HS256",
        )
        return {"Cookie": f"admin_token={token}"}, "Invalid or expired token"
    if mode == "wrong_secret":
        now = int(time.time())
        token = jwt.encode(
            {
                "sub": str(admin.id),
                "username": admin.username,
                "iat": now,
                "exp": now + 3600,
            },
            "completely-different-secret-key-at-least-32-chars",
            algorithm="HS256",
        )
        return {"Cookie": f"admin_token={token}"}, "Invalid or expired token"
    raise AssertionError(f"Unknown auth failure mode: {mode}")


# ---------------------------------------------------------------------------
# 1. AuthZ matrix across EVERY /admin/* route and GET /auth/me
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(("method", "path"), _PROTECTED_ROUTES)
@pytest.mark.parametrize(
    "mode",
    ["no_cookie", "malformed", "nonexistent_sub", "expired", "wrong_secret"],
)
async def test_every_protected_route_returns_401_across_all_invalid_auth_modes(
    client: AsyncClient,
    seeded_admin: Admin,
    test_settings: Settings,
    method: str,
    path: str,
    mode: str,
) -> None:
    """Every /admin/* route and GET /auth/me rejects all 5 invalid auth modes without leaking."""
    headers, expected_detail = _build_auth_token_for_mode(mode, seeded_admin, test_settings)

    # Supply valid-shaped bodies/files on write routes so auth runs before payload rejection.
    kwargs: dict[str, object] = {"headers": headers}
    if method in ("POST", "PUT") and "/posts" in path and not path.endswith(
        ("/publish", "/unpublish")
    ):
        kwargs["json"] = {"title": "Unauthorized Write", "status": "draft"}
    elif path == "/admin/upload":
        kwargs["files"] = {"file": ("pic.png", VALID_PNG, "image/png")}

    resp = await client.request(method, path, **kwargs)  # type: ignore[arg-type]
    assert resp.status_code == 401
    assert resp.json() == {"detail": expected_detail}
    _assert_error_hygiene(resp.text)


async def test_deleted_admin_token_is_immediately_rejected_across_protected_routes(
    auth_client: AsyncClient,
    db_session: AsyncSession,
    seeded_admin: Admin,
) -> None:
    """Deleting the admin row invalidates an existing validly-signed JWT without leaking."""
    assert (await auth_client.get("/auth/me")).status_code == 200

    await db_session.execute(delete(Admin).where(Admin.id == seeded_admin.id))
    await db_session.commit()

    for method, path in _PROTECTED_ROUTES:
        resp = await auth_client.request(method, path)
        assert resp.status_code == 401
        assert resp.json() == {"detail": "Invalid or expired token"}


async def test_jwt_alg_none_missing_claims_and_non_uuid_sub_return_401(
    client: AsyncClient,
    seeded_admin: Admin,
    test_settings: Settings,
) -> None:
    """JWTs using alg=none, missing required claims, or non-UUID sub are rejected with 401."""
    now = int(time.time())
    alg_none = jwt.encode(
        {"sub": str(seeded_admin.id), "iat": now, "exp": now + 3600},
        key=None,
        algorithm="none",
    )
    missing_exp = jwt.encode(
        {"sub": str(seeded_admin.id), "iat": now},
        test_settings.jwt_secret,
        algorithm="HS256",
    )
    missing_iat = jwt.encode(
        {"sub": str(seeded_admin.id), "exp": now + 3600},
        test_settings.jwt_secret,
        algorithm="HS256",
    )
    non_uuid_sub = jwt.encode(
        {"sub": "not-a-uuid", "iat": now, "exp": now + 3600},
        test_settings.jwt_secret,
        algorithm="HS256",
    )

    for bad_token in (alg_none, missing_exp, missing_iat, non_uuid_sub):
        resp = await client.get("/auth/me", headers={"Cookie": f"admin_token={bad_token}"})
        assert resp.status_code == 401
        assert resp.json() == {"detail": "Invalid or expired token"}


# ---------------------------------------------------------------------------
# 2. Draft isolation (shared tag + draft-only tag + unpublish transition)
# ---------------------------------------------------------------------------


async def test_draft_isolation_with_shared_tag_reflects_only_published_count(
    auth_client: AsyncClient,
    client: AsyncClient,
) -> None:
    """A draft + published post sharing a tag exposes only the published post and count=1."""
    pub = await auth_client.post(
        "/admin/posts",
        json={
            "title": "Public Shared Tag Post",
            "slug": "public-shared-tag-post",
            "content_markdown": "Visible content",
            "tags": ["SharedTag"],
            "status": "published",
        },
    )
    draft = await auth_client.post(
        "/admin/posts",
        json={
            "title": "Hidden Draft Post",
            "slug": "hidden-draft-post",
            "content_markdown": "Top secret draft body",
            "tags": ["SharedTag", "SecretDraftOnlyTag"],
            "status": "draft",
        },
    )
    assert pub.status_code == 201 and draft.status_code == 201
    pub_id = pub.json()["id"]

    # GET /posts excludes draft
    posts_resp = await client.get("/posts")
    assert posts_resp.status_code == 200
    assert posts_resp.json()["total"] == 1
    assert [p["slug"] for p in posts_resp.json()["items"]] == ["public-shared-tag-post"]

    # GET /posts/{draft_slug} returns 404 (indistinguishable from non-existent slug)
    draft_resp = await client.get("/posts/hidden-draft-post")
    unknown_resp = await client.get("/posts/never-existed-slug")
    assert draft_resp.status_code == 404
    assert draft_resp.json() == unknown_resp.json() == {"detail": "Post not found"}

    # GET /tags reflects ONLY published post count (1, not 2) and excludes draft-only tag
    tags_resp = await client.get("/tags")
    assert tags_resp.status_code == 200
    assert [(t["name"], t["slug"], t["post_count"]) for t in tags_resp.json()["items"]] == [
        ("SharedTag", "sharedtag", 1),
    ]

    # GET /tags/{shared_slug}/posts excludes draft
    shared_tag_posts = await client.get("/tags/sharedtag/posts")
    assert shared_tag_posts.status_code == 200
    assert shared_tag_posts.json()["total"] == 1
    assert [p["slug"] for p in shared_tag_posts.json()["items"]] == ["public-shared-tag-post"]

    # Draft-only tag must never return any draft posts
    draft_only_posts = await client.get("/tags/secretdraftonlytag/posts")
    assert draft_only_posts.status_code == 200
    assert draft_only_posts.json()["total"] == 0
    assert draft_only_posts.json()["items"] == []

    # Unpublishing the published post immediately isolates it everywhere
    unpub = await auth_client.post(f"/admin/posts/{pub_id}/unpublish")
    assert unpub.status_code == 200
    assert (await client.get("/posts")).json()["total"] == 0
    assert (await client.get("/posts/public-shared-tag-post")).status_code == 404
    assert (await client.get("/tags")).json()["items"] == []
    assert (await client.get("/tags/sharedtag/posts")).json()["total"] == 0


# ---------------------------------------------------------------------------
# 3. Injection safety & server-derived content_html
# ---------------------------------------------------------------------------


async def test_sql_metacharacters_in_slug_tag_and_body_round_trip_without_db_corruption(
    auth_client: AsyncClient,
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    """SQL metacharacters in slugs, tags, and markdown/HTML are parameterized and safe."""
    sqli_tag = "O'Reilly; DROP TABLE posts;--"
    sqli_markdown = (
        "## Query: `' OR '1'='1; DROP TABLE admin;--`\n\n"
        '<div data-sql="1; DELETE FROM posts;">Safe round-trip $1 %s</div>'
    )

    create_resp = await auth_client.post(
        "/admin/posts",
        json={
            "title": "SQLi Test ' OR 1=1 --",
            "slug": "sqli-test-'; DROP TABLE posts;--",
            "excerpt": "Excerpt with 'quotes' and ; semicolons --",
            "content_markdown": sqli_markdown,
            "tags": [sqli_tag],
            "status": "published",
        },
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    slug = created["slug"]
    assert created["content_markdown"] == sqli_markdown
    assert created["content_html"] == render_markdown(sqli_markdown)
    assert created["tags"][0]["name"] == sqli_tag

    # Round-trip via public endpoints
    pub_resp = await client.get(f"/posts/{quote(slug)}")
    assert pub_resp.status_code == 200
    assert pub_resp.json()["content_html"] == render_markdown(sqli_markdown)

    tag_slug = created["tags"][0]["slug"]
    tag_resp = await client.get(f"/tags/{quote(tag_slug)}/posts")
    assert tag_resp.status_code == 200
    assert tag_resp.json()["tag"]["name"] == sqli_tag
    assert tag_resp.json()["total"] == 1

    # Direct SQLi payloads on path parameters and login username stay parameterized
    for payload in (
        "' OR '1'='1",
        "'; DROP TABLE posts;--",
        '" UNION SELECT password_hash FROM admin--',
    ):
        assert (await client.get(f"/posts/{quote(payload, safe='')}")).status_code == 404
        assert (await client.get(f"/tags/{quote(payload, safe='')}/posts")).status_code == 404
        login_resp = await client.post(
            "/auth/login",
            json={"username": payload, "password": "wrong"},
        )
        assert login_resp.status_code == 401
        assert login_resp.json() == {"detail": "Invalid username or password"}

    # Confirm DB tables remain completely intact
    post_count = (await db_session.execute(select(func.count(Post.id)))).scalar_one()
    admin_count = (await db_session.execute(select(func.count(Admin.id)))).scalar_one()
    assert post_count == 1
    assert admin_count == 1


async def test_content_html_is_always_server_derived_on_create_and_update(
    auth_client: AsyncClient,
) -> None:
    """Client-supplied content_html is rejected on POST and PUT; DB always holds derived HTML."""
    # POST with client-supplied content_html rejected
    bad_post = await auth_client.post(
        "/admin/posts",
        json={
            "title": "Injected Create",
            "content_markdown": "**safe**",
            "content_html": "<h1>forged</h1>",
        },
    )
    assert bad_post.status_code == 422

    # Valid create derives content_html strictly from content_markdown
    created = await auth_client.post(
        "/admin/posts",
        json={
            "title": "Server Derived",
            "content_markdown": "## Title\n\n**bold**",
            "status": "published",
        },
    )
    assert created.status_code == 201
    post_id = created.json()["id"]
    expected_html = render_markdown("## Title\n\n**bold**")
    assert created.json()["content_html"] == expected_html

    # PUT with client-supplied content_html rejected and does not overwrite stored HTML
    bad_put = await auth_client.put(
        f"/admin/posts/{post_id}",
        json={
            "title": "Server Derived",
            "slug": created.json()["slug"],
            "content_markdown": "updated",
            "content_html": "<h1>forged-update</h1>",
            "status": "published",
        },
    )
    assert bad_put.status_code == 422

    fetched = await auth_client.get(f"/admin/posts/{post_id}")
    assert fetched.status_code == 200
    assert fetched.json()["content_html"] == expected_html


@pytest.mark.parametrize(
    "bad_url",
    [
        "javascript:alert(1)",
        "JAVASCRIPT:alert(1)",
        "data:text/html,<script>alert(1)</script>",
        "file:///etc/passwd",
        "ftp://example.com/image.png",
    ],
)
async def test_cover_and_og_image_reject_non_http_schemes(
    auth_client: AsyncClient,
    bad_url: str,
) -> None:
    """cover_image and og_image reject javascript:, data:, file:, and ftp: URLs with 422."""
    r1 = await auth_client.post(
        "/admin/posts",
        json={"title": "Bad Cover", "cover_image": bad_url},
    )
    assert r1.status_code == 422
    r2 = await auth_client.post(
        "/admin/posts",
        json={"title": "Bad OG", "og_image": bad_url},
    )
    assert r2.status_code == 422


async def test_nul_bytes_do_not_cause_500_on_login_public_reads_or_admin_writes(
    app_instance: object,
    auth_client: AsyncClient,
) -> None:
    """NUL bytes in inputs are handled cleanly (401/404/422) rather than crashing Postgres (500)."""
    async with AsyncClient(
        transport=ASGITransport(app=app_instance, raise_app_exceptions=False),  # type: ignore[arg-type]
        base_url="https://testserver",
    ) as safe_client:
        login_resp = await safe_client.post(
            "/auth/login",
            json={"username": "admin\x00", "password": TEST_ADMIN_PASSWORD},
        )
        assert login_resp.status_code == 401
        assert login_resp.json() == {"detail": "Invalid username or password"}

        post_resp = await safe_client.get("/posts/hello%00world")
        assert post_resp.status_code == 404
        assert post_resp.json() == {"detail": "Post not found"}

        tag_resp = await safe_client.get("/tags/hello%00world/posts")
        assert tag_resp.status_code == 404
        assert tag_resp.json() == {"detail": "Tag not found"}

    for bad_payload in [
        {"title": "Bad\x00Title", "status": "draft"},
        {"title": "Valid Title", "excerpt": "Bad\x00Excerpt", "status": "draft"},
        {"title": "Valid Title", "content_markdown": "Hello\x00World", "status": "draft"},
        {"title": "Valid Title", "meta_description": "Meta\x00Desc", "status": "draft"},
        {"title": "Valid Title", "tags": ["tag\x00name"], "status": "draft"},
    ]:
        write_resp = await auth_client.post("/admin/posts", json=bad_payload)
        assert write_resp.status_code == 422


# ---------------------------------------------------------------------------
# 4. Upload safety (SVG, HTML-as-image spoof, exact size boundary, path traversal)
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("filename", "content_type", "payload"),
    [
        ("vector.svg", "image/svg+xml", b'<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'),
        ("disguised.png", "image/png", b'<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
        ("evil.png", "image/png", b"<!DOCTYPE html><html><script>alert(1)</script></html>"),
        ("evil.jpg", "image/jpeg", b"<html><body>spoofed jpeg</body></html>"),
        ("evil.webp", "image/webp", b"<html><body>spoofed webp</body></html>"),
        ("evil.gif", "image/gif", b"<html><body>spoofed gif</body></html>"),
    ],
)
async def test_upload_rejects_svg_and_html_magic_byte_spoofs_with_415(
    auth_client: AsyncClient,
    filename: str,
    content_type: str,
    payload: bytes,
) -> None:
    """SVG and HTML payloads claiming image extensions/MIME types are rejected with 415."""
    resp = await auth_client.post(
        "/admin/upload",
        files={"file": (filename, payload, content_type)},
    )
    assert resp.status_code == 415
    assert resp.json() == {"detail": "Unsupported image type. Allowed: jpeg, png, webp, gif"}
    _assert_error_hygiene(resp.text)


async def test_upload_exact_max_bytes_boundary_and_empty_file(
    db_session: AsyncSession,
    test_settings: Settings,
) -> None:
    """Exactly MAX_UPLOAD_BYTES succeeds (201), MAX_UPLOAD_BYTES+1 fails (413), 0 bytes (422)."""
    small_limit = 128
    bounded_settings = test_settings.model_copy(update={"max_upload_bytes": small_limit})
    await seed_admin(db_session, bounded_settings)
    application = create_app(settings=bounded_settings)

    async def _override_db() -> AsyncIterator[AsyncSession]:
        yield db_session

    application.dependency_overrides[get_db] = _override_db
    async with AsyncClient(
        transport=ASGITransport(app=application),
        base_url="https://testserver",
    ) as ac:
        login = await ac.post(
            "/auth/login",
            json={"username": TEST_ADMIN_USERNAME, "password": TEST_ADMIN_PASSWORD},
        )
        assert login.status_code == 200

        exact_payload = VALID_PNG[:8] + (b"\x00" * (small_limit - 8))
        assert len(exact_payload) == small_limit
        ok_resp = await ac.post(
            "/admin/upload",
            files={"file": ("exact.png", exact_payload, "image/png")},
        )
        assert ok_resp.status_code == 201
        assert ok_resp.json()["size"] == small_limit

        over_resp = await ac.post(
            "/admin/upload",
            files={"file": ("over.png", exact_payload + b"\x00", "image/png")},
        )
        assert over_resp.status_code == 413
        _assert_error_hygiene(over_resp.text)

        empty_resp = await ac.post(
            "/admin/upload",
            files={"file": ("empty.png", b"", "image/png")},
        )
        assert empty_resp.status_code == 422
        assert empty_resp.json() == {"detail": "Uploaded file is empty"}


@pytest.mark.parametrize(
    "malicious_name",
    [
        "../../etc/passwd",
        "../../etc/passwd.png",
        "/etc/passwd",
        "..\\..\\windows\\win.ini",
        "subdir/../../escape.jpg",
    ],
)
async def test_upload_path_traversal_filenames_never_escape_upload_dir(
    auth_client: AsyncClient,
    test_settings: Settings,
    malicious_name: str,
) -> None:
    """Client filenames with path traversal are discarded and file is written inside upload_dir."""
    upload_root = Path(test_settings.local_upload_dir).resolve()
    parent_before = set(upload_root.parent.iterdir())

    resp = await auth_client.post(
        "/admin/upload",
        files={"file": (malicious_name, VALID_JPEG, "image/jpeg")},
    )
    assert resp.status_code == 201
    key = resp.json()["filename"]
    assert KEY_PATTERN.match(key)
    assert ".." not in key
    assert "passwd" not in key
    assert "win.ini" not in key

    stored_path = (upload_root / key).resolve()
    assert stored_path.is_file()
    assert stored_path.is_relative_to(upload_root)
    assert stored_path.read_bytes() == VALID_JPEG

    # Nothing escaped into parent directory
    assert set(upload_root.parent.iterdir()) == parent_before


async def test_static_uploads_route_blocks_path_traversal(client: AsyncClient) -> None:
    """GET /uploads with traversal segments returns 404."""
    for traversal_path in (
        "/uploads/../../etc/passwd",
        "/uploads/%2e%2e/%2e%2e/etc/passwd",
        "/uploads/..%2f..%2fetc/passwd",
    ):
        resp = await client.get(traversal_path)
        assert resp.status_code == 404
        _assert_error_hygiene(resp.text)


# ---------------------------------------------------------------------------
# 5. Cookies, security headers, and CORS enforcement
# ---------------------------------------------------------------------------


async def test_logout_cookie_attributes_match_cookie_secure_setting(
    db_session: AsyncSession,
    test_settings: Settings,
) -> None:
    """POST /auth/logout clears admin_token with HttpOnly, SameSite=Strict, Path=/, Max-Age=0."""
    for cookie_secure in (True, False):
        cfg = test_settings.model_copy(update={"cookie_secure": cookie_secure})
        await seed_admin(db_session, cfg)
        application = create_app(settings=cfg)

        async def _override_db() -> AsyncIterator[AsyncSession]:
            yield db_session

        application.dependency_overrides[get_db] = _override_db
        scheme = "https" if cookie_secure else "http"
        async with AsyncClient(
            transport=ASGITransport(app=application),
            base_url=f"{scheme}://testserver",
        ) as ac:
            login_resp = await ac.post(
                "/auth/login",
                json={"username": TEST_ADMIN_USERNAME, "password": TEST_ADMIN_PASSWORD},
            )
            assert login_resp.status_code == 200
            login_cookie = login_resp.headers.get("set-cookie", "")
            assert "HttpOnly" in login_cookie
            assert "samesite=strict" in login_cookie.lower()
            assert "Path=/" in login_cookie
            assert ("; Secure" in login_cookie) is cookie_secure

            logout_resp = await ac.post("/auth/logout")
            assert logout_resp.status_code == 200
            logout_cookie = logout_resp.headers.get("set-cookie", "")
            assert 'admin_token=""' in logout_cookie or "admin_token=;" in logout_cookie
            assert "Max-Age=0" in logout_cookie
            assert "HttpOnly" in logout_cookie
            assert "samesite=strict" in logout_cookie.lower()
            assert "Path=/" in logout_cookie
            assert ("; Secure" in logout_cookie) is cookie_secure


@pytest.mark.parametrize(
    "bad_origins",
    [
        "*",
        "http://localhost:3000, *",
        "https://*.example.com",
        "http://*",
        "   ",
    ],
)
def test_cors_origins_rejects_any_wildcard_or_empty(tmp_path: Path, bad_origins: str) -> None:
    """CORS_ORIGINS rejects '*', partial wildcards, and empty strings at startup."""
    with pytest.raises(ValidationError):
        Settings(
            database_url=get_test_database_url(),
            jwt_secret=TEST_JWT_SECRET,
            admin_username=TEST_ADMIN_USERNAME,
            admin_password_hash=TEST_ADMIN_PASSWORD_HASH,
            local_upload_dir=str(tmp_path),
            cors_origins=bad_origins,
            _env_file=None,
        )


async def test_cors_middleware_is_explicit_non_wildcard_with_credentials_true(
    app_instance: object,
    client: AsyncClient,
) -> None:
    """CORS enforces explicit allowlist, never '*', keeps allow_credentials=True, blocks others."""
    # Verify middleware configuration directly on the FastAPI app
    cors_middlewares = [
        mw for mw in app_instance.user_middleware if mw.cls is CORSMiddleware  # type: ignore[attr-defined]
    ]
    assert len(cors_middlewares) == 1
    cors_kwargs = cors_middlewares[0].kwargs
    assert cors_kwargs["allow_credentials"] is True
    assert cors_kwargs["allow_origins"] == ["http://localhost:3000"]
    assert "*" not in cors_kwargs["allow_origins"]

    # Allowed origin preflight + GET
    preflight_ok = await client.options(
        "/admin/posts",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert preflight_ok.status_code == 200
    assert preflight_ok.headers.get("access-control-allow-origin") == "http://localhost:3000"
    assert preflight_ok.headers.get("access-control-allow-origin") != "*"
    assert preflight_ok.headers.get("access-control-allow-credentials") == "true"

    get_ok = await client.get("/posts", headers={"Origin": "http://localhost:3000"})
    assert get_ok.status_code == 200
    assert get_ok.headers.get("access-control-allow-origin") == "http://localhost:3000"
    assert get_ok.headers.get("access-control-allow-credentials") == "true"

    # Disallowed origin gets no Access-Control-Allow-Origin header
    preflight_bad = await client.options(
        "/admin/posts",
        headers={
            "Origin": "https://evil.example.com",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert "access-control-allow-origin" not in preflight_bad.headers

    get_bad = await client.get("/posts", headers={"Origin": "https://evil.example.com"})
    assert "access-control-allow-origin" not in get_bad.headers


async def test_security_headers_on_public_auth_admin_and_uploads(
    auth_client: AsyncClient,
    client: AsyncClient,
) -> None:
    """Responses carry OWASP security headers; auth/admin disable caching; uploads restrict CSP."""
    pub_resp = await client.get("/posts")
    assert pub_resp.status_code == 200
    assert pub_resp.headers.get("x-content-type-options") == "nosniff"
    assert pub_resp.headers.get("x-frame-options") == "DENY"
    assert pub_resp.headers.get("referrer-policy") == "strict-origin-when-cross-origin"

    me_resp = await auth_client.get("/auth/me")
    assert me_resp.status_code == 200
    assert me_resp.headers.get("x-content-type-options") == "nosniff"
    assert me_resp.headers.get("cache-control") == "no-store"

    admin_resp = await auth_client.get("/admin/posts")
    assert admin_resp.status_code == 200
    assert admin_resp.headers.get("cache-control") == "no-store"

    up_resp = await auth_client.post(
        "/admin/upload",
        files={"file": ("img.png", VALID_PNG, "image/png")},
    )
    assert up_resp.status_code == 201
    key = up_resp.json()["filename"]

    serve_resp = await client.get(f"/uploads/{key}")
    assert serve_resp.status_code == 200
    assert serve_resp.headers.get("x-content-type-options") == "nosniff"
    assert "default-src 'none'" in serve_resp.headers.get("content-security-policy", "")


# ---------------------------------------------------------------------------
# 6. Error hygiene across 401, 404, 409, 413, 415, and 503
# ---------------------------------------------------------------------------


async def test_error_responses_never_leak_traces_sql_hashes_or_secrets(
    client: AsyncClient,
    auth_client: AsyncClient,
    test_settings: Settings,
) -> None:
    """401/404/409/413/415/503 error bodies remain generic and leak no internal secrets."""
    # 401 — bad credentials & missing auth
    r_401_login = await client.post(
        "/auth/login",
        json={"username": TEST_ADMIN_USERNAME, "password": "wrong-password"},
    )
    assert r_401_login.status_code == 401
    _assert_error_hygiene(r_401_login.text)

    r_401_admin = await client.get("/admin/posts")
    assert r_401_admin.status_code == 401
    _assert_error_hygiene(r_401_admin.text)

    # 404 — public post, public tag, admin post, static upload
    for r_404 in [
        await client.get("/posts/missing-slug"),
        await client.get("/tags/missing-tag/posts"),
        await auth_client.get(f"/admin/posts/{uuid.uuid4()}"),
        await client.get("/uploads/images/2026/12/missing.png"),
    ]:
        assert r_404.status_code == 404
        _assert_error_hygiene(r_404.text)

    # 409 — duplicate slug
    assert (
        await auth_client.post(
            "/admin/posts",
            json={"title": "First", "slug": "hygiene-dup", "status": "draft"},
        )
    ).status_code == 201
    r_409 = await auth_client.post(
        "/admin/posts",
        json={"title": "Second", "slug": "hygiene-dup", "status": "draft"},
    )
    assert r_409.status_code == 409
    _assert_error_hygiene(r_409.text)

    # 413 — oversized upload
    oversized = VALID_PNG + (b"\x00" * test_settings.max_upload_bytes)
    r_413 = await auth_client.post(
        "/admin/upload",
        files={"file": ("big.png", oversized, "image/png")},
    )
    assert r_413.status_code == 413
    _assert_error_hygiene(r_413.text)

    # 415 — unsupported type / spoof
    r_415 = await auth_client.post(
        "/admin/upload",
        files={"file": ("bad.svg", b"<svg></svg>", "image/svg+xml")},
    )
    assert r_415.status_code == 415
    _assert_error_hygiene(r_415.text)

    # 503 — DB failure must not leak connection details or exception message
    application = create_app(settings=test_settings)
    broken_session = AsyncMock(spec=AsyncSession)
    broken_session.execute.side_effect = RuntimeError(
        f"asyncpg SELECT 1 failed with {TEST_JWT_SECRET} {TEST_ADMIN_PASSWORD_HASH}"
    )

    async def _broken_db() -> AsyncIterator[AsyncSession]:
        yield broken_session

    application.dependency_overrides[get_db] = _broken_db
    async with AsyncClient(
        transport=ASGITransport(app=application),
        base_url="https://testserver",
    ) as broken_client:
        r_503 = await broken_client.get("/health")
    assert r_503.status_code == 503
    assert r_503.json() == {"detail": "Database is unreachable"}
    _assert_error_hygiene(r_503.text)

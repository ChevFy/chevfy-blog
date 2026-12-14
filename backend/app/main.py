"""FastAPI application entrypoint, lifespan startup, CORS, routers, and static upload mount."""

import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import ValidationError
from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.config import DEFAULT_CORS_ORIGINS, Settings, get_settings, parse_cors_origins
from app.database import dispose_db, init_db
from app.routers import (
    admin_posts_router,
    admin_upload_router,
    auth_router,
    health_router,
    public_router,
)
from app.services.auth import seed_admin
from app.storage import LocalDiskStorage, create_storage_backend

OPENAPI_TAGS: list[dict[str, str]] = [
    {
        "name": "health",
        "description": "Service liveness and PostgreSQL connectivity checks.",
    },
    {
        "name": "auth",
        "description": "Single-admin login, logout, and HttpOnly JWT session introspection.",
    },
    {
        "name": "public",
        "description": "Read-only public blog post and tag endpoints (published content only).",
    },
    {
        "name": "admin-posts",
        "description": "Authenticated admin post CRUD, Markdown rendering, and publish lifecycle.",
    },
    {
        "name": "admin-upload",
        "description": "Authenticated admin image upload endpoint backed by local disk or R2.",
    },
]


class SecurityHeadersMiddleware:
    """Pure-ASGI middleware attaching baseline OWASP security headers to every HTTP response."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        path = str(scope.get("path", ""))

        async def _send_with_security_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers.setdefault("x-content-type-options", "nosniff")
                headers.setdefault("x-frame-options", "DENY")
                headers.setdefault("referrer-policy", "strict-origin-when-cross-origin")
                if path.startswith(("/auth/", "/admin/")) or path in ("/auth", "/admin"):
                    headers.setdefault("cache-control", "no-store")
                if path.startswith("/uploads/"):
                    headers.setdefault("content-security-policy", "default-src 'none'")
            await send(message)

        await self.app(scope, receive, _send_with_security_headers)


def _resolve_optional_settings(settings: Settings | None) -> Settings | None:
    """Return explicit Settings or load from env if valid; None if env is unset at import."""
    if settings is not None:
        return settings
    try:
        return get_settings()
    except ValidationError:
        return None


def _resolve_cors_origins(settings: Settings | None) -> list[str]:
    """Resolve CORS origins from validated Settings or fall back to env var at import time."""
    resolved = _resolve_optional_settings(settings)
    if resolved is not None:
        return resolved.cors_origins_list
    return parse_cors_origins(os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGINS))


def _mount_local_uploads(application: FastAPI, upload_dir: str) -> None:
    """Mount StaticFiles at /uploads if not already mounted."""
    if any(getattr(route, "path", None) == "/uploads" for route in application.routes):
        return
    application.mount(
        "/uploads",
        StaticFiles(directory=upload_dir, check_dir=False),
        name="uploads",
    )


def create_app(settings: Settings | None = None) -> FastAPI:
    """Construct and configure the FastAPI application instance."""

    @asynccontextmanager
    async def lifespan(app_inst: FastAPI) -> AsyncIterator[None]:
        # 1. Fail fast on missing/invalid environment configuration before serving requests.
        cfg = settings or get_settings()
        app_inst.state.settings = cfg

        # 2. Initialize storage backend and ensure local upload directory + mount when active.
        storage = create_storage_backend(cfg)
        app_inst.state.storage = storage
        if isinstance(storage, LocalDiskStorage):
            Path(cfg.local_upload_dir).mkdir(parents=True, exist_ok=True)
            _mount_local_uploads(app_inst, cfg.local_upload_dir)

        # 3. Initialize DB engine and idempotently seed the single-admin account.
        _, session_factory = init_db(cfg)
        async with session_factory() as session:
            await seed_admin(session, cfg)

        try:
            yield
        finally:
            await dispose_db()

    application = FastAPI(
        title="chevfy-blog API",
        description=(
            "Self-hosted REST API backend for chevfy-blog (Thai-language personal blog). "
            "Public endpoints expose published posts and tags only; admin endpoints require "
            "the HttpOnly `admin_token` JWT session cookie."
        ),
        version="0.1.0",
        openapi_tags=OPENAPI_TAGS,
        lifespan=lifespan,
    )

    resolved = _resolve_optional_settings(settings)
    if resolved is not None:
        application.state.settings = resolved
        if not resolved.r2_enabled:
            _mount_local_uploads(application, resolved.local_upload_dir)

    application.add_middleware(
        CORSMiddleware,
        allow_origins=_resolve_cors_origins(settings),
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["*"],
    )
    application.add_middleware(SecurityHeadersMiddleware)

    application.include_router(health_router)
    application.include_router(auth_router)
    application.include_router(public_router)
    application.include_router(admin_posts_router)
    application.include_router(admin_upload_router)

    return application


app = create_app()

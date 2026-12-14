"""API router modules for chevfy-blog."""

from app.routers.admin_posts import router as admin_posts_router
from app.routers.admin_upload import router as admin_upload_router
from app.routers.auth import router as auth_router
from app.routers.health import router as health_router
from app.routers.public import router as public_router

__all__ = [
    "admin_posts_router",
    "admin_upload_router",
    "auth_router",
    "health_router",
    "public_router",
]

"""Async SQLAlchemy 2.0 database engine, session factory, Base, and FastAPI dependency.

No database connection or engine is initialized at module import time.
"""

from collections.abc import AsyncIterator

from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.config import Settings, get_settings


class Base(DeclarativeBase):
    """Shared declarative base for all SQLAlchemy ORM models."""


_engine: AsyncEngine | None = None
_session_factory: async_sessionmaker[AsyncSession] | None = None


def create_engine_from_url(database_url: str, *, echo: bool = False) -> AsyncEngine:
    """Create a configured AsyncEngine for PostgreSQL (asyncpg)."""
    return create_async_engine(
        database_url,
        echo=echo,
        pool_pre_ping=True,
    )


def create_session_factory(engine: AsyncEngine) -> async_sessionmaker[AsyncSession]:
    """Build an async_sessionmaker bound to the given engine."""
    return async_sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )


def init_db(
    settings: Settings | None = None,
) -> tuple[AsyncEngine, async_sessionmaker[AsyncSession]]:
    """Initialize (or return existing) module-level AsyncEngine and session factory."""
    global _engine, _session_factory
    if _engine is None or _session_factory is None:
        cfg = settings or get_settings()
        _engine = create_engine_from_url(cfg.database_url)
        _session_factory = create_session_factory(_engine)
    return _engine, _session_factory


def get_engine(settings: Settings | None = None) -> AsyncEngine:
    """Return the lazily initialized AsyncEngine."""
    engine, _ = init_db(settings)
    return engine


def get_session_factory(
    settings: Settings | None = None,
) -> async_sessionmaker[AsyncSession]:
    """Return the lazily initialized async_sessionmaker."""
    _, factory = init_db(settings)
    return factory


async def dispose_db() -> None:
    """Dispose the module-level AsyncEngine and reset cached globals."""
    global _engine, _session_factory
    if _engine is not None:
        await _engine.dispose()
    _engine = None
    _session_factory = None


async def get_db() -> AsyncIterator[AsyncSession]:
    """FastAPI dependency yielding a request-scoped AsyncSession."""
    session_factory = get_session_factory()
    async with session_factory() as session:
        yield session

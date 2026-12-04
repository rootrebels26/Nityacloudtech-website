"""Database engine and session management (SQLAlchemy 2.x, dialect-neutral)."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings


class Base(DeclarativeBase):
    """Declarative base for every model."""


def utcnow() -> datetime:
    """Timezone-aware UTC now, stored as naive UTC for cross-dialect parity."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _engine_kwargs() -> dict:
    url = settings.DATABASE_URL
    if url.startswith("sqlite"):
        return {
            "connect_args": {"check_same_thread": False},
            "pool_pre_ping": True,
        }
    return {
        "pool_pre_ping": True,
        "pool_size": settings.DB_POOL_SIZE,
        "max_overflow": settings.DB_MAX_OVERFLOW,
        "pool_recycle": 1800,
    }


engine = create_engine(settings.DATABASE_URL, future=True, **_engine_kwargs())

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False, class_=Session)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency: one session per request, always closed."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def create_all() -> None:
    """Create tables directly (tests / first-run convenience).

    Production uses Alembic; this exists so a fresh SQLite dev database works
    without running the migration tool.
    """
    from app import models  # noqa: F401  (register metadata)

    Base.metadata.create_all(bind=engine)

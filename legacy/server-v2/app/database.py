from __future__ import annotations
from pathlib import Path
from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from .config import settings

# ── Auto-create directory for SQLite ─────────────────────────────────────────
if "sqlite" in settings.DATABASE_URL:
    # Remove the sqlite:/// or sqlite://// prefix to get the actual file path
    _raw = settings.DATABASE_URL
    for prefix in ("sqlite:////", "sqlite:///"):
        if _raw.startswith(prefix):
            _db_path = Path(_raw[len(prefix):])
            break
    else:
        _db_path = None
    if _db_path:
        _db_path.parent.mkdir(parents=True, exist_ok=True)

engine = create_engine(
    settings.DATABASE_URL,
    connect_args={"check_same_thread": False} if "sqlite" in settings.DATABASE_URL else {},
    echo=False,
)

# ── Enable WAL mode for SQLite (better concurrent read/write) ────────────────
if "sqlite" in settings.DATABASE_URL:
    @event.listens_for(engine, "connect")
    def _set_wal(dbapi_conn, _):
        dbapi_conn.execute("PRAGMA journal_mode=WAL")
        dbapi_conn.execute("PRAGMA synchronous=NORMAL")

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

class Base(DeclarativeBase):
    pass

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db():
    from . import models  # noqa: F401 — registers models
    Base.metadata.create_all(bind=engine)

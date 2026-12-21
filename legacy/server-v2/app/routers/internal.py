from __future__ import annotations
import asyncio
import logging
from datetime import date, datetime, timezone
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..database import get_db, SessionLocal
from ..models import DealerCache, TransactionCache
from ..fetcher import discover_dealer, ensure_transactions, ensure_entitlement, prefetch_recent_months


def _utcnow() -> datetime:
    """Naive UTC time (replaces deprecated datetime.utcnow)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)

router = APIRouter(prefix="/api/internal", tags=["internal"])
logger = logging.getLogger(__name__)

# In-memory discovery status tracker
# fps_id → {"status": "discovering"|"found"|"not_found"|"error", "started_at": ..., "detail": ...}
_discovery: dict[str, dict] = {}


class RefreshRequest(BaseModel):
    fps_id: str
    month: int
    year: int
    force: bool = False


# ── Background discovery ──────────────────────────────────────────────────────

async def _run_discovery(fps_id: str) -> None:
    """Background task: discover + prefetch 3 recent months."""
    _discovery[fps_id] = {"status": "discovering", "started_at": _utcnow().isoformat(), "step": "Dealer dhoondh raha hai..."}
    db = SessionLocal()
    try:
        result = await discover_dealer(fps_id, db)
        if result:
            _discovery[fps_id]["status"] = "found"
            _discovery[fps_id]["step"] = "Data la raha hai..."
            _discovery[fps_id]["dealer"] = result
            # Prefetch recent months in background
            await prefetch_recent_months(db, fps_id, num_months=3)
            _discovery[fps_id]["step"] = "Ready"
        else:
            _discovery[fps_id]["status"] = "not_found"
            _discovery[fps_id]["step"] = "FPS ID nahi mila"
    except Exception as exc:
        logger.error("Discovery failed for %s: %s", fps_id, exc)
        _discovery[fps_id]["status"] = "error"
        _discovery[fps_id]["step"] = str(exc)[:120]
    finally:
        db.close()


@router.post("/discover")
async def start_discovery(fps_id: str, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    """
    Start background discovery for an FPS ID.
    Returns immediately — poll /api/internal/discover-status to check progress.
    If dealer is already cached, returns found immediately.
    """
    # Already cached?
    row = db.query(DealerCache).filter_by(fps_id=fps_id).first()
    if row:
        return {"status": "found", "fps_id": fps_id, "dealer": {
            "del_name": row.del_name, "dist_name": row.dist_name, "afso_name": row.afso_name,
        }}

    # Already discovering?
    existing = _discovery.get(fps_id, {})
    if existing.get("status") == "discovering":
        return {"status": "discovering", "fps_id": fps_id, "step": existing.get("step", "")}

    # Start discovery
    background_tasks.add_task(_run_discovery, fps_id)
    _discovery[fps_id] = {"status": "discovering", "started_at": _utcnow().isoformat(), "step": "Starting..."}
    return {"status": "discovering", "fps_id": fps_id, "step": "Starting..."}


@router.get("/discover-status")
def discover_status(fps_id: str, db: Session = Depends(get_db)):
    """Poll this after POST /api/internal/discover."""
    # Check DB first (may have been discovered in a previous session)
    row = db.query(DealerCache).filter_by(fps_id=fps_id).first()
    if row:
        cached_months = db.query(TransactionCache.month, TransactionCache.year)\
            .filter_by(fps_id=fps_id).distinct().count()
        return {
            "status": "found",
            "fps_id": fps_id,
            "step": "Ready",
            "dealer": {"del_name": row.del_name, "dist_name": row.dist_name, "afso_name": row.afso_name},
            "cached_months": cached_months,
        }

    info = _discovery.get(fps_id, {})
    return {
        "status": info.get("status", "not_started"),
        "fps_id": fps_id,
        "step": info.get("step", ""),
    }


# ── Existing endpoints ────────────────────────────────────────────────────────

@router.post("/refresh")
async def refresh(body: RefreshRequest, db: Session = Depends(get_db)):
    """Trigger portal re-fetch for a specific fps+month."""
    dealer = db.query(DealerCache).filter_by(fps_id=body.fps_id).first()
    if not dealer:
        info = await discover_dealer(body.fps_id, db)
        if not info:
            return {"ok": False, "error": f"FPS ID {body.fps_id!r} not found in portal"}

    await ensure_entitlement(db, body.fps_id, body.month, body.year)
    count = await ensure_transactions(db, body.fps_id, body.month, body.year, force=body.force)
    return {"ok": True, "fps_id": body.fps_id, "month": body.month, "year": body.year, "count": count}


@router.get("/status")
async def cache_status(fps_id: str, db: Session = Depends(get_db)):
    dealer = db.query(DealerCache).filter_by(fps_id=fps_id).first()
    months = (
        db.query(TransactionCache.month, TransactionCache.year)
        .filter_by(fps_id=fps_id)
        .distinct()
        .all()
    )
    return {
        "fps_id": fps_id,
        "dealer_cached": dealer is not None,
        "del_name": dealer.del_name if dealer else None,
        "cached_months": [{"month": r.month, "year": r.year} for r in months],
    }

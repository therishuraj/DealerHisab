from __future__ import annotations
import logging
from datetime import date, datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import DealerCache, TransactionCache, EntitlementCache
from ..fetcher import (
    discover_dealer, ensure_transactions, ensure_entitlement, _dealer_row_to_dict
)

router = APIRouter(prefix="/api/public", tags=["public"])
logger = logging.getLogger(__name__)


# ── Helper ────────────────────────────────────────────────────────────────────

async def _require_dealer(fps_id: str, db: Session) -> DealerCache:
    row = db.query(DealerCache).filter_by(fps_id=fps_id).first()
    if not row:
        info = await discover_dealer(fps_id, db)
        if not info:
            raise HTTPException(404, detail=f"FPS ID '{fps_id}' not found. Ensure it is a valid Bihar FPS ID.")
        row = db.query(DealerCache).filter_by(fps_id=fps_id).first()
    return row


def _current_month_year():
    today = date.today()
    return today.month, today.year


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/dealer")
async def get_dealer(
    fps_id: str,
    state: str = "bihar",
    db: Session = Depends(get_db),
):
    """Dealer profile: name, district, block, card counts."""
    row = await _require_dealer(fps_id, db)
    return _dealer_row_to_dict(row)


@router.get("/stats")
async def get_stats(
    fps_id: str,
    month: Optional[int] = None,
    year: Optional[int] = None,
    db: Session = Depends(get_db),
):
    """Distribution stats: total / distributed / pending / %."""
    if not month or not year:
        month, year = _current_month_year()

    row = await _require_dealer(fps_id, db)
    await ensure_entitlement(db, fps_id, month, year)
    count = await ensure_transactions(db, fps_id, month, year)

    # Refresh dealer total_cards from entitlement if stale
    phh_ent = db.query(func.sum(EntitlementCache.cards)).filter_by(
        fps_id=fps_id, month=month, year=year, scheme_name="PHH"
    ).scalar() or 0
    aay_ent = db.query(func.sum(EntitlementCache.cards)).filter_by(
        fps_id=fps_id, month=month, year=year, scheme_name="AAY"
    ).scalar() or 0
    total_from_ent = phh_ent + aay_ent

    total = total_from_ent if total_from_ent > 0 else (row.total_cards or 0)
    distributed = count
    pending = max(0, total - distributed)
    pct = round(distributed / total * 100, 1) if total > 0 else 0.0

    # Stale-data info: when were transactions last fetched for this month?
    latest_tx_fetch = db.query(func.max(TransactionCache.fetched_at)).filter_by(
        fps_id=fps_id, month=month, year=year
    ).scalar()
    data_age_hours: float | None = None
    if latest_tx_fetch:
        now = datetime.now(timezone.utc)
        # fetched_at stored as naive UTC — make aware for comparison
        fetch_aware = latest_tx_fetch.replace(tzinfo=timezone.utc)
        data_age_hours = round((now - fetch_aware).total_seconds() / 3600, 1)

    return {
        "fps_id": fps_id,
        "month": month,
        "year": year,
        "total_cards": total,
        "phh_cards": phh_ent or row.phh_cards,
        "aay_cards": aay_ent or row.aay_cards,
        "distributed": distributed,
        "pending": pending,
        "distribution_pct": pct,
        "last_updated": row.fetched_at.isoformat() if row.fetched_at else None,
        "data_fetched_at": latest_tx_fetch.isoformat() if latest_tx_fetch else None,
        "data_age_hours": data_age_hours,
        "from_cache": latest_tx_fetch is not None,
    }


@router.get("/distributed")
async def get_distributed(
    fps_id: str,
    month: Optional[int] = None,
    year: Optional[int] = None,
    page: int = 1,
    limit: int = 50,
    scheme: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """List of collected transactions (success list)."""
    if not month or not year:
        month, year = _current_month_year()

    await _require_dealer(fps_id, db)
    await ensure_transactions(db, fps_id, month, year)

    q = db.query(TransactionCache).filter_by(fps_id=fps_id, month=month, year=year)
    if scheme:
        q = q.filter(TransactionCache.scheme == scheme.upper())

    total = q.count()
    rows = q.order_by(TransactionCache.collection_date.desc()).offset((page - 1) * limit).limit(limit).all()

    return {
        "fps_id": fps_id,
        "month": month,
        "year": year,
        "total": total,
        "page": page,
        "limit": limit,
        "items": [
            {
                "card_number":     r.card_number,
                "collection_date": r.collection_date,
                "scheme":          r.scheme,
            }
            for r in rows
        ],
    }


@router.get("/pending")
async def get_pending(
    fps_id: str,
    month: Optional[int] = None,
    year: Optional[int] = None,
    db: Session = Depends(get_db),
):
    """Pending count (Phase 1: count only — master list in Phase 2)."""
    if not month or not year:
        month, year = _current_month_year()

    stats = await get_stats(fps_id=fps_id, month=month, year=year, db=db)
    return {
        "fps_id": fps_id,
        "month": month,
        "year": year,
        "pending": stats["pending"],
        "total_cards": stats["total_cards"],
        "note": "Individual pending card list coming in Phase 2.",
    }


@router.get("/day-wise")
async def get_day_wise(
    fps_id: str,
    month: Optional[int] = None,
    year: Optional[int] = None,
    db: Session = Depends(get_db),
):
    """Day-by-day distribution counts for charting."""
    if not month or not year:
        month, year = _current_month_year()

    await _require_dealer(fps_id, db)
    await ensure_transactions(db, fps_id, month, year)

    rows = (
        db.query(TransactionCache.collection_date, func.count(TransactionCache.id).label("cnt"))
        .filter_by(fps_id=fps_id, month=month, year=year)
        .group_by(TransactionCache.collection_date)
        .order_by(TransactionCache.collection_date)
        .all()
    )

    return {
        "fps_id": fps_id,
        "month": month,
        "year": year,
        "data": [{"date": r.collection_date, "count": r.cnt} for r in rows],
    }


@router.get("/trends")
async def get_trends(
    fps_id: str,
    months: int = 6,
    db: Session = Depends(get_db),
):
    """Last N months distribution trend."""
    await _require_dealer(fps_id, db)

    today = date.today()
    result = []
    m, y = today.month, today.year

    for _ in range(months):
        await ensure_entitlement(db, fps_id, m, y)
        distributed = db.query(TransactionCache).filter_by(fps_id=fps_id, month=m, year=y).count()

        # Fetch if not in cache yet (non-blocking — if 0 that's fine)
        if distributed == 0:
            try:
                distributed = await ensure_transactions(db, fps_id, m, y)
            except Exception:
                pass

        phh_ent = db.query(func.sum(EntitlementCache.cards)).filter_by(
            fps_id=fps_id, month=m, year=y, scheme_name="PHH"
        ).scalar() or 0
        aay_ent = db.query(func.sum(EntitlementCache.cards)).filter_by(
            fps_id=fps_id, month=m, year=y, scheme_name="AAY"
        ).scalar() or 0
        total = phh_ent + aay_ent

        row = db.query(DealerCache).filter_by(fps_id=fps_id).first()
        if total == 0 and row:
            total = row.total_cards or 0

        result.append({
            "month": m,
            "year": y,
            "distributed": distributed,
            "total_cards": total,
            "pct": round(distributed / total * 100, 1) if total > 0 else 0.0,
        })

        # Go to previous month
        m -= 1
        if m == 0:
            m = 12
            y -= 1

    return {"fps_id": fps_id, "trends": list(reversed(result))}


@router.get("/scheme-split")
async def get_scheme_split(
    fps_id: str,
    month: Optional[int] = None,
    year: Optional[int] = None,
    db: Session = Depends(get_db),
):
    """PHH vs AAY — registered counts and distributed counts."""
    if not month or not year:
        month, year = _current_month_year()

    await _require_dealer(fps_id, db)
    await ensure_entitlement(db, fps_id, month, year)
    await ensure_transactions(db, fps_id, month, year)

    def _ent(scheme: str) -> int:
        return db.query(func.sum(EntitlementCache.cards)).filter_by(
            fps_id=fps_id, month=month, year=year, scheme_name=scheme
        ).scalar() or 0

    def _dist(scheme: str) -> int:
        return db.query(TransactionCache).filter_by(
            fps_id=fps_id, month=month, year=year, scheme=scheme
        ).count()

    return {
        "fps_id": fps_id,
        "month": month,
        "year": year,
        "PHH": {"registered": _ent("PHH"), "distributed": _dist("PHH")},
        "AAY": {"registered": _ent("AAY"), "distributed": _dist("AAY")},
    }


@router.get("/months")
async def get_available_months(
    fps_id: str,
    db: Session = Depends(get_db),
):
    """Months for which we have cached data."""
    await _require_dealer(fps_id, db)
    rows = (
        db.query(TransactionCache.month, TransactionCache.year,
                 func.count(TransactionCache.id).label("cnt"))
        .filter_by(fps_id=fps_id)
        .group_by(TransactionCache.month, TransactionCache.year)
        .order_by(TransactionCache.year.desc(), TransactionCache.month.desc())
        .all()
    )
    return {
        "fps_id": fps_id,
        "months": [{"month": r.month, "year": r.year, "count": r.cnt} for r in rows],
    }

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..auth import require_auth
from ..database import get_db
from ..models import AppSetting, Transaction
from ..schemas import SettingsOut, SettingsUpdate


def _utcnow() -> datetime:
    """Naive UTC time (replaces deprecated datetime.utcnow)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)

router = APIRouter(prefix="/api/settings", tags=["settings"])
logger = logging.getLogger(__name__)

DEFAULTS = {"lookback_months": "3", "retention_days": "180"}


def _get(db: Session, key: str) -> str:
    row = db.query(AppSetting).filter_by(key=key).first()
    return row.value if row else DEFAULTS.get(key, "")


def _set(db: Session, key: str, value: str):
    row = db.query(AppSetting).filter_by(key=key).first()
    if row:
        row.value = value
    else:
        db.add(AppSetting(key=key, value=value))
    db.commit()


@router.get("/", response_model=SettingsOut)
async def get_settings(db: Session = Depends(get_db), _auth=Depends(require_auth)):
    return SettingsOut(
        lookback_months=int(_get(db, "lookback_months")),
        retention_days=int(_get(db, "retention_days")),
    )


@router.put("/")
async def update_settings(
    body: SettingsUpdate,
    db: Session = Depends(get_db),
    _auth=Depends(require_auth),
):
    if body.lookback_months is not None:
        _set(db, "lookback_months", str(body.lookback_months))
    if body.retention_days is not None:
        _set(db, "retention_days", str(body.retention_days))
    return await get_settings(db, _auth)


@router.delete("/data")
async def delete_all_data(db: Session = Depends(get_db), _auth=Depends(require_auth)):
    count = db.query(Transaction).count()
    db.query(Transaction).delete()
    db.commit()
    return {"deleted": count, "message": f"Deleted {count} transaction records"}


@router.post("/purge-old")
async def purge_old_data(db: Session = Depends(get_db), _auth=Depends(require_auth)):
    retention = int(_get(db, "retention_days"))
    cutoff = _utcnow() - timedelta(days=retention)
    count = db.query(Transaction).filter(Transaction.created_at < cutoff).count()
    db.query(Transaction).filter(Transaction.created_at < cutoff).delete()
    db.commit()
    return {"deleted": count, "message": f"Purged {count} records older than {retention} days"}


@router.get("/dealers")
async def list_db_dealers(db: Session = Depends(get_db), _auth=Depends(require_auth)):
    """Return distinct dealers present in the transactions table."""
    rows = (
        db.query(
            Transaction.dealer_id,
            Transaction.dealer_name,
            Transaction.block_id,
            Transaction.block_name,
            Transaction.district_id,
            Transaction.district_name,
            func.count(Transaction.id).label("count"),
        )
        .group_by(Transaction.dealer_id, Transaction.block_id)
        .order_by(Transaction.block_name, Transaction.dealer_name)
        .all()
    )
    return {
        "dealers": [
            {
                "dealer_id": r.dealer_id,
                "dealer_name": r.dealer_name,
                "block_id": r.block_id,
                "block_name": r.block_name,
                "district_id": r.district_id,
                "district_name": r.district_name,
                "record_count": r.count,
            }
            for r in rows
        ]
    }


@router.get("/data-status")
async def data_status(db: Session = Depends(get_db), _auth=Depends(require_auth)):
    rows = (
        db.query(
            Transaction.dealer_id,
            Transaction.dealer_name,
            Transaction.block_id,
            Transaction.block_name,
            Transaction.month,
            func.count(Transaction.id).label("count"),
        )
        .group_by(Transaction.dealer_id, Transaction.month)
        .all()
    )
    return {
        "entries": [
            {
                "dealer_id": r.dealer_id,
                "dealer_name": r.dealer_name,
                "block_id": r.block_id,
                "block_name": r.block_name,
                "month": r.month,
                "count": r.count,
            }
            for r in rows
        ],
        "total_records": sum(r.count for r in rows),
    }

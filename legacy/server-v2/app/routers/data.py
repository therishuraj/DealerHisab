"""Phase 2 endpoints: beneficiary master list upload, pending list, stock register."""
from __future__ import annotations

import csv
import io
import logging
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import BeneficiaryMaster, StockRegister, TransactionCache, DealerCache


def _utcnow() -> datetime:
    """Naive UTC time (replaces deprecated datetime.utcnow)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)

router = APIRouter(tags=["data"])
logger = logging.getLogger(__name__)


# ── Schemas ───────────────────────────────────────────────────────────────────

class StockIn(BaseModel):
    fps_id: str
    month: int
    year: int
    wheat_allocated: float = 0.0
    wheat_distributed: float = 0.0
    rice_allocated: float = 0.0
    rice_distributed: float = 0.0
    notes: str = ""


# ── Beneficiary master upload ─────────────────────────────────────────────────

@router.post("/api/internal/upload-master")
async def upload_master(
    fps_id: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """
    Upload beneficiary master list as CSV.
    Expected columns: rc_number (required), scheme (optional), member_name (optional)
    Existing records for this fps_id are replaced.
    """
    if not file.filename.endswith(".csv"):
        raise HTTPException(400, "Only CSV files accepted")

    content = await file.read()
    text = content.decode("utf-8-sig", errors="replace")
    reader = csv.DictReader(io.StringIO(text))

    rows = []
    for i, row in enumerate(reader):
        # flexible column matching
        rc = (
            row.get("rc_number") or row.get("RC Number") or row.get("RC") or
            row.get("card_number") or row.get("Card Number") or ""
        ).strip()
        if not rc:
            continue
        scheme = (row.get("scheme") or row.get("Scheme") or row.get("Category") or "").strip().upper()
        name = (row.get("member_name") or row.get("Name") or row.get("Member Name") or "").strip()
        rows.append({"rc_number": rc, "scheme": scheme, "member_name": name})

    if not rows:
        raise HTTPException(400, "No valid RC numbers found in CSV")

    # Replace existing master for this fps_id
    db.query(BeneficiaryMaster).filter_by(fps_id=fps_id).delete()
    db.commit()

    inserted = 0
    for r in rows:
        db.add(BeneficiaryMaster(
            fps_id=fps_id,
            rc_number=r["rc_number"],
            scheme=r["scheme"],
            member_name=r["member_name"],
        ))
        inserted += 1

    db.commit()
    logger.info("Uploaded master list for %s: %d records", fps_id, inserted)
    return {"fps_id": fps_id, "uploaded": inserted, "replaced": True}


@router.get("/api/public/master-status")
async def master_status(fps_id: str, db: Session = Depends(get_db)):
    """Check if beneficiary master list is uploaded for this FPS."""
    count = db.query(BeneficiaryMaster).filter_by(fps_id=fps_id).count()
    latest = db.query(func.max(BeneficiaryMaster.uploaded_at)).filter_by(fps_id=fps_id).scalar()
    return {
        "fps_id": fps_id,
        "has_master": count > 0,
        "total": count,
        "uploaded_at": latest.isoformat() if latest else None,
    }


# ── Pending list ──────────────────────────────────────────────────────────────

@router.get("/api/public/pending-list")
async def pending_list(
    fps_id: str,
    month: Optional[int] = None,
    year: Optional[int] = None,
    page: int = 1,
    limit: int = 50,
    db: Session = Depends(get_db),
):
    from datetime import date as _date
    from ..fetcher import ensure_transactions
    if not month or not year:
        today = _date.today()
        month, year = today.month, today.year

    has_master = db.query(BeneficiaryMaster).filter_by(fps_id=fps_id).count() > 0

    if has_master:
        # Master list path: more accurate
        distributed_cards = {
            r.card_number
            for r in db.query(TransactionCache.card_number).filter_by(
                fps_id=fps_id, month=month, year=year
            ).all()
        }
        pending_q = db.query(BeneficiaryMaster).filter(
            BeneficiaryMaster.fps_id == fps_id,
            ~BeneficiaryMaster.rc_number.in_(distributed_cards),
        )
        pending_total = pending_q.count()
        pending_rows = pending_q.order_by(BeneficiaryMaster.scheme, BeneficiaryMaster.rc_number)\
            .offset((page - 1) * limit).limit(limit).all()
        total_registered = db.query(BeneficiaryMaster).filter_by(fps_id=fps_id).count()
        return {
            "fps_id": fps_id, "month": month, "year": year,
            "has_master": True,
            "total_registered": total_registered,
            "distributed": len(distributed_cards),
            "pending_count": pending_total,
            "page": page, "limit": limit,
            "pending": [
                {"rc_number": r.rc_number, "scheme": r.scheme, "member_name": r.member_name or "—"}
                for r in pending_rows
            ],
        }

    # ── No master list: 3-month union logic ───────────────────────────────────
    # registered = union of all RC numbers seen in last 3 months
    # baaki      = registered − this month's collectors
    prev_months = []
    m, y = month, year
    for _ in range(3):
        m -= 1
        if m == 0:
            m = 12
            y -= 1
        prev_months.append((m, y))

    # Ensure last 3 months AND current month are cached
    for pm, py in prev_months:
        await ensure_transactions(db, fps_id, pm, py)
    await ensure_transactions(db, fps_id, month, year)

    # Build union of RC numbers from last 3 months — own customers only (not portability)
    registered: set[str] = set()
    for pm, py in prev_months:
        rows = db.query(TransactionCache.card_number, TransactionCache.scheme).filter_by(
            fps_id=fps_id, month=pm, year=py, is_portability=0
        ).all()
        for r in rows:
            registered.add(r.card_number)

    # This month's own collectors (exclude portability visitors)
    collected_this_month = {
        r.card_number
        for r in db.query(TransactionCache.card_number).filter_by(
            fps_id=fps_id, month=month, year=year, is_portability=0
        ).all()
    }

    baaki_cards = sorted(registered - collected_this_month)
    total_registered = len(registered)
    pending_count = len(baaki_cards)

    # Scheme lookup from most recent month they appeared (own customers only)
    scheme_map: dict[str, str] = {}
    for pm, py in prev_months:
        rows = db.query(TransactionCache.card_number, TransactionCache.scheme).filter_by(
            fps_id=fps_id, month=pm, year=py, is_portability=0
        ).all()
        for r in rows:
            if r.card_number not in scheme_map:
                scheme_map[r.card_number] = r.scheme

    # Paginate
    page_cards = baaki_cards[(page - 1) * limit: page * limit]

    return {
        "fps_id": fps_id, "month": month, "year": year,
        "has_master": False,
        "source": "3_month_union",
        "total_registered": total_registered,
        "distributed": len(collected_this_month),
        "pending_count": pending_count,
        "page": page, "limit": limit,
        "pending": [
            {"rc_number": rc, "scheme": scheme_map.get(rc, ""), "member_name": "—"}
            for rc in page_cards
        ],
    }


# ── Stock register ────────────────────────────────────────────────────────────

@router.post("/api/internal/stock")
async def save_stock(payload: StockIn, db: Session = Depends(get_db)):
    """Save or update stock register for fps+month+year."""
    row = db.query(StockRegister).filter_by(
        fps_id=payload.fps_id, month=payload.month, year=payload.year
    ).first()

    if row:
        row.wheat_allocated    = payload.wheat_allocated
        row.wheat_distributed  = payload.wheat_distributed
        row.rice_allocated     = payload.rice_allocated
        row.rice_distributed   = payload.rice_distributed
        row.notes              = payload.notes
        row.updated_at         = _utcnow()
    else:
        row = StockRegister(
            fps_id=payload.fps_id,
            month=payload.month,
            year=payload.year,
            wheat_allocated=payload.wheat_allocated,
            wheat_distributed=payload.wheat_distributed,
            rice_allocated=payload.rice_allocated,
            rice_distributed=payload.rice_distributed,
            notes=payload.notes,
        )
        db.add(row)

    db.commit()
    return {"fps_id": payload.fps_id, "month": payload.month, "year": payload.year, "saved": True}


@router.get("/api/public/stock")
async def get_stock(
    fps_id: str,
    month: Optional[int] = None,
    year: Optional[int] = None,
    db: Session = Depends(get_db),
):
    """Get stock register for fps+month+year."""
    from datetime import date as _date
    if not month or not year:
        today = _date.today()
        month, year = today.month, today.year

    row = db.query(StockRegister).filter_by(fps_id=fps_id, month=month, year=year).first()
    if not row:
        return {
            "fps_id": fps_id, "month": month, "year": year,
            "has_data": False,
            "wheat_allocated": 0, "wheat_distributed": 0, "wheat_balance": 0,
            "rice_allocated": 0, "rice_distributed": 0, "rice_balance": 0,
            "notes": "",
        }

    return {
        "fps_id": fps_id, "month": month, "year": year,
        "has_data": True,
        "wheat_allocated":   row.wheat_allocated,
        "wheat_distributed": row.wheat_distributed,
        "wheat_balance":     round(row.wheat_allocated - row.wheat_distributed, 2),
        "rice_allocated":    row.rice_allocated,
        "rice_distributed":  row.rice_distributed,
        "rice_balance":      round(row.rice_allocated - row.rice_distributed, 2),
        "notes": row.notes,
        "updated_at": row.updated_at.isoformat() if row.updated_at else None,
    }

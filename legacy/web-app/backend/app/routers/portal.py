from __future__ import annotations

import logging
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import distinct
from sqlalchemy.orm import Session

from ..auth import require_auth
from ..database import get_db
from ..jobs import get_job_status, start_fetch_job
from ..models import PortalCache, Transaction
from ..schemas import FetchRequest
from ..services.fetcher import fetch_blocks, fetch_dealers, fetch_districts

router = APIRouter(prefix="/api/portal", tags=["portal"])
logger = logging.getLogger(__name__)


@router.get("/districts")
async def list_districts(
    session_cookie: str | None = None,
    db: Session = Depends(get_db),
    _auth=Depends(require_auth),
):
    result = await fetch_districts(db, session_cookie)
    return {"districts": result}


@router.get("/blocks")
async def list_blocks(
    district_id: str,
    session_cookie: str | None = None,
    db: Session = Depends(get_db),
    _auth=Depends(require_auth),
):
    result = await fetch_blocks(db, district_id, session_cookie)
    return {"blocks": result}


@router.get("/dealers")
async def list_dealers(
    district_id: str,
    block_id: str,
    session_cookie: str | None = None,
    db: Session = Depends(get_db),
    _auth=Depends(require_auth),
):
    result = await fetch_dealers(db, district_id, block_id, session_cookie)
    return {"dealers": result}


def _dealers_from_db(db: Session, district_id: str, block_id: str) -> list[dict]:
    """Return dealers inferred from transactions already in the DB for this block."""
    rows = (
        db.query(Transaction.dealer_id, Transaction.dealer_name)
        .filter_by(block_id=block_id, district_id=district_id)
        .distinct()
        .all()
    )
    return [{"id": r.dealer_id, "name": r.dealer_name, "fps_code": "", "source": "db"} for r in rows]


@router.post("/fetch")
async def start_fetch(
    body: FetchRequest,
    db: Session = Depends(get_db),
    _auth=Depends(require_auth),
):
    """Start a background job to fetch all dealer/month combos.

    Dealer resolution priority:
    1. body.dealers  — explicitly supplied by the caller (e.g. from Setup page)
    2. Portal API    — live lookup via /api/DetailedTrans/fps (requires Indian IP)
    3. Transactions DB — dealers inferred from already-loaded transaction rows
    """
    # 1. Explicit dealers from request
    if body.dealers:
        dealers_raw = [{"id": d.id, "name": d.name, "fps_code": d.fps_code} for d in body.dealers]
        logger.info("Using %d explicitly supplied dealers", len(dealers_raw))
    else:
        # 2. Portal API
        dealers_raw = await fetch_dealers(db, body.district_id, body.block_id, body.session_cookie)
        if dealers_raw:
            logger.info("Got %d dealers from portal", len(dealers_raw))
        else:
            # 3. Fallback: infer from existing DB rows
            dealers_raw = _dealers_from_db(db, body.district_id, body.block_id)
            if dealers_raw:
                logger.info("Portal unavailable — using %d dealers inferred from DB", len(dealers_raw))

    if not dealers_raw:
        raise HTTPException(
            400,
            detail=(
                "No dealers found. Either: (a) supply dealers[] in the request body, "
                "(b) run from an Indian IP so the portal can be queried, or "
                "(c) upload data first so dealers are inferred from the DB."
            ),
        )

    # Resolve district/block display names (best-effort)
    districts_raw = await fetch_districts(db, body.session_cookie)
    district_name = next(
        (d.get("name", "") for d in districts_raw if str(d.get("id", "")) == body.district_id),
        body.district_id,
    )
    blocks_raw = await fetch_blocks(db, body.district_id, body.session_cookie)
    block_name = next(
        (b.get("name", "") for b in blocks_raw if str(b.get("id", "")) == body.block_id),
        body.block_id,
    )
    # Also try DB for names if portal returned nothing
    if district_name == body.district_id or block_name == body.block_id:
        sample = (
            db.query(Transaction.district_name, Transaction.block_name)
            .filter_by(district_id=body.district_id, block_id=body.block_id)
            .first()
        )
        if sample:
            if district_name == body.district_id:
                district_name = sample.district_name
            if block_name == body.block_id:
                block_name = sample.block_name

    tasks = []
    for dealer in dealers_raw:
        did = str(dealer.get("id", ""))
        dname = dealer.get("name", "")
        if not did:
            continue
        for month in body.months:
            tasks.append({
                "district_id": body.district_id,
                "district_name": district_name,
                "block_id": body.block_id,
                "block_name": block_name,
                "dealer_id": did,
                "dealer_name": dname,
                "month": month,
            })

    if not tasks:
        raise HTTPException(400, detail="No tasks to run — no dealers with valid IDs found")

    job_id = start_fetch_job(tasks, body.session_cookie, body.force_refresh)
    return {"job_id": job_id, "total_tasks": len(tasks), "dealers_count": len(dealers_raw)}


@router.get("/jobs/{job_id}")
async def job_status(job_id: int, _auth=Depends(require_auth)):
    status = get_job_status(job_id)
    if not status:
        raise HTTPException(404, detail="Job not found")
    return status

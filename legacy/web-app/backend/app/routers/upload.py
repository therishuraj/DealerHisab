from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from ..auth import require_auth
from ..database import get_db
from ..models import Transaction
from ..services.parser import parse_file

router = APIRouter(prefix="/api/upload", tags=["upload"])
logger = logging.getLogger(__name__)


@router.post("/")
async def upload_file(
    file: UploadFile = File(...),
    block_id: str = Form(""),
    block_name: str = Form(""),
    district_id: str = Form(""),
    district_name: str = Form(""),
    default_month: str = Form(""),
    default_dealer_id: str = Form(""),
    default_dealer_name: str = Form(""),
    db: Session = Depends(get_db),
    _auth=Depends(require_auth),
):
    if file.filename is None or not file.filename:
        raise HTTPException(400, "No filename")

    content = await file.read()
    if len(content) == 0:
        raise HTTPException(400, "Empty file")

    result = parse_file(
        content=content,
        filename=file.filename,
        block_id=block_id,
        block_name=block_name,
        district_id=district_id,
        district_name=district_name,
        default_month=default_month or None,
        default_dealer_id=default_dealer_id or None,
        default_dealer_name=default_dealer_name or None,
    )

    if result["needs_mapping"]:
        return {
            "needs_mapping": True,
            "columns": result["columns"],
            "mapping": result["mapping"],
            "errors": result["errors"],
        }

    rows = result["rows"]
    errors = result["errors"]

    if not rows:
        return {"inserted": 0, "skipped": 0, "errors": errors, "needs_mapping": False}

    # Group by dealer+month and replace existing data
    combos: set[tuple[str, str]] = {(r["dealer_id"], r["month"]) for r in rows}
    for did, month in combos:
        db.query(Transaction).filter_by(dealer_id=did, month=month).delete()
    db.commit()

    inserted = 0
    for row in rows:
        tx = Transaction(**row, source="upload")
        db.add(tx)
        inserted += 1
    db.commit()

    return {
        "inserted": inserted,
        "skipped": len(errors),
        "errors": errors,
        "needs_mapping": False,
    }


@router.post("/with-mapping")
async def upload_with_mapping(
    file: UploadFile = File(...),
    block_id: str = Form(""),
    block_name: str = Form(""),
    district_id: str = Form(""),
    district_name: str = Form(""),
    default_month: str = Form(""),
    default_dealer_id: str = Form(""),
    default_dealer_name: str = Form(""),
    col_card_number: str = Form(""),
    col_head_name: str = Form(""),
    col_collection_date: str = Form(""),
    col_dealer_id: str = Form(""),
    col_dealer_name: str = Form(""),
    col_block_name: str = Form(""),
    col_district_name: str = Form(""),
    col_month: str = Form(""),
    db: Session = Depends(get_db),
    _auth=Depends(require_auth),
):
    content = await file.read()
    mapping = {
        "card_number": col_card_number or None,
        "head_name": col_head_name or None,
        "collection_date": col_collection_date or None,
        "dealer_id": col_dealer_id or None,
        "dealer_name": col_dealer_name or None,
        "block_name": col_block_name or None,
        "district_name": col_district_name or None,
        "month": col_month or None,
    }
    result = parse_file(
        content=content,
        filename=file.filename or "file",
        block_id=block_id,
        block_name=block_name,
        district_id=district_id,
        district_name=district_name,
        default_month=default_month or None,
        default_dealer_id=default_dealer_id or None,
        default_dealer_name=default_dealer_name or None,
        column_mapping=mapping,
    )

    rows = result["rows"]
    errors = result["errors"]
    combos: set[tuple[str, str]] = {(r["dealer_id"], r["month"]) for r in rows}
    for did, month in combos:
        db.query(Transaction).filter_by(dealer_id=did, month=month).delete()
    db.commit()

    for row in rows:
        db.add(Transaction(**row, source="upload"))
    db.commit()

    return {"inserted": len(rows), "skipped": len(errors), "errors": errors, "needs_mapping": False}

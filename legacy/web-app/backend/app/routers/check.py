from __future__ import annotations

import io
import logging
from datetime import datetime

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ..auth import require_auth
from ..database import get_db
from ..models import Transaction
from ..schemas import CheckRequest
from ..services.checker import run_check

router = APIRouter(prefix="/api/check", tags=["check"])
logger = logging.getLogger(__name__)


@router.post("/run")
async def run_check_endpoint(
    body: CheckRequest,
    db: Session = Depends(get_db),
    _auth=Depends(require_auth),
):
    rows = db.query(Transaction).filter(
        Transaction.block_id == body.block_id
    ).all()

    if not rows:
        raise HTTPException(404, detail="No data found for this block. Upload data or fetch from portal first.")

    tx_list = [
        {
            "card_number": r.card_number,
            "head_name": r.head_name,
            "dealer_id": r.dealer_id,
            "block_id": r.block_id,
            "month": r.month,
            "collection_date": r.collection_date,
        }
        for r in rows
    ]

    result = run_check(
        transactions=tx_list,
        target_dealer_id=body.target_dealer_id,
        block_id=body.block_id,
        current_month=body.current_month,
        lookback_months=body.lookback_months,
    )
    return result


@router.post("/export/{list_name}")
async def export_list(
    list_name: str,
    body: CheckRequest,
    fmt: str = "csv",
    db: Session = Depends(get_db),
    _auth=Depends(require_auth),
):
    if list_name not in ("a", "b", "c", "all"):
        raise HTTPException(400, "list_name must be a, b, c or all")

    rows = db.query(Transaction).filter(Transaction.block_id == body.block_id).all()
    tx_list = [
        {"card_number": r.card_number, "head_name": r.head_name, "dealer_id": r.dealer_id,
         "block_id": r.block_id, "month": r.month, "collection_date": r.collection_date}
        for r in rows
    ]

    result = run_check(
        transactions=tx_list,
        target_dealer_id=body.target_dealer_id,
        block_id=body.block_id,
        current_month=body.current_month,
        lookback_months=body.lookback_months,
    )

    key_map = {"a": "list_a", "b": "list_b", "c": "list_c", "all": "all_rows"}
    data = result[key_map[list_name]]

    df = pd.DataFrame(data)
    if df.empty:
        df = pd.DataFrame(columns=["card_number", "head_name", "last_month_collected", "months_collected", "excluded_at", "exclusion_reason"])

    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    fname = f"list_{list_name}_{ts}"

    if fmt == "xlsx":
        buf = io.BytesIO()
        with pd.ExcelWriter(buf, engine="openpyxl") as writer:
            df.to_excel(writer, index=False, sheet_name=f"List {list_name.upper()}")
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f'attachment; filename="{fname}.xlsx"'},
        )
    else:
        buf = io.StringIO()
        df.to_csv(buf, index=False)
        buf.seek(0)
        return StreamingResponse(
            io.BytesIO(buf.getvalue().encode()),
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="{fname}.csv"'},
        )

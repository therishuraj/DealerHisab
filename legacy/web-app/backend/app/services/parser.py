from __future__ import annotations

"""
Parse uploaded CSV, XLSX, XLS and XML files into a standard row format.
Auto-detects column names; falls back to returning available columns for user mapping.
"""

import io
import logging
import re
from typing import Any

import pandas as pd

from ..schemas import normalise_card_number

logger = logging.getLogger(__name__)

# Candidate column name patterns (lower-stripped)
_CARD_PATTERNS = [r"rc\s*no", r"card\s*(no|num|number)", r"ration\s*card", r"rcno"]
_NAME_PATTERNS = [r"head\s*name", r"consumer\s*name", r"name", r"applicant"]
_DATE_PATTERNS = [r"collection\s*date", r"date\s*of\s*(collection|lifting)", r"\bdate\b", r"trans.*date"]
_DEALER_ID_PATTERNS = [r"dealer\s*(code|id|no|num)", r"fps\s*(id|no|code)", r"shop\s*(no|code|id)", r"fp\s*shop"]
_DEALER_NAME_PATTERNS = [r"dealer\s*name", r"fps\s*name", r"shop\s*name"]
_BLOCK_PATTERNS = [r"\bblock\b", r"\boffice\b", r"taluka", r"tehsil"]
_DISTRICT_PATTERNS = [r"\bdistrict\b", r"\bdistrict_?name\b", r"zilla"]
_MONTH_PATTERNS = [r"\bmonth\b", r"yr.*mo", r"month.*yr"]


def _match(col: str, patterns: list[str]) -> bool:
    c = col.lower().strip()
    return any(re.search(p, c) for p in patterns)


def _detect_mapping(columns: list[str]) -> dict[str, str | None]:
    mapping: dict[str, str | None] = {
        "card_number": None,
        "head_name": None,
        "collection_date": None,
        "dealer_id": None,
        "dealer_name": None,
        "block_name": None,
        "district_name": None,
        "month": None,
    }

    for col in columns:
        if mapping["card_number"] is None and _match(col, _CARD_PATTERNS):
            mapping["card_number"] = col
        elif mapping["head_name"] is None and _match(col, _NAME_PATTERNS):
            mapping["head_name"] = col
        elif mapping["collection_date"] is None and _match(col, _DATE_PATTERNS):
            mapping["collection_date"] = col
        elif mapping["dealer_id"] is None and _match(col, _DEALER_ID_PATTERNS):
            mapping["dealer_id"] = col
        elif mapping["dealer_name"] is None and _match(col, _DEALER_NAME_PATTERNS):
            mapping["dealer_name"] = col
        elif mapping["block_name"] is None and _match(col, _BLOCK_PATTERNS):
            mapping["block_name"] = col
        elif mapping["district_name"] is None and _match(col, _DISTRICT_PATTERNS):
            mapping["district_name"] = col
        elif mapping["month"] is None and _match(col, _MONTH_PATTERNS):
            mapping["month"] = col

    return mapping


def _infer_month(date_str: str | None, month_str: str | None) -> str | None:
    """Return YYYY-MM from either a date or a month string."""
    if month_str:
        s = str(month_str).strip()
        # Try YYYY-MM
        if re.match(r"^\d{4}-\d{2}$", s):
            return s
        # Try MM/YYYY or MM-YYYY
        m = re.match(r"^(\d{1,2})[/-](\d{4})$", s)
        if m:
            return f"{m.group(2)}-{int(m.group(1)):02d}"
        # Try YYYY-MM-DD (take first 7)
        if len(s) >= 7 and re.match(r"^\d{4}-\d{2}", s):
            return s[:7]

    if date_str:
        s = str(date_str).strip()
        for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%m/%d/%Y", "%Y/%m/%d"):
            try:
                from datetime import datetime
                dt = datetime.strptime(s[:10], fmt)
                return f"{dt.year:04d}-{dt.month:02d}"
            except (ValueError, TypeError):
                pass
        if re.match(r"^\d{4}-\d{2}", s):
            return s[:7]

    return None


def parse_file(
    content: bytes,
    filename: str,
    block_id: str = "",
    block_name: str = "",
    district_id: str = "",
    district_name: str = "",
    column_mapping: dict[str, str] | None = None,
    default_month: str | None = None,
    default_dealer_id: str | None = None,
    default_dealer_name: str | None = None,
) -> dict:
    """
    Parse an uploaded file.

    Returns:
        {
          "rows": [...],          # parsed rows
          "mapping": {...},       # detected column mapping
          "needs_mapping": bool,  # True if required columns missing
          "columns": [...],       # all available columns
          "errors": [...],        # row-level parse errors
        }
    """
    fname = filename.lower()
    try:
        if fname.endswith(".csv"):
            df = _read_csv(content)
        elif fname.endswith((".xlsx", ".xls")):
            df = _read_excel(content)
        elif fname.endswith(".xml"):
            df = _read_xml(content)
        else:
            return {"rows": [], "mapping": {}, "needs_mapping": False, "columns": [], "errors": [f"Unsupported file type: {filename}"]}
    except Exception as exc:
        return {"rows": [], "mapping": {}, "needs_mapping": False, "columns": [], "errors": [f"Could not read file: {exc}"]}

    if df.empty:
        return {"rows": [], "mapping": {}, "needs_mapping": False, "columns": list(df.columns), "errors": ["File is empty"]}

    columns = list(df.columns)
    mapping = column_mapping or _detect_mapping(columns)

    required = ["card_number", "head_name"]
    missing = [k for k in required if not mapping.get(k)]
    if missing:
        return {
            "rows": [],
            "mapping": mapping,
            "needs_mapping": True,
            "columns": columns,
            "errors": [f"Could not detect columns for: {', '.join(missing)}"],
        }

    rows = []
    errors = []
    for idx, raw in df.iterrows():
        def get(key: str) -> str:
            col = mapping.get(key)
            if col and col in raw.index:
                v = raw[col]
                return "" if pd.isna(v) else str(v).strip()
            return ""

        card = normalise_card_number(get("card_number"))
        if not card:
            errors.append(f"Row {idx + 2}: empty card number, skipped")
            continue

        name = get("head_name") or "Unknown"
        date_str = get("collection_date")
        month_raw = get("month")

        month = _infer_month(date_str or None, month_raw or None) or default_month
        if not month:
            errors.append(f"Row {idx + 2}: cannot determine month, skipped (card={card})")
            continue

        did = get("dealer_id") or default_dealer_id or ""
        dname = get("dealer_name") or default_dealer_name or ""
        bname = get("block_name") or block_name or ""
        distname = get("district_name") or district_name or ""

        rows.append({
            "card_number": card,
            "head_name": name,
            "dealer_id": did,
            "dealer_name": dname,
            "block_id": block_id,
            "block_name": bname,
            "district_id": district_id,
            "district_name": distname,
            "month": month,
            "collection_date": date_str[:10] if date_str else None,
        })

    return {
        "rows": rows,
        "mapping": mapping,
        "needs_mapping": False,
        "columns": columns,
        "errors": errors,
    }


def _read_csv(content: bytes) -> pd.DataFrame:
    for enc in ("utf-8", "utf-8-sig", "latin-1", "cp1252"):
        try:
            return pd.read_csv(io.BytesIO(content), encoding=enc, dtype=str, skip_blank_lines=True)
        except UnicodeDecodeError:
            continue
    raise ValueError("Cannot decode CSV")


def _read_excel(content: bytes) -> pd.DataFrame:
    return pd.read_excel(io.BytesIO(content), dtype=str)


def _read_xml(content: bytes) -> pd.DataFrame:
    try:
        return pd.read_xml(io.BytesIO(content), dtype=str)
    except Exception:
        # Try lxml
        from lxml import etree
        root = etree.fromstring(content)
        rows = []
        for child in root:
            row = {elem.tag: (elem.text or "") for elem in child}
            rows.append(row)
        return pd.DataFrame(rows, dtype=str)

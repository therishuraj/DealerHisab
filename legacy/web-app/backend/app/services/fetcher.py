from __future__ import annotations

import asyncio
import json
import logging
import re
from datetime import date, datetime, timezone
from typing import Any

import httpx
from sqlalchemy.orm import Session

from ..models import PortalCache, Transaction
from ..schemas import normalise_card_number


def _utcnow() -> datetime:
    """Naive UTC time (replaces deprecated datetime.utcnow)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)

logger = logging.getLogger(__name__)

# Confirmed base URL and endpoints (source: HAR + user-provided real request body)
PORTAL_BASE = "http://epos.bihar.gov.in/Epos_Spring"
ENDPOINT_DISTRICTS = "/Common/getDistrict"   # GET, returns HTML <option> tags
ENDPOINT_OFFICE = "/api/DetailedTrans/office"  # POST JSON
ENDPOINT_FPS = "/api/DetailedTrans/fps"        # POST JSON
ENDPOINT_RC = "/api/DetailedTrans/Rc"          # POST JSON

REQUEST_DELAY = 1.1   # seconds between requests (portal rate limit)
MAX_RETRIES = 3
PORTAL_TIMEOUT = 45.0  # DB may be slow on Indian IPs


# ── Helpers ───────────────────────────────────────────────────────────────────

def _month_to_date(month: str) -> str:
    """Convert 'YYYY-MM' to 'YYYY-MM-01' for use in portal date fields."""
    return f"{month}-01"


def _month_to_last_day(month: str) -> str:
    """Convert 'YYYY-MM' to the last calendar day of that month."""
    import calendar
    year_int, month_int = _month_parts(month)
    last = calendar.monthrange(year_int, month_int)[1]
    return f"{month}-{last:02d}"


def _month_parts(month: str) -> tuple[int, int]:
    """Return (year, month_int) from 'YYYY-MM'."""
    y, m = month.split("-")
    return int(y), int(m)


def _make_client() -> httpx.AsyncClient:
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept": "application/json, text/html, */*",
        "Content-Type": "application/json",
        "Referer": "http://epos.bihar.gov.in/",
        "Origin": "http://epos.bihar.gov.in",
    }
    return httpx.AsyncClient(
        base_url=PORTAL_BASE,
        headers=headers,
        timeout=PORTAL_TIMEOUT,
        follow_redirects=True,
    )


async def _post_with_retry(client: httpx.AsyncClient, url: str, body: dict) -> httpx.Response:
    delay = 2.0
    last_exc: Exception | None = None
    for attempt in range(MAX_RETRIES):
        try:
            resp = await client.post(url, json=body)
            logger.debug("POST %s %s → %s", url, body, resp.status_code)
            if resp.status_code in (200, 204):
                return resp
            if resp.status_code == 500:
                # 500 often means wrong field names — don't retry
                logger.error("POST %s got 500: %s", url, resp.text[:300])
                raise httpx.HTTPStatusError(f"500 on {url}", request=resp.request, response=resp)
            resp.raise_for_status()
            return resp
        except (httpx.ReadTimeout, httpx.ConnectTimeout) as exc:
            last_exc = exc
            if attempt < MAX_RETRIES - 1:
                logger.warning("Timeout (attempt %d) POST %s — retrying in %.1fs", attempt + 1, url, delay)
                await asyncio.sleep(delay)
                delay = min(delay * 2, 60)
            continue
        except httpx.HTTPStatusError:
            raise
        except Exception as exc:
            last_exc = exc
            if attempt == MAX_RETRIES - 1:
                raise
            logger.warning("Request error (attempt %d): %s — retrying", attempt + 1, exc)
            await asyncio.sleep(delay)
            delay = min(delay * 2, 60)
    raise last_exc or RuntimeError(f"Failed after {MAX_RETRIES} attempts")


# ── Cache helpers ─────────────────────────────────────────────────────────────

def _get_cache(db: Session, key: str) -> Any | None:
    row = db.query(PortalCache).filter_by(cache_key=key).first()
    if row:
        return json.loads(row.data)
    return None


def _set_cache(db: Session, key: str, data: Any) -> None:
    row = db.query(PortalCache).filter_by(cache_key=key).first()
    if row:
        row.data = json.dumps(data, ensure_ascii=False)
        row.cached_at = _utcnow()
    else:
        row = PortalCache(cache_key=key, data=json.dumps(data, ensure_ascii=False))
        db.add(row)
    db.commit()


# ── Public API ────────────────────────────────────────────────────────────────

async def fetch_districts(db: Session, session_cookie: str | None = None) -> list[dict]:
    cached = _get_cache(db, "districts")
    if cached:
        return cached
    result = await _fetch_districts_from_portal()
    if result:
        _set_cache(db, "districts", result)
    return result


async def fetch_blocks(
    db: Session,
    district_id: str,
    session_cookie: str | None = None,
    month: str | None = None,
) -> list[dict]:
    cache_key = f"blocks:{district_id}"
    cached = _get_cache(db, cache_key)
    if cached:
        return cached
    result = await _fetch_blocks_from_portal(district_id, month)
    if result:
        _set_cache(db, cache_key, result)
    return result


async def fetch_dealers(
    db: Session,
    district_id: str,
    block_id: str,
    session_cookie: str | None = None,
    month: str | None = None,
) -> list[dict]:
    """Fetch dealers for a district+block (afsoCode).

    district_id = distCode  e.g. "223"
    block_id    = afsoCode  e.g. "01328"
    """
    cache_key = f"dealers:{district_id}:{block_id}"
    cached = _get_cache(db, cache_key)
    if cached:
        return cached
    result = await _fetch_dealers_from_portal(district_id, block_id, month)
    if result:
        _set_cache(db, cache_key, result)
    return result


async def fetch_dealer_month(
    db: Session,
    district_id: str,
    block_id: str,
    block_name: str,
    district_name: str,
    dealer_id: str,  # = fpsId (12-digit internal ID)
    dealer_name: str,
    month: str,      # YYYY-MM
    session_cookie: str | None = None,
    force_refresh: bool = False,
) -> int:
    """Fetch and store transactions for a dealer/month. Returns row count."""
    if not force_refresh:
        existing = db.query(Transaction).filter_by(dealer_id=dealer_id, month=month).count()
        if existing > 0:
            logger.info("Skipping %s/%s — cached (%d rows)", dealer_id, month, existing)
            return existing

    rows = await _fetch_transactions_from_portal(
        district_id=district_id,
        block_id=block_id,
        dealer_id=dealer_id,
        month=month,
    )

    if force_refresh:
        db.query(Transaction).filter_by(dealer_id=dealer_id, month=month).delete()
        db.commit()

    for row in rows:
        # Real portal field names confirmed from live response:
        #   existing_rc_number = ration card number
        #   login_time         = collection date (YYYY-MM-DD)
        #   trans_status       = "F" (fulfilled)
        #   scheme_short_name  = "PHH" or "AAY"
        # (no beneficiary name in this endpoint)
        card = normalise_card_number(str(row.get("existing_rc_number") or row.get("rcNo") or row.get("card_number", "")))
        if not card:
            continue
        tx = Transaction(
            card_number=card,
            head_name=str(row.get("beneficiary_name") or row.get("headName") or row.get("head_name", "")).strip(),
            dealer_id=dealer_id,
            dealer_name=dealer_name,
            block_id=block_id,
            block_name=block_name,
            district_id=district_id,
            district_name=district_name,
            month=month,
            collection_date=row.get("login_time") or row.get("collectionDate") or row.get("collection_date"),
            source="portal",
        )
        db.add(tx)
    db.commit()
    logger.info("Stored %d rows for dealer=%s month=%s", len(rows), dealer_id, month)
    return len(rows)


# ── Portal API calls ──────────────────────────────────────────────────────────

async def _fetch_districts_from_portal() -> list[dict]:
    """
    GET /Common/getDistrict?dist_code=
    Returns HTML <option value='223'>KHAGARIA</option> elements.
    """
    try:
        async with _make_client() as client:
            await asyncio.sleep(REQUEST_DELAY)
            resp = await client.get(ENDPOINT_DISTRICTS, params={"dist_code": ""}, timeout=20.0)
            logger.debug("GET districts → %s: %s", resp.status_code, resp.text[:500])
            if resp.status_code == 200:
                return _parse_html_options(resp.text)
    except Exception as exc:
        logger.warning("District fetch failed: %s", exc)
    return []


def _parse_html_options(html: str) -> list[dict]:
    """Parse <option value='X'>Name</option> from portal HTML response."""
    results = []
    for m in re.finditer(r"<option[^>]+value=['\"]?([^'\">\s]+)['\"]?[^>]*>([^<]+)</option>", html, re.I):
        val = m.group(1).strip()
        name = m.group(2).strip()
        if val and val != "" and name.lower() not in ("--select--", "select", ""):
            results.append({"id": val, "name": name})
    return results


async def _fetch_blocks_from_portal(district_id: str, month: str | None) -> list[dict]:
    """
    POST /api/DetailedTrans/office
    Body: {"distCode": "223", "date": "YYYY-MM-01", "month": 11, "year": 2026}
    Returns list of blocks/offices (afso_code + afso_name_en).
    """
    if month:
        dt = _month_to_date(month)
        year_int, month_int = _month_parts(month)
    else:
        today = date.today()
        dt = today.isoformat()
        year_int, month_int = today.year, today.month
    body = {"distCode": district_id, "date": dt, "month": month_int, "year": year_int}
    try:
        async with _make_client() as client:
            await asyncio.sleep(REQUEST_DELAY)
            resp = await _post_with_retry(client, ENDPOINT_OFFICE, body)
            data = resp.json()
            logger.debug("office raw response: %s", str(data)[:800])
            return _normalise_block_list(data)
    except Exception as exc:
        logger.warning("Block fetch failed for district=%s: %s", district_id, exc)
    return []


def _normalise_block_list(raw: Any) -> list[dict]:
    """Normalise whatever the office endpoint returns into [{id, name}].

    Live response fields: afso_code, afso_name_en, total_cards, ...
    """
    items = raw if isinstance(raw, list) else (raw.get("data") or raw.get("offices") or [] if isinstance(raw, dict) else [])
    result = []
    for item in items:
        if not isinstance(item, dict):
            continue
        aid = (
            item.get("afso_code") or item.get("afsoCode") or item.get("officeCode")
            or item.get("blockCode") or item.get("code") or item.get("id", "")
        )
        name = (
            item.get("afso_name_en") or item.get("afsoName") or item.get("officeName")
            or item.get("blockName") or item.get("name", "")
        )
        if str(aid).strip():
            result.append({"id": str(aid).strip(), "name": str(name).strip(), "_raw": item})
    return result


async def _fetch_dealers_from_portal(
    district_id: str,
    block_id: str,  # = afsoCode
    month: str | None,
) -> list[dict]:
    """
    POST /api/DetailedTrans/fps
    Body: {"distCode": "223", "afsoCode": "01328", "date": "YYYY-MM-01", "month": 11, "year": 2026}
    Returns list of FPS dealers (fps_id + del_name).
    """
    if month:
        dt = _month_to_date(month)
        year_int, month_int = _month_parts(month)
    else:
        today = date.today()
        dt = today.isoformat()
        year_int, month_int = today.year, today.month
    body = {"distCode": district_id, "afsoCode": block_id, "date": dt, "month": month_int, "year": year_int}
    try:
        async with _make_client() as client:
            await asyncio.sleep(REQUEST_DELAY)
            resp = await _post_with_retry(client, ENDPOINT_FPS, body)
            data = resp.json()
            logger.debug("fps raw response: %s", str(data)[:800])
            return _normalise_dealer_list(data)
    except Exception as exc:
        logger.warning("Dealer fetch failed for district=%s block=%s: %s", district_id, block_id, exc)
    return []


def _normalise_dealer_list(raw: Any) -> list[dict]:
    """Normalise whatever the fps endpoint returns into [{id, name, fps_code, total_cards}].

    Live response fields: fps_id, del_name, dist_code, afso_code, total_cards, avail_cards, ...
    """
    items = raw if isinstance(raw, list) else (raw.get("data") or raw.get("fps") or raw.get("dealers") or [] if isinstance(raw, dict) else [])
    result = []
    for item in items:
        if not isinstance(item, dict):
            continue
        # fps_id = 12-digit internal ID used in the Rc endpoint
        fps_id = item.get("fps_id") or item.get("fpsId") or item.get("id", "")
        # fps_code = shop number (display only, not used for Rc calls)
        fps_code = item.get("fps_code") or item.get("fpsCode") or item.get("shopNo") or ""
        # del_name = dealer name in live response
        name = item.get("del_name") or item.get("fpsName") or item.get("fps_name") or item.get("dealerName") or item.get("name", "")
        total_cards = item.get("total_cards") or item.get("totalCards") or 0
        if str(fps_id).strip():
            result.append({
                "id": str(fps_id).strip(),
                "fps_code": str(fps_code).strip(),
                "name": str(name).strip(),
                "total_cards": total_cards,
                "_raw": item,
            })
    return result


async def _fetch_transactions_from_portal(
    district_id: str,
    block_id: str,
    dealer_id: str,  # = fpsId (12-digit internal ID)
    month: str,      # YYYY-MM
) -> list[dict]:
    """
    POST /api/DetailedTrans/Rc
    Confirmed body: {"date": "2026-11-29", "distCode": "223", "afsoCode": "01328", "fpsId": "122300000001"}
    Returns list of ration card transactions.
    """
    dt = _month_to_last_day(month)
    body = {
        "date": dt,
        "distCode": district_id,
        "afsoCode": block_id,
        "fpsId": dealer_id,
    }
    try:
        async with _make_client() as client:
            await asyncio.sleep(REQUEST_DELAY)
            resp = await _post_with_retry(client, ENDPOINT_RC, body)
            if resp.status_code == 204:
                logger.info("No data for dealer=%s month=%s", dealer_id, month)
                return []
            data = resp.json()
            logger.debug("Rc raw response (first 1000 chars): %s", str(data)[:1000])
            return _normalise_transaction_list(data)
    except Exception as exc:
        logger.warning("Transaction fetch failed dealer=%s month=%s: %s", dealer_id, month, exc)
        return []


def _normalise_transaction_list(raw: Any) -> list[dict]:
    """Normalise whatever the Rc endpoint returns into a flat list of dicts."""
    # Portal returns either a bare list or a wrapper dict
    if isinstance(raw, list):
        items = raw
    elif isinstance(raw, dict):
        # {"message": "No data available...", "status": 204}
        if raw.get("status") == 204 or "no data" in str(raw.get("message", "")).lower():
            return []
        items = raw.get("data") or raw.get("transactions") or raw.get("rcList") or []
    else:
        return []

    result = []
    for item in items:
        if isinstance(item, dict):
            result.append(item)
    return result

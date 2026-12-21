"""
Portal fetch layer for DealerHisab.

Confirmed Bihar ePoS portal endpoints:
  POST /api/DetailedTrans/office  → blocks in a district
  POST /api/DetailedTrans/fps     → all dealers in a block
  POST /api/DetailedTrans/Rc      → collected transactions for one FPS+month
  GET  /api/fps/entitlement       → PHH/AAY card count for one FPS

FPS-ID discovery:
  Bihar fps_ids follow: "1" + distCode(3 digits) + rest
  e.g. "122300000001" → distCode = "223"
  To find afsoCode we scan blocks for that district until we find the fps_id.
  Result cached in dealer_cache forever.
"""
from __future__ import annotations

import asyncio
import calendar
import logging
from datetime import date, datetime
from typing import Any

import httpx
from sqlalchemy.orm import Session

from .config import settings
from .models import DealerCache, EntitlementCache, TransactionCache

logger = logging.getLogger(__name__)

PORTAL = settings.PORTAL_BASE
_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    "Accept": "application/json, */*",
    "Content-Type": "application/json",
    "Origin": "https://epos.bihar.gov.in",
    "Referer": "https://epos.bihar.gov.in/",
}
_DELAY = 0.5   # seconds between portal requests
_TIMEOUT = settings.PORTAL_TIMEOUT


# ── Low-level HTTP ────────────────────────────────────────────────────────────

def _client() -> httpx.AsyncClient:
    return httpx.AsyncClient(base_url=PORTAL, headers=_HEADERS, timeout=_TIMEOUT, follow_redirects=True)


async def _get(client: httpx.AsyncClient, path: str, params: dict) -> Any:
    r = await client.get(path, params=params)
    r.raise_for_status()
    return r.json()


async def _post(client: httpx.AsyncClient, path: str, body: dict) -> Any:
    r = await client.post(path, json=body)
    if r.status_code == 500:
        raise httpx.HTTPStatusError(f"Portal 500 on {path}", request=r.request, response=r)
    r.raise_for_status()
    return r.json()


# ── Date helpers ──────────────────────────────────────────────────────────────

def _last_day(month: int, year: int) -> str:
    last = calendar.monthrange(year, month)[1]
    return f"{year}-{month:02d}-{last:02d}"


def _first_day(month: int, year: int) -> str:
    return f"{year}-{month:02d}-01"


# ── Bihar fps_id → distCode ───────────────────────────────────────────────────

def extract_dist_code(fps_id: str) -> str | None:
    """Bihar fps_ids: '1' + distCode(3) + rest  e.g. '122300000001' → '223'"""
    if fps_id and len(fps_id) >= 4 and fps_id[0] == "1":
        return fps_id[1:4]
    return None


# ── Block list ────────────────────────────────────────────────────────────────

async def _fetch_blocks(dist_code: str, month: int, year: int) -> list[dict]:
    dt = _first_day(month, year)
    async with _client() as c:
        data = await _post(c, "/api/DetailedTrans/office",
                           {"distCode": dist_code, "date": dt, "month": month, "year": year})
    rows = data.get("data") or []
    return [
        {"afso_code": r["afso_code"], "afso_name": r.get("afso_name_en", "")}
        for r in rows if r.get("afso_code")
    ]


# ── Dealer list for a block ───────────────────────────────────────────────────

async def _fetch_fps_in_block(dist_code: str, afso_code: str, month: int, year: int) -> list[dict]:
    dt = _last_day(month, year)
    async with _client() as c:
        data = await _post(c, "/api/DetailedTrans/fps",
                           {"distCode": dist_code, "afsoCode": afso_code,
                            "date": dt, "month": month, "year": year})
    rows = data.get("data") or []
    result = []
    for r in rows:
        if r.get("fps_id"):
            result.append({
                "fps_id":      r["fps_id"],
                "del_name":    r.get("del_name", ""),
                "dist_code":   r.get("dist_code", dist_code),
                "dist_name":   r.get("dist_name", ""),
                "afso_code":   r.get("afso_code", afso_code),
                "afso_name":   r.get("afso_name_en", ""),
                "total_cards": r.get("total_cards", 0),
            })
    return result


# ── Entitlement (PHH/AAY counts) ─────────────────────────────────────────────

async def _fetch_entitlement(fps_id: str, dist_code: str, afso_code: str,
                              month: int, year: int) -> list[dict]:
    async with _client() as c:
        data = await _get(c, "/api/fps/entitlement",
                          {"fpsId": fps_id, "month": month, "year": year})
    rows = data if isinstance(data, list) else (data.get("data") or [])
    return [
        {
            "scheme_name": r.get("scheme_name", ""),
            "cards":  int(r.get("cards", 0)),
            "wheat":  float(r.get("wheat", 0)),
            "rice":   float(r.get("rice", 0)),
        }
        for r in rows if r.get("scheme_name")
    ]


# ── Transactions (Rc) ─────────────────────────────────────────────────────────

async def _fetch_rc(fps_id: str, dist_code: str, afso_code: str,
                    month: int, year: int) -> list[dict]:
    dt = _last_day(month, year)
    async with _client() as c:
        data = await _post(c, "/api/DetailedTrans/Rc",
                           {"distCode": dist_code, "afsoCode": afso_code,
                            "fpsId": fps_id, "date": dt})
    if isinstance(data, dict):
        if data.get("status") == 204:
            return []
        rows = data.get("data") or []
    else:
        rows = data or []

    result = []
    for r in rows:
        card = str(r.get("existing_rc_number") or "").strip()
        if card:
            port_check = str(r.get("port_check") or "Self").strip()
            result.append({
                "card_number":     card,
                "collection_date": str(r.get("login_time") or ""),
                "scheme":          str(r.get("scheme_short_name") or ""),
                "txn_id":          str(r.get("txn_id") or ""),
                "is_portability":  0 if port_check.lower() == "self" else 1,
            })
    return result


# ── Discovery: fps_id → distCode + afsoCode ───────────────────────────────────

async def _scan_block(fps_id: str, dist_code: str, block: dict,
                      month: int, year: int) -> dict | None:
    """Fetch FPS list for one block and return dealer info if fps_id found."""
    afso_code = block["afso_code"]
    try:
        dealers = await _fetch_fps_in_block(dist_code, afso_code, month, year)
    except Exception as exc:
        logger.debug("fps fetch failed for %s/%s: %s", dist_code, afso_code, exc)
        return None
    for d in dealers:
        if d["fps_id"] == fps_id:
            return {"dealer": d, "afso_code": afso_code, "afso_name": block.get("afso_name", "")}
    return None


async def discover_dealer(fps_id: str, db: Session) -> dict | None:
    """
    Given only fps_id:
    1. Extract distCode from fps_id prefix.
    2. Get blocks for that district.
    3. Scan blocks in parallel (batch of 5) until fps_id is found.
    4. Fetch entitlement and store in dealer_cache.
    Returns dealer dict or None if not found.
    """
    row = db.query(DealerCache).filter_by(fps_id=fps_id).first()
    if row:
        return _dealer_row_to_dict(row)

    dist_code = extract_dist_code(fps_id)
    if not dist_code:
        logger.warning("Cannot extract distCode from fps_id %s", fps_id)
        return None

    today = date.today()
    month, year = today.month, today.year

    logger.info("Discovering dealer %s (distCode=%s) ...", fps_id, dist_code)
    try:
        blocks = await _fetch_blocks(dist_code, month, year)
    except Exception as exc:
        logger.error("Block fetch failed for distCode=%s: %s", dist_code, exc)
        return None

    if not blocks:
        logger.warning("No blocks found for distCode=%s", dist_code)
        return None

    # Scan blocks in parallel batches of 5
    BATCH = 5
    hit = None
    for i in range(0, len(blocks), BATCH):
        batch = blocks[i:i + BATCH]
        tasks = [_scan_block(fps_id, dist_code, b, month, year) for b in batch]
        results = await asyncio.gather(*tasks, return_exceptions=True)
        for r in results:
            if isinstance(r, dict):
                hit = r
                break
        if hit:
            break
        # small courtesy pause between batches
        if i + BATCH < len(blocks):
            await asyncio.sleep(0.3)

    if not hit:
        logger.warning("fps_id %s not found in distCode %s", fps_id, dist_code)
        return None

    d = hit["dealer"]
    afso_code = hit["afso_code"]

    phh = aay = 0
    try:
        ents = await _fetch_entitlement(fps_id, dist_code, afso_code, month, year)
        for e in ents:
            if e["scheme_name"].upper() == "PHH":
                phh = e["cards"]
            elif e["scheme_name"].upper() == "AAY":
                aay = e["cards"]
    except Exception:
        pass

    cached = DealerCache(
        fps_id=fps_id,
        state="bihar",
        dist_code=dist_code,
        dist_name=d.get("dist_name", ""),
        afso_code=afso_code,
        afso_name=d.get("afso_name", hit.get("afso_name", "")),
        del_name=d.get("del_name", ""),
        total_cards=d.get("total_cards", phh + aay),
        phh_cards=phh,
        aay_cards=aay,
    )
    db.add(cached)
    db.commit()
    db.refresh(cached)
    logger.info("Cached dealer %s = %s", fps_id, cached.del_name)
    return _dealer_row_to_dict(cached)


async def prefetch_recent_months(db: Session, fps_id: str, num_months: int = 3) -> None:
    """
    Background prefetch: load the last N months of transactions + entitlement.
    Called after discovery so the dashboard loads fast.
    """
    today = date.today()
    m, y = today.month, today.year
    for _ in range(num_months):
        try:
            await ensure_entitlement(db, fps_id, m, y)
            await ensure_transactions(db, fps_id, m, y)
        except Exception as exc:
            logger.debug("prefetch failed %s %d/%d: %s", fps_id, m, y, exc)
        m -= 1
        if m == 0:
            m = 12
            y -= 1
        await asyncio.sleep(0.5)


def _dealer_row_to_dict(row: DealerCache) -> dict:
    return {
        "fps_id":      row.fps_id,
        "del_name":    row.del_name,
        "dist_code":   row.dist_code,
        "dist_name":   row.dist_name,
        "afso_code":   row.afso_code,
        "afso_name":   row.afso_name,
        "total_cards": row.total_cards,
        "phh_cards":   row.phh_cards,
        "aay_cards":   row.aay_cards,
        "state":       row.state,
        "fetched_at":  row.fetched_at.isoformat() if row.fetched_at else None,
    }


# ── Ensure transactions cached ────────────────────────────────────────────────

async def ensure_transactions(db: Session, fps_id: str, month: int, year: int,
                               force: bool = False) -> int:
    """
    Ensure transaction_cache has data for fps_id+month+year.
    Returns count of records.
    force=True: fetch-first, then atomically replace (never deletes before a successful fetch).
    """
    if not force:
        count = db.query(TransactionCache).filter_by(
            fps_id=fps_id, month=month, year=year
        ).count()
        if count > 0:
            logger.debug("tx cache hit fps=%s %d/%d count=%d", fps_id, month, year, count)
            return count

    dealer = db.query(DealerCache).filter_by(fps_id=fps_id).first()
    if not dealer:
        logger.warning("No dealer cache for fps_id=%s — run discover first", fps_id)
        return 0

    try:
        rows = await _fetch_rc(fps_id, dealer.dist_code, dealer.afso_code, month, year)
    except Exception as exc:
        logger.error("Rc fetch failed for %s %d/%d: %s", fps_id, month, year, exc)
        # On force, preserve existing cache; on initial fetch return 0
        return db.query(TransactionCache).filter_by(fps_id=fps_id, month=month, year=year).count()

    # Keep transactions from the queried month AND the next calendar month.
    # Bihar distributions sometimes extend into the next month (e.g. Nov → Dec 3).
    next_month = month + 1
    next_year = year
    if next_month > 12:
        next_month = 1
        next_year = year + 1
    month_prefix = f"{year}-{month:02d}-"
    next_prefix  = f"{next_year}-{next_month:02d}-"
    rows = [
        r for r in rows
        if str(r.get("collection_date", "")).startswith(month_prefix)
        or str(r.get("collection_date", "")).startswith(next_prefix)
    ]

    if force:
        # Atomic replace: delete only after a successful portal fetch
        db.query(TransactionCache).filter_by(fps_id=fps_id, month=month, year=year).delete()
        db.commit()

    # Deduplicate by card_number — portal sometimes returns the same card twice
    seen: set[str] = set()
    deduped = []
    for r in rows:
        if r["card_number"] not in seen:
            seen.add(r["card_number"])
            deduped.append(r)

    for r in deduped:
        try:
            with db.begin_nested():  # savepoint — failure rolls back only this row
                db.add(TransactionCache(
                    fps_id=fps_id,
                    month=month,
                    year=year,
                    card_number=r["card_number"],
                    collection_date=r["collection_date"],
                    scheme=r["scheme"],
                    txn_id=r["txn_id"],
                    is_portability=r.get("is_portability", 0),
                ))
        except Exception:
            pass  # skip conflicting row, rest are unaffected

    db.commit()
    return db.query(TransactionCache).filter_by(fps_id=fps_id, month=month, year=year).count()


async def ensure_entitlement(db: Session, fps_id: str, month: int, year: int) -> None:
    """Cache entitlement (PHH/AAY counts) for fps_id+month+year."""
    exists = db.query(EntitlementCache).filter_by(
        fps_id=fps_id, month=month, year=year
    ).count()
    if exists:
        return

    dealer = db.query(DealerCache).filter_by(fps_id=fps_id).first()
    if not dealer:
        return

    try:
        rows = await _fetch_entitlement(fps_id, dealer.dist_code, dealer.afso_code, month, year)
    except Exception as exc:
        logger.warning("Entitlement fetch failed for %s: %s", fps_id, exc)
        return

    for r in rows:
        ent = EntitlementCache(
            fps_id=fps_id,
            month=month,
            year=year,
            scheme_name=r["scheme_name"],
            cards=r["cards"],
            wheat=r["wheat"],
            rice=r["rice"],
        )
        try:
            db.add(ent)
            db.flush()
        except Exception:
            db.rollback()

    db.commit()

    # Also update dealer total_cards from entitlement if 0
    if dealer.total_cards == 0:
        phh = sum(r["cards"] for r in rows if r["scheme_name"].upper() == "PHH")
        aay = sum(r["cards"] for r in rows if r["scheme_name"].upper() == "AAY")
        dealer.phh_cards = phh
        dealer.aay_cards = aay
        dealer.total_cards = phh + aay
        db.commit()

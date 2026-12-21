from __future__ import annotations
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger

from .config import settings
from .database import init_db, SessionLocal
from .routers import public, internal, data

logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")

scheduler = AsyncIOScheduler()


async def _nightly_refresh() -> None:
    """
    Nightly job (~2am): re-fetch current month transactions for all cached FPS IDs.
    Runs with force=True so stale cache is atomically replaced.
    """
    from datetime import date
    from .fetcher import ensure_transactions, ensure_entitlement
    from .models import DealerCache

    today = date.today()
    db = SessionLocal()
    try:
        fps_ids = [r.fps_id for r in db.query(DealerCache).all()]
    finally:
        db.close()

    logger.info("Nightly refresh: %d FPS IDs", len(fps_ids))
    for fps_id in fps_ids:
        db = SessionLocal()
        try:
            await ensure_transactions(db, fps_id, today.month, today.year, force=True)
            await ensure_entitlement(db, fps_id, today.month, today.year)
        except Exception as exc:
            logger.warning("Nightly refresh failed for %s: %s", fps_id, exc)
        finally:
            db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    logger.info("DealerHisab backend started on port %d", settings.PORT)

    # Schedule nightly refresh at 2:07am (off-hour to avoid thundering herd)
    scheduler.add_job(_nightly_refresh, CronTrigger(hour=2, minute=7))
    scheduler.start()
    logger.info("Nightly scheduler started")

    yield

    scheduler.shutdown(wait=False)
    logger.info("Scheduler stopped")


app = FastAPI(title="DealerHisab API", version="1.0.0", docs_url="/docs", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(public.router)
app.include_router(internal.router)
app.include_router(data.router)


@app.get("/health")
def health():
    return {"status": "ok"}

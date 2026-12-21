from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .config import settings
from .database import init_db
from .routers import auth, check, portal, settings as settings_router, upload

logging.basicConfig(
    level=getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO),
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    logger.info("Ration Dealer app started")
    yield
    logger.info("Ration Dealer app stopped")


app = FastAPI(
    title="Ration Dealer Check",
    description="Authorised monitoring tool for Bihar PDS ration collection data",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url=None,
)

# Review item #8: only origins listed in CORS_ORIGINS may call the API from a
# browser. The app serves its own page, so the default list is empty.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(auth.router)
app.include_router(portal.router)
app.include_router(upload.router)
app.include_router(check.router)
app.include_router(settings_router.router)


@app.get("/healthz")
async def healthz():
    return {"status": "ok"}


# Serve frontend
FRONTEND_DIR = Path(__file__).parent.parent.parent / "frontend"
if FRONTEND_DIR.exists():
    static_dir = FRONTEND_DIR / "static"
    if static_dir.exists() and any(static_dir.iterdir()):
        app.mount("/static", StaticFiles(directory=str(static_dir)), name="static")

    @app.get("/")
    @app.get("/{path:path}")
    async def serve_frontend(path: str = ""):
        index = FRONTEND_DIR / "index.html"
        if index.exists():
            return FileResponse(str(index))
        return {"message": "Frontend not found"}
else:
    @app.get("/")
    async def root():
        return {"message": "Ration Dealer API running. Frontend not found."}

from __future__ import annotations

import asyncio
import json
import logging
from datetime import datetime
from typing import Any

from sqlalchemy.orm import Session

from .database import SessionLocal
from .models import FetchJob

logger = logging.getLogger(__name__)

_current_job: dict[str, Any] = {}
_job_task: asyncio.Task | None = None


async def _run_fetch(job_id: int, tasks: list[dict], session_cookie: str | None, force_refresh: bool):
    from .services.fetcher import fetch_dealer_month

    db: Session = SessionLocal()
    try:
        job = db.get(FetchJob, job_id)
        if not job:
            return
        job.status = "running"
        db.commit()

        errors: list[str] = []
        for i, task in enumerate(tasks):
            try:
                await fetch_dealer_month(
                    db=db,
                    district_id=task["district_id"],
                    block_id=task["block_id"],
                    block_name=task.get("block_name", ""),
                    district_name=task.get("district_name", ""),
                    dealer_id=task["dealer_id"],
                    dealer_name=task.get("dealer_name", ""),
                    month=task["month"],
                    session_cookie=session_cookie,
                    force_refresh=force_refresh,
                )
            except Exception as exc:
                msg = f"dealer={task['dealer_id']} month={task['month']}: {exc}"
                logger.warning("Fetch error: %s", msg)
                errors.append(msg)

            job.completed_tasks = i + 1
            job.errors = json.dumps(errors)
            db.commit()

        job.status = "done" if not errors else "done_with_errors"
        job.errors = json.dumps(errors)
        db.commit()
    except Exception as exc:
        logger.exception("Job %s failed: %s", job_id, exc)
        job = db.get(FetchJob, job_id)
        if job:
            job.status = "failed"
            job.errors = json.dumps([str(exc)])
            db.commit()
    finally:
        db.close()


def start_fetch_job(tasks: list[dict], session_cookie: str | None, force_refresh: bool) -> int:
    global _job_task

    db = SessionLocal()
    try:
        job = FetchJob(total_tasks=len(tasks), status="pending")
        db.add(job)
        db.commit()
        db.refresh(job)
        job_id = job.id
    finally:
        db.close()

    loop = asyncio.get_event_loop()
    _job_task = loop.create_task(
        _run_fetch(job_id, tasks, session_cookie, force_refresh)
    )
    return job_id


def get_job_status(job_id: int) -> dict | None:
    db = SessionLocal()
    try:
        job = db.get(FetchJob, job_id)
        if not job:
            return None
        return {
            "id": job.id,
            "status": job.status,
            "total_tasks": job.total_tasks,
            "completed_tasks": job.completed_tasks,
            "errors": json.loads(job.errors or "[]"),
            "created_at": job.created_at.isoformat(),
        }
    finally:
        db.close()

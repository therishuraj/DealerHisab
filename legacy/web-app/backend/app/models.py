from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, Index, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from .database import Base


class Transaction(Base):
    """One row = one cardholder's collection event from the portal or upload."""
    __tablename__ = "transactions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    card_number: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    head_name: Mapped[str] = mapped_column(String(200), nullable=False)
    dealer_id: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    dealer_name: Mapped[str] = mapped_column(String(200), nullable=False)
    block_id: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    block_name: Mapped[str] = mapped_column(String(200), nullable=False)
    district_id: Mapped[str] = mapped_column(String(50), nullable=False)
    district_name: Mapped[str] = mapped_column(String(200), nullable=False)
    month: Mapped[str] = mapped_column(String(7), nullable=False, index=True)  # YYYY-MM
    collection_date: Mapped[str | None] = mapped_column(String(10), nullable=True)  # YYYY-MM-DD
    source: Mapped[str] = mapped_column(String(20), nullable=False, default="upload")  # upload|portal
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    __table_args__ = (
        Index("ix_tx_dealer_month", "dealer_id", "month"),
        Index("ix_tx_card_month", "card_number", "month"),
    )


class AppSetting(Base):
    """Key-value settings store."""
    __tablename__ = "settings"

    key: Mapped[str] = mapped_column(String(100), primary_key=True)
    value: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now())


class FetchJob(Base):
    """Background fetch job tracking."""
    __tablename__ = "fetch_jobs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending")  # pending|running|done|failed
    total_tasks: Mapped[int] = mapped_column(Integer, default=0)
    completed_tasks: Mapped[int] = mapped_column(Integer, default=0)
    errors: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now())


class PortalCache(Base):
    """Cached portal API responses (districts, blocks, dealers)."""
    __tablename__ = "portal_cache"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    cache_key: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)
    data: Mapped[str] = mapped_column(Text, nullable=False)
    cached_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

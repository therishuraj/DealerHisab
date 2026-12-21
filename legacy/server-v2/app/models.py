from __future__ import annotations
from datetime import datetime, timezone
from sqlalchemy import Column, String, Integer, DateTime, Float, Text, UniqueConstraint
from .database import Base


def _utcnow() -> datetime:
    """Naive UTC time (replaces deprecated datetime.utcnow)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)

class DealerCache(Base):
    __tablename__ = "dealer_cache"
    fps_id      = Column(String, primary_key=True)
    state       = Column(String, default="bihar")
    dist_code   = Column(String)
    dist_name   = Column(String, default="")
    afso_code   = Column(String)
    afso_name   = Column(String, default="")
    del_name    = Column(String, default="")
    total_cards = Column(Integer, default=0)
    phh_cards   = Column(Integer, default=0)
    aay_cards   = Column(Integer, default=0)
    fetched_at  = Column(DateTime, default=_utcnow, onupdate=_utcnow)

class TransactionCache(Base):
    __tablename__ = "transaction_cache"
    id              = Column(Integer, primary_key=True, autoincrement=True)
    fps_id          = Column(String, index=True)
    month           = Column(Integer)
    year            = Column(Integer)
    card_number     = Column(String)
    collection_date = Column(String)
    scheme          = Column(String, default="")
    txn_id          = Column(String, default="")
    is_portability  = Column(Integer, default=0)  # 1 if port_check != "Self"
    fetched_at      = Column(DateTime, default=_utcnow)

    __table_args__ = (
        UniqueConstraint("fps_id", "month", "year", "card_number", name="uq_tx"),
    )

class EntitlementCache(Base):
    __tablename__ = "entitlement_cache"
    id          = Column(Integer, primary_key=True, autoincrement=True)
    fps_id      = Column(String, index=True)
    month       = Column(Integer)
    year        = Column(Integer)
    scheme_name = Column(String)   # PHH / AAY
    cards       = Column(Integer, default=0)
    wheat       = Column(Float, default=0.0)
    rice        = Column(Float, default=0.0)
    fetched_at  = Column(DateTime, default=_utcnow)

    __table_args__ = (
        UniqueConstraint("fps_id", "month", "year", "scheme_name", name="uq_ent"),
    )


class BeneficiaryMaster(Base):
    __tablename__ = "beneficiary_master"
    id          = Column(Integer, primary_key=True, autoincrement=True)
    fps_id      = Column(String, index=True)
    rc_number   = Column(String)
    scheme      = Column(String, default="")     # PHH / AAY
    member_name = Column(String, default="")
    uploaded_at = Column(DateTime, default=_utcnow)

    __table_args__ = (
        UniqueConstraint("fps_id", "rc_number", name="uq_bm"),
    )


class StockRegister(Base):
    __tablename__ = "stock_register"
    id                  = Column(Integer, primary_key=True, autoincrement=True)
    fps_id              = Column(String, index=True)
    month               = Column(Integer)
    year                = Column(Integer)
    wheat_allocated     = Column(Float, default=0.0)   # kg
    wheat_distributed   = Column(Float, default=0.0)
    rice_allocated      = Column(Float, default=0.0)
    rice_distributed    = Column(Float, default=0.0)
    notes               = Column(Text, default="")
    updated_at          = Column(DateTime, default=_utcnow, onupdate=_utcnow)

    __table_args__ = (
        UniqueConstraint("fps_id", "month", "year", name="uq_stock"),
    )

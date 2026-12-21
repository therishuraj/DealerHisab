from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, field_validator


class TransactionIn(BaseModel):
    card_number: str
    head_name: str
    dealer_id: str
    dealer_name: str
    block_id: str
    block_name: str
    district_id: str
    district_name: str
    month: str  # YYYY-MM
    collection_date: str | None = None

    @field_validator("card_number")
    @classmethod
    def normalise_card(cls, v: str) -> str:
        return normalise_card_number(v)

    @field_validator("month")
    @classmethod
    def validate_month(cls, v: str) -> str:
        # Accept YYYY-MM
        try:
            datetime.strptime(v, "%Y-%m")
        except ValueError:
            raise ValueError(f"month must be YYYY-MM, got {v!r}")
        return v


class TransactionOut(BaseModel):
    id: int
    card_number: str
    head_name: str
    dealer_id: str
    dealer_name: str
    block_id: str
    block_name: str
    district_id: str
    district_name: str
    month: str
    collection_date: str | None
    source: str
    created_at: datetime

    model_config = {"from_attributes": True}


class CheckRequest(BaseModel):
    target_dealer_id: str
    block_id: str
    current_month: str  # YYYY-MM
    lookback_months: int = 3

    @field_validator("current_month")
    @classmethod
    def validate_month(cls, v: str) -> str:
        try:
            datetime.strptime(v, "%Y-%m")
        except ValueError:
            raise ValueError(f"current_month must be YYYY-MM, got {v!r}")
        return v


class CheckResultRow(BaseModel):
    card_number: str
    head_name: str
    last_month_collected: str
    months_collected: int
    excluded_at: str | None = None  # None = in final list, "B" or "C" = excluded
    exclusion_reason: str | None = None


class CheckResult(BaseModel):
    list_a: list[CheckResultRow]
    list_b: list[CheckResultRow]
    list_c: list[CheckResultRow]
    count_a: int
    count_b: int
    count_c: int
    all_rows: list[CheckResultRow]  # A with exclusion annotations


class SettingsUpdate(BaseModel):
    lookback_months: int | None = None
    retention_days: int | None = None


class SettingsOut(BaseModel):
    lookback_months: int
    retention_days: int


class JobStatus(BaseModel):
    id: int
    status: str
    total_tasks: int
    completed_tasks: int
    errors: list[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class DealerEntry(BaseModel):
    id: str           # fpsId (12-digit internal) or any dealer_id
    name: str
    fps_code: str = ""  # shop number, display only


class FetchRequest(BaseModel):
    district_id: str
    block_id: str
    months: list[str]  # YYYY-MM list
    session_cookie: str | None = None
    force_refresh: bool = False
    dealers: list[DealerEntry] | None = None  # optional override — skips portal lookup


class ColumnMapping(BaseModel):
    card_number: str
    head_name: str
    dealer_id: str
    dealer_name: str
    block_id: str | None = None
    block_name: str
    district_id: str | None = None
    district_name: str
    month: str | None = None
    collection_date: str | None = None


def normalise_card_number(raw: str) -> str:
    """Strip spaces and leading zeros consistently; keep as string."""
    s = str(raw).strip().upper()
    # Remove internal spaces
    s = s.replace(" ", "")
    return s

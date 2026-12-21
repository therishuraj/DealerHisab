from __future__ import annotations

"""
Core A/B/C check logic.

List A: cardholders who collected from target dealer in lookback months.
List B: A minus those who collected from target dealer in current month.
List C: B minus those who collected from any OTHER dealer in the block in current month.
"""

from dataclasses import dataclass, field
from datetime import datetime

import pandas as pd


@dataclass
class CheckRow:
    card_number: str
    head_name: str
    last_month_collected: str
    months_collected: int
    excluded_at: str | None = None
    exclusion_reason: str | None = None


def normalise_card(s: str) -> str:
    return str(s).strip().upper().replace(" ", "")


def run_check(
    transactions: list[dict],
    target_dealer_id: str,
    block_id: str,
    current_month: str,
    lookback_months: int = 3,
) -> dict:
    """
    Args:
        transactions: list of dicts with keys:
            card_number, head_name, dealer_id, block_id, month
        target_dealer_id: the dealer we are auditing
        block_id: block containing the target dealer (and others)
        current_month: "YYYY-MM"
        lookback_months: how many previous months to look back

    Returns dict with list_a, list_b, list_c (lists of CheckRow) and annotated all_rows.
    """
    if not transactions:
        return _empty_result()

    df = pd.DataFrame(transactions)

    # Normalise card numbers
    df["card_number"] = df["card_number"].astype(str).str.strip().str.upper().str.replace(" ", "", regex=False)
    df["dealer_id"] = df["dealer_id"].astype(str).str.strip()

    # Compute lookback window (months prior to current month, not including it)
    cur_dt = datetime.strptime(current_month, "%Y-%m")
    lookback_months_list = []
    for i in range(1, lookback_months + 1):
        m = cur_dt.month - i
        y = cur_dt.year
        while m <= 0:
            m += 12
            y -= 1
        lookback_months_list.append(f"{y:04d}-{m:02d}")

    # --- List A ---
    # Unique cards that collected from target dealer in any lookback month
    target_lookback = df[
        (df["dealer_id"] == str(target_dealer_id)) &
        (df["month"].isin(lookback_months_list))
    ]

    if target_lookback.empty:
        return _empty_result()

    # Aggregate: last month collected, count of months
    agg = (
        target_lookback
        .groupby("card_number")
        .agg(
            head_name=("head_name", "first"),
            last_month_collected=("month", "max"),
            months_collected=("month", "nunique"),
        )
        .reset_index()
    )

    all_rows: list[CheckRow] = [
        CheckRow(
            card_number=row["card_number"],
            head_name=row["head_name"],
            last_month_collected=row["last_month_collected"],
            months_collected=int(row["months_collected"]),
        )
        for _, row in agg.iterrows()
    ]

    list_a = list(all_rows)

    # --- List B = A minus current-month target-dealer collectors ---
    current_target = set(
        df.loc[
            (df["dealer_id"] == str(target_dealer_id)) &
            (df["month"] == current_month),
            "card_number"
        ]
    )

    list_b = []
    for row in all_rows:
        if row.card_number in current_target:
            row.excluded_at = "B"
            row.exclusion_reason = f"Already collected from target dealer in {current_month}"
        else:
            list_b.append(row)

    # --- List C = B minus current-month OTHER-dealer collectors ---
    other_dealers_current = df[
        (df["month"] == current_month) &
        (df["block_id"] == str(block_id)) &
        (df["dealer_id"] != str(target_dealer_id))
    ]
    other_collectors = set(other_dealers_current["card_number"])

    list_c = []
    for row in list_b:
        if row.card_number in other_collectors:
            row.excluded_at = "C"
            # Find which dealer they collected from
            other_row = other_dealers_current[other_dealers_current["card_number"] == row.card_number]
            if not other_row.empty:
                other_dealer = other_row.iloc[0].get("dealer_id", "unknown")
                row.exclusion_reason = f"Collected from other dealer {other_dealer} in {current_month}"
            else:
                row.exclusion_reason = f"Collected from another dealer in {current_month}"
        else:
            list_c.append(row)

    def row_to_dict(r: CheckRow) -> dict:
        return {
            "card_number": r.card_number,
            "head_name": r.head_name,
            "last_month_collected": r.last_month_collected,
            "months_collected": r.months_collected,
            "excluded_at": r.excluded_at,
            "exclusion_reason": r.exclusion_reason,
        }

    return {
        "list_a": [row_to_dict(r) for r in list_a],
        "list_b": [row_to_dict(r) for r in list_b],
        "list_c": [row_to_dict(r) for r in list_c],
        "count_a": len(list_a),
        "count_b": len(list_b),
        "count_c": len(list_c),
        "all_rows": [row_to_dict(r) for r in all_rows],
    }


def _empty_result() -> dict:
    return {
        "list_a": [], "list_b": [], "list_c": [],
        "count_a": 0, "count_b": 0, "count_c": 0,
        "all_rows": [],
    }

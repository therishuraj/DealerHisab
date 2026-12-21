from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest

# Add backend to path
sys.path.insert(0, str(Path(__file__).parent.parent / "backend"))

os.environ.setdefault("APP_PASSWORD", "testpass")
os.environ.setdefault("DATA_DIR", str(Path(__file__).parent / "tmp_data"))
os.environ.setdefault("SECRET_KEY", "test-secret-key")

# Ensure test data dir exists
Path(os.environ["DATA_DIR"]).mkdir(parents=True, exist_ok=True)

# Generate fixtures on first run
from tests.generate_fixtures import (
    make_bad_columns_csv,
    make_csv_fixture,
    make_integer_card_csv,
    make_xlsx_fixture,
    make_xml_fixture,
)

@pytest.fixture(scope="session", autouse=True)
def generate_fixtures():
    make_csv_fixture()
    make_xlsx_fixture()
    make_xml_fixture()
    make_bad_columns_csv()
    make_integer_card_csv()


@pytest.fixture
def sample_transactions():
    """Base transaction set: 250 cardholders, 4 months, target dealer + others."""
    transactions = []
    target_dealer = "96"
    other_dealers = [str(i) for i in range(97, 110)]
    block_id = "0401"
    current_month = "2024-12"
    lookback = ["2024-11", "2024-10", "2024-09"]

    # 150 cards collected from target dealer in all 3 lookback months
    for i in range(1, 151):
        card = f"BH{i:08d}"
        for month in lookback:
            transactions.append({
                "card_number": card,
                "head_name": f"Person {i}",
                "dealer_id": target_dealer,
                "block_id": block_id,
                "month": month,
            })

    # 50 of those also collected from target in current month (excluded at B)
    for i in range(1, 51):
        card = f"BH{i:08d}"
        transactions.append({
            "card_number": card,
            "head_name": f"Person {i}",
            "dealer_id": target_dealer,
            "block_id": block_id,
            "month": current_month,
        })

    # 30 of the remaining 100 collected from OTHER dealer in current month (excluded at C)
    for i in range(51, 81):
        card = f"BH{i:08d}"
        transactions.append({
            "card_number": card,
            "head_name": f"Person {i}",
            "dealer_id": other_dealers[i % len(other_dealers)],
            "block_id": block_id,
            "month": current_month,
        })

    return {
        "transactions": transactions,
        "target_dealer": target_dealer,
        "block_id": block_id,
        "current_month": current_month,
        "lookback_months": 3,
        # Expected:
        # A = 150 (collected from target in lookback)
        # B = 150 - 50 = 100
        # C = 100 - 30 = 70
        "expected_a": 150,
        "expected_b": 100,
        "expected_c": 70,
    }

#!/usr/bin/env python3
"""
Generate and load realistic fake PDS transaction data.
~250 cardholders, 120 dealers, 4 months.

Usage:
    python scripts/load_sample_data.py
    python scripts/load_sample_data.py --data-dir /path/to/data
"""

from __future__ import annotations

import argparse
import csv
import io
import os
import random
import sys
from datetime import datetime, date, timedelta
from pathlib import Path

# Allow running without installing package
sys.path.insert(0, str(Path(__file__).parent.parent / "backend"))

os.environ.setdefault("APP_PASSWORD", "demo123")
os.environ.setdefault("SECRET_KEY", "demo-secret-key")

FIRST_NAMES = ["Ram", "Sita", "Mohan", "Geeta", "Hari", "Meena", "Suresh", "Priya",
               "Raju", "Anjali", "Vinod", "Kamla", "Deepak", "Sunita", "Anil", "Rekha",
               "Santosh", "Uma", "Dinesh", "Laxmi", "Ramesh", "Savita", "Mukesh", "Pushpa"]
LAST_NAMES = ["Kumar", "Devi", "Singh", "Prasad", "Yadav", "Sharma", "Verma", "Gupta",
              "Thakur", "Pandey", "Lal", "Kumari", "Ram", "Das", "Mahto", "Sah"]

random.seed(42)


def rname():
    return f"{random.choice(FIRST_NAMES)} {random.choice(LAST_NAMES)}"


def gen_card(i: int) -> str:
    return f"BH04{i:08d}"


def main():
    parser = argparse.ArgumentParser(description="Load sample data for Ration Dealer Check")
    parser.add_argument("--data-dir", default=None, help="Path to data directory (default: ~/ration_data)")
    args = parser.parse_args()

    if args.data_dir:
        os.environ["DATA_DIR"] = args.data_dir

    from app.config import settings
    from app.database import init_db, SessionLocal
    from app.models import Transaction

    print(f"Database: {settings.DATA_DIR}/ration.db")
    init_db()
    db = SessionLocal()

    # Clear existing data
    existing = db.query(Transaction).count()
    if existing:
        print(f"Clearing {existing} existing records...")
        db.query(Transaction).delete()
        db.commit()

    district_id = "04"
    district_name = "KHAGARIA"
    block_id = "0401"
    block_name = "PARBATTA"
    target_dealer_id = "96"
    target_dealer_name = "DEMO DEALER"

    # 118 other dealers
    other_dealers = [(str(i), rname().upper()) for i in range(97, 215) if i != 96]
    all_dealers = [(target_dealer_id, target_dealer_name)] + other_dealers

    # 250 cardholders
    num_cards = 250
    cards = [(gen_card(i), rname()) for i in range(1, num_cards + 1)]

    # Assign 246 cardholders to target dealer (like the example)
    target_cardholders = cards[:246]
    # Rest distributed to other dealers
    for i, card in enumerate(cards[246:]):
        did, dname = other_dealers[i % len(other_dealers)]

    now = datetime.now()
    months = []
    for i in range(1, 5):  # 4 months back
        m = now.month - i
        y = now.year
        while m <= 0:
            m += 12
            y -= 1
        months.append(f"{y:04d}-{m:02d}")

    current_month = f"{now.year:04d}-{now.month:02d}"

    print(f"Generating data for {len(cards)} cards, {len(all_dealers)} dealers, months: {months}")

    rows_added = 0
    rng = random.Random(42)

    # --- Lookback months: target dealer transactions ---
    for month in months:
        y, m = map(int, month.split("-"))
        # ~90% of target cardholders collect each month
        collectors = rng.sample(target_cardholders, k=int(len(target_cardholders) * 0.9))
        for card, name in collectors:
            # Random day in the month
            day = rng.randint(1, 25)
            collection_date = f"{y:04d}-{m:02d}-{day:02d}"
            db.add(Transaction(
                card_number=card,
                head_name=name,
                dealer_id=target_dealer_id,
                dealer_name=target_dealer_name,
                block_id=block_id,
                block_name=block_name,
                district_id=district_id,
                district_name=district_name,
                month=month,
                collection_date=collection_date,
                source="sample",
            ))
            rows_added += 1

    # --- Lookback months: other dealers ---
    for month in months:
        y, m = map(int, month.split("-"))
        for did, dname in other_dealers[:20]:  # first 20 other dealers active
            # ~30-50 cards per dealer per month
            count = rng.randint(30, 50)
            other_cards = rng.sample(cards, k=min(count, len(cards)))
            for card, name in other_cards:
                day = rng.randint(1, 25)
                db.add(Transaction(
                    card_number=card,
                    head_name=name,
                    dealer_id=did,
                    dealer_name=dname,
                    block_id=block_id,
                    block_name=block_name,
                    district_id=district_id,
                    district_name=district_name,
                    month=month,
                    collection_date=f"{y:04d}-{m:02d}-{day:02d}",
                    source="sample",
                ))
                rows_added += 1

    # --- Current month: 60 cards already collected from target ---
    target_already_collected = rng.sample(target_cardholders, k=60)
    y, m = now.year, now.month
    for card, name in target_already_collected:
        day = rng.randint(1, min(now.day, 15))
        db.add(Transaction(
            card_number=card,
            head_name=name,
            dealer_id=target_dealer_id,
            dealer_name=target_dealer_name,
            block_id=block_id,
            block_name=block_name,
            district_id=district_id,
            district_name=district_name,
            month=current_month,
            collection_date=f"{y:04d}-{m:02d}-{day:02d}",
            source="sample",
        ))
        rows_added += 1

    # --- Current month: 25 more cards from other dealers (from target cardholders who didn't go to target yet) ---
    not_yet = [c for c in target_cardholders if c not in target_already_collected]
    other_month_collectors = rng.sample(not_yet, k=min(25, len(not_yet)))
    for i, (card, name) in enumerate(other_month_collectors):
        did, dname = other_dealers[i % len(other_dealers)]
        day = rng.randint(1, min(now.day, 15))
        db.add(Transaction(
            card_number=card,
            head_name=name,
            dealer_id=did,
            dealer_name=dname,
            block_id=block_id,
            block_name=block_name,
            district_id=district_id,
            district_name=district_name,
            month=current_month,
            collection_date=f"{y:04d}-{m:02d}-{day:02d}",
            source="sample",
        ))
        rows_added += 1

    db.commit()
    db.close()

    # --- Print summary ---
    print(f"\n✅ Loaded {rows_added} sample transaction records")
    print(f"\nExpected check results (current month: {current_month}, lookback: 3):")
    print(f"  List A: ~{int(246 * 0.9)} cardholders who collected from dealer 96 in lookback")
    print(f"  List B: A minus ~60 who already collected this month from dealer 96")
    print(f"  List C: B minus ~25 who collected from other dealers this month")
    print(f"\nTo run the app:")
    print(f"  cd backend && uvicorn app.main:app --reload")
    print(f"  Open http://localhost:8000")
    print(f"  Password: demo123 (or APP_PASSWORD env var)")
    print(f"\nSetup page: District=KHAGARIA (04), Block=PARBATTA (0401), Dealer=96 (DEMO DEALER)")

    # Also write a sample CSV for upload testing
    _write_sample_csv(months[0], target_cardholders[:30], target_dealer_id, target_dealer_name,
                      block_id, block_name, district_id, district_name)


def _write_sample_csv(month, cards, dealer_id, dealer_name, block_id, block_name, district_id, district_name):
    path = Path("sample_upload.csv")
    y, m = map(int, month.split("-"))
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["RC No", "Head Name", "Dealer Code", "Dealer Name", "Block", "District", "Collection Date"])
        for i, (card, name) in enumerate(cards):
            day = i % 25 + 1
            w.writerow([card, name, dealer_id, dealer_name, block_name, district_name, f"{y:04d}-{m:02d}-{day:02d}"])
    print(f"\nSample upload file written to: {path.absolute()}")


if __name__ == "__main__":
    main()

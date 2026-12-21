from __future__ import annotations

"""Generate fixture files used in tests."""

import csv
import io
import os
import xml.etree.ElementTree as ET
from pathlib import Path

import openpyxl

FIXTURE_DIR = Path(__file__).parent / "fixtures"
FIXTURE_DIR.mkdir(exist_ok=True)


def make_csv_fixture():
    """Standard CSV with common column names."""
    rows = [
        ("RC No", "Head Name", "Dealer Code", "Dealer Name", "Block", "District", "Collection Date"),
        ("BH04010001", "Ram Kumar", "96", "Demo Dealer", "PARBATTA", "KHAGARIA", "2024-11-05"),
        ("BH04010002", "Sita Devi", "96", "Demo Dealer", "PARBATTA", "KHAGARIA", "2024-11-06"),
        ("BH04010003", "Mohan Lal", "96", "Demo Dealer", "PARBATTA", "KHAGARIA", "2024-11-07"),
        # Duplicate card — same person, different date
        ("BH04010001", "Ram Kumar", "96", "Demo Dealer", "PARBATTA", "KHAGARIA", "2024-11-08"),
        # Card with leading spaces
        (" BH04010004", "Geeta Kumari", "96", "Demo Dealer", "PARBATTA", "KHAGARIA", "2024-11-09"),
        # Different dealer
        ("BH04010005", "Hari Om", "97", "Ram Nath", "PARBATTA", "KHAGARIA", "2024-11-10"),
    ]
    p = FIXTURE_DIR / "sample_transactions.csv"
    with open(p, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerows(rows)
    return p


def make_xlsx_fixture():
    """Excel file with alternate column names."""
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Transactions"
    headers = ["Card No", "Consumer Name", "FPS ID", "FPS Name", "Block Name", "District Name", "Date of Collection", "Month"]
    ws.append(headers)
    data = [
        ("BH040100A1", "Suresh Singh", "96", "Demo Dealer", "PARBATTA", "KHAGARIA", "05-11-2024", "11/2024"),
        ("BH040100A2", "Meena Devi", "96", "Demo Dealer", "PARBATTA", "KHAGARIA", "06-11-2024", "11/2024"),
        ("BH040100A3", "Raju Prasad", "97", "Ram Nath", "PARBATTA", "KHAGARIA", "07-11-2024", "11/2024"),
    ]
    for row in data:
        ws.append(row)
    p = FIXTURE_DIR / "sample_transactions.xlsx"
    wb.save(p)
    return p


def make_xml_fixture():
    """XML export from portal."""
    root = ET.Element("Transactions")
    items = [
        {"rcNo": "BH04010X1", "headName": "Amit Kumar", "dealerId": "96", "dealerName": "Demo Dealer",
         "blockName": "PARBATTA", "districtName": "KHAGARIA", "collectionDate": "2024-11-10"},
        {"rcNo": "BH04010X2", "headName": "Priya Devi", "dealerId": "96", "dealerName": "Demo Dealer",
         "blockName": "PARBATTA", "districtName": "KHAGARIA", "collectionDate": "2024-11-11"},
    ]
    for item in items:
        tx = ET.SubElement(root, "Transaction")
        for k, v in item.items():
            elem = ET.SubElement(tx, k)
            elem.text = v
    p = FIXTURE_DIR / "sample_transactions.xml"
    tree = ET.ElementTree(root)
    tree.write(str(p), encoding="unicode", xml_declaration=True)
    return p


def make_bad_columns_csv():
    """CSV with unrecognizable column names (needs mapping)."""
    rows = [
        ("Identifier", "Person", "Shop", "Agency", "Area", "Region", "When"),
        ("BH04010001", "Ram Kumar", "96", "Demo Dealer", "PARBATTA", "KHAGARIA", "2024-11-05"),
    ]
    p = FIXTURE_DIR / "bad_columns.csv"
    with open(p, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerows(rows)
    return p


def make_integer_card_csv():
    """CSV where card number is stored as integer (no leading zeros issue, but as int)."""
    rows = [
        ("RC No", "Head Name", "Dealer Code", "Month"),
        ("1234567890", "Test Person", "96", "2024-11"),
        ("0001234567", "Zero Lead", "96", "2024-11"),
    ]
    p = FIXTURE_DIR / "integer_cards.csv"
    with open(p, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerows(rows)
    return p


if __name__ == "__main__":
    make_csv_fixture()
    make_xlsx_fixture()
    make_xml_fixture()
    make_bad_columns_csv()
    make_integer_card_csv()
    print(f"Fixtures written to {FIXTURE_DIR}")

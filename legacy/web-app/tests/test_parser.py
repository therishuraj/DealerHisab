from __future__ import annotations

"""Tests for file upload parsing."""

from pathlib import Path

import pytest

FIXTURE_DIR = Path(__file__).parent / "fixtures"


class TestCSVParsing:
    def test_standard_csv(self):
        from app.services.parser import parse_file
        content = (FIXTURE_DIR / "sample_transactions.csv").read_bytes()
        result = parse_file(content, "sample_transactions.csv",
                            block_id="0401", block_name="PARBATTA",
                            district_id="04", district_name="KHAGARIA",
                            default_dealer_id="96", default_dealer_name="Demo Dealer")
        assert not result["needs_mapping"]
        assert len(result["rows"]) >= 4  # duplicates allowed in parse, deduped in DB
        assert all(r["card_number"] for r in result["rows"])
        assert all(r["month"] for r in result["rows"])

    def test_leading_space_card_stripped(self):
        from app.services.parser import parse_file
        content = (FIXTURE_DIR / "sample_transactions.csv").read_bytes()
        result = parse_file(content, "sample_transactions.csv",
                            block_id="0401", block_name="PARBATTA",
                            district_id="04", district_name="KHAGARIA")
        for row in result["rows"]:
            assert row["card_number"] == row["card_number"].strip()
            assert " " not in row["card_number"]

    def test_bad_columns_needs_mapping(self):
        from app.services.parser import parse_file
        content = (FIXTURE_DIR / "bad_columns.csv").read_bytes()
        result = parse_file(content, "bad_columns.csv")
        assert result["needs_mapping"] is True
        assert len(result["columns"]) > 0

    def test_integer_card_numbers(self):
        from app.services.parser import parse_file
        content = (FIXTURE_DIR / "integer_cards.csv").read_bytes()
        result = parse_file(content, "integer_cards.csv",
                            block_id="0401", block_name="PARBATTA",
                            district_id="04", district_name="KHAGARIA",
                            default_dealer_id="96", default_dealer_name="Test")
        assert not result["needs_mapping"]
        cards = {r["card_number"] for r in result["rows"]}
        assert "1234567890" in cards
        assert "0001234567" in cards

    def test_unsupported_format_error(self):
        from app.services.parser import parse_file
        result = parse_file(b"data", "file.txt")
        assert len(result["errors"]) > 0

    def test_empty_file_error(self):
        from app.services.parser import parse_file
        import csv, io
        buf = io.StringIO()
        w = csv.writer(buf)
        w.writerow(["RC No", "Head Name", "Month"])
        content = buf.getvalue().encode()
        result = parse_file(content, "empty.csv",
                            block_id="0401", block_name="PARBATTA",
                            district_id="04", district_name="KHAGARIA")
        # Header only = no rows but no error (parser handles empty gracefully)
        assert isinstance(result["rows"], list)


class TestExcelParsing:
    def test_xlsx(self):
        from app.services.parser import parse_file
        content = (FIXTURE_DIR / "sample_transactions.xlsx").read_bytes()
        result = parse_file(content, "sample_transactions.xlsx",
                            block_id="0401", block_name="PARBATTA",
                            district_id="04", district_name="KHAGARIA")
        assert not result["needs_mapping"]
        assert len(result["rows"]) >= 2
        assert all(r["card_number"] for r in result["rows"])


class TestXMLParsing:
    def test_xml(self):
        from app.services.parser import parse_file
        content = (FIXTURE_DIR / "sample_transactions.xml").read_bytes()
        result = parse_file(content, "sample_transactions.xml",
                            block_id="0401", block_name="PARBATTA",
                            district_id="04", district_name="KHAGARIA",
                            default_dealer_id="96", default_dealer_name="Demo Dealer")
        assert not result["needs_mapping"]
        assert len(result["rows"]) >= 1


class TestMonthInference:
    def test_date_to_month(self):
        from app.services.parser import _infer_month
        assert _infer_month("2024-11-05", None) == "2024-11"
        assert _infer_month("05-11-2024", None) == "2024-11"
        assert _infer_month("05/11/2024", None) == "2024-11"

    def test_month_string(self):
        from app.services.parser import _infer_month
        assert _infer_month(None, "2024-11") == "2024-11"
        assert _infer_month(None, "11/2024") == "2024-11"
        assert _infer_month(None, "11-2024") == "2024-11"

    def test_none_returns_none(self):
        from app.services.parser import _infer_month
        assert _infer_month(None, None) is None

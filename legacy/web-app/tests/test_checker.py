from __future__ import annotations

"""Tests for the A/B/C checker logic."""

import pytest

from app.services.checker import normalise_card, run_check


class TestNormaliseCard:
    def test_strips_spaces(self):
        assert normalise_card(" BH01 ") == "BH01"

    def test_uppercase(self):
        assert normalise_card("bh0401") == "BH0401"

    def test_internal_spaces(self):
        assert normalise_card("BH 04 01 0001") == "BH04010001"

    def test_integer_input(self):
        assert normalise_card(1234) == "1234"


class TestRunCheck:
    def test_basic_counts(self, sample_transactions):
        d = sample_transactions
        result = run_check(
            transactions=d["transactions"],
            target_dealer_id=d["target_dealer"],
            block_id=d["block_id"],
            current_month=d["current_month"],
            lookback_months=d["lookback_months"],
        )
        assert result["count_a"] == d["expected_a"], f"A: expected {d['expected_a']}, got {result['count_a']}"
        assert result["count_b"] == d["expected_b"], f"B: expected {d['expected_b']}, got {result['count_b']}"
        assert result["count_c"] == d["expected_c"], f"C: expected {d['expected_c']}, got {result['count_c']}"

    def test_empty_transactions(self):
        result = run_check([], "96", "0401", "2024-12", 3)
        assert result["count_a"] == 0
        assert result["count_b"] == 0
        assert result["count_c"] == 0

    def test_target_dealer_excluded_from_other_dealers(self):
        """Target dealer should NOT be counted as an 'other dealer' in C exclusion."""
        txns = [
            # Collected from target in lookback
            {"card_number": "BH001", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-11"},
            # Collected from target again in current month — should be excluded at B, not C
            {"card_number": "BH001", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-12"},
        ]
        result = run_check(txns, "96", "0401", "2024-12", 1)
        assert result["count_a"] == 1
        assert result["count_b"] == 0  # excluded at B
        assert result["count_c"] == 0

        # The row excluded at B should NOT also be in list C
        b_excl = [r for r in result["all_rows"] if r["excluded_at"] == "B"]
        c_excl = [r for r in result["all_rows"] if r["excluded_at"] == "C"]
        assert len(b_excl) == 1
        assert len(c_excl) == 0

    def test_duplicate_rows_deduplicated(self):
        """Same card appearing twice in same month/dealer should still count as 1."""
        txns = [
            {"card_number": "BH001", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-11"},
            {"card_number": "BH001", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-11"},
        ]
        result = run_check(txns, "96", "0401", "2024-12", 1)
        assert result["count_a"] == 1

    def test_card_number_formatting(self):
        """Card numbers with spaces and mixed case should be normalised."""
        txns = [
            {"card_number": "BH 04 01 0001", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-11"},
            {"card_number": "bh04010001", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-10"},
        ]
        result = run_check(txns, "96", "0401", "2024-12", 2)
        # Both should collapse to same card — 1 unique in A
        assert result["count_a"] == 1
        assert result["list_a"][0]["months_collected"] == 2

    def test_leading_zeros_string_vs_int(self):
        """Card number as int vs string with leading zeros — both should work."""
        txns = [
            {"card_number": "0001234567", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-11"},
            {"card_number": 1234567, "head_name": "B", "dealer_id": "96", "block_id": "0401", "month": "2024-11"},
        ]
        result = run_check(txns, "96", "0401", "2024-12", 1)
        # These are different cards (0001234567 != 1234567 after normalisation)
        assert result["count_a"] == 2

    def test_empty_lookback_window(self):
        """If no data in the lookback window, A should be empty."""
        txns = [
            # Only in current month, not in lookback
            {"card_number": "BH001", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-12"},
        ]
        result = run_check(txns, "96", "0401", "2024-12", 3)
        assert result["count_a"] == 0

    def test_person_collected_twice_in_same_month(self):
        """Person collected from target twice in same lookback month — still 1 month count."""
        txns = [
            {"card_number": "BH001", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-11"},
            {"card_number": "BH001", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-11"},
            {"card_number": "BH001", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-10"},
        ]
        result = run_check(txns, "96", "0401", "2024-12", 2)
        assert result["count_a"] == 1
        assert result["list_a"][0]["months_collected"] == 2

    def test_exclusion_annotations(self, sample_transactions):
        """all_rows should contain exclusion annotations for B and C."""
        d = sample_transactions
        result = run_check(
            transactions=d["transactions"],
            target_dealer_id=d["target_dealer"],
            block_id=d["block_id"],
            current_month=d["current_month"],
            lookback_months=d["lookback_months"],
        )
        excl_b = [r for r in result["all_rows"] if r["excluded_at"] == "B"]
        excl_c = [r for r in result["all_rows"] if r["excluded_at"] == "C"]
        eligible = [r for r in result["all_rows"] if r["excluded_at"] is None]

        assert len(excl_b) == 50
        assert len(excl_c) == 30
        assert len(eligible) == 70

    def test_lookback_1_month(self):
        txns = [
            {"card_number": "C1", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-11"},
            {"card_number": "C2", "head_name": "B", "dealer_id": "96", "block_id": "0401", "month": "2024-10"},
        ]
        result = run_check(txns, "96", "0401", "2024-12", 1)
        # Only 1 month lookback — C2 (Nov-1=Oct but lookback=1 means only Nov)
        assert result["count_a"] == 1
        assert result["list_a"][0]["card_number"] == "C1"

    def test_months_collected_count(self):
        txns = [
            {"card_number": "BH001", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-11"},
            {"card_number": "BH001", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-10"},
            {"card_number": "BH001", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-09"},
        ]
        result = run_check(txns, "96", "0401", "2024-12", 3)
        assert result["list_a"][0]["months_collected"] == 3

    def test_last_month_collected(self):
        txns = [
            {"card_number": "BH001", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-09"},
            {"card_number": "BH001", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-11"},
            {"card_number": "BH001", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-10"},
        ]
        result = run_check(txns, "96", "0401", "2024-12", 3)
        assert result["list_a"][0]["last_month_collected"] == "2024-11"

    def test_other_block_not_excluded_at_c(self):
        """Collections from a different block's dealer should NOT cause C exclusion."""
        txns = [
            # Target dealer lookback
            {"card_number": "BH001", "head_name": "A", "dealer_id": "96", "block_id": "0401", "month": "2024-11"},
            # Different block dealer in current month — should NOT trigger C exclusion
            {"card_number": "BH001", "head_name": "A", "dealer_id": "200", "block_id": "0999", "month": "2024-12"},
        ]
        result = run_check(txns, "96", "0401", "2024-12", 1)
        # BH001 is in A, not excluded at B, not excluded at C (other dealer is different block)
        assert result["count_c"] == 1

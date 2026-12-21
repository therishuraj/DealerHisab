from __future__ import annotations

"""Tests for auth module."""

import pytest

from app.auth import (
    check_rate_limit,
    clear_attempts,
    create_session_token,
    record_attempt,
    verify_password,
    verify_session_token,
)


class TestPassword:
    def test_correct_password(self):
        # APP_PASSWORD is set to "testpass" in conftest
        assert verify_password("testpass") is True

    def test_wrong_password(self):
        assert verify_password("wrongpass") is False

    def test_empty_password(self):
        assert verify_password("") is False


class TestSession:
    def test_valid_token(self):
        token = create_session_token()
        assert verify_session_token(token) is True

    def test_invalid_token(self):
        assert verify_session_token("not-a-token") is False

    def test_tampered_token(self):
        token = create_session_token()
        tampered = token[:-5] + "XXXXX"
        assert verify_session_token(tampered) is False


class TestRateLimit:
    def test_allows_under_limit(self):
        ip = "10.0.0.1"
        clear_attempts(ip)
        for _ in range(5):
            record_attempt(ip)
        # Should not raise
        from fastapi import HTTPException
        try:
            check_rate_limit(ip)
        except HTTPException:
            pytest.fail("Should not rate limit at 5 attempts")
        clear_attempts(ip)

    def test_blocks_over_limit(self):
        from fastapi import HTTPException
        ip = "10.0.0.2"
        clear_attempts(ip)
        for _ in range(10):
            record_attempt(ip)
        with pytest.raises(HTTPException) as exc_info:
            check_rate_limit(ip)
        assert exc_info.value.status_code == 429
        clear_attempts(ip)

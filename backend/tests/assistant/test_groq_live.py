"""Opt-in live check of GroqCloud. Skipped unless ENGRAM_RUN_AI_SMOKE=1.

Sends exactly ONE request, using fictional entries only. It needs GROQ_API_KEY in
this checkout's git-ignored backend/.env and counts against the Groq rate limit.

The key must never reach pytest's output. It is used only inside ``_ask_once``,
which returns a safe error code instead of raising, so no traceback includes it.
"""

import os

import pytest

from app.assistant.groq_client import AssistantError, new_http_client, usable_key
from app.assistant.service import Answer, ask
from app.diary.router import read_environment

pytestmark = pytest.mark.skipif(
    os.environ.get("ENGRAM_RUN_AI_SMOKE") != "1", reason="live Groq test is opt-in (ENGRAM_RUN_AI_SMOKE=1)"
)


def _ask_once(question: str) -> Answer | str:
    """The checked answer, or a safe error code."""
    try:
        key = usable_key(read_environment().get("GROQ_API_KEY"))
        if key is None:
            return "ai_not_configured"
        with new_http_client() as http:
            return ask(question, api_key=key, http=http)
    except AssistantError as exc:
        return f"{exc.code} ({exc.reason})"
    except Exception as exc:  # the message could contain request details, so only the type is reported
        return f"unexpected_{type(exc).__name__}"


def test_live_answer_is_grounded() -> None:
    result = _ask_once("How do I cook the family adobo?")
    if isinstance(result, str):
        pytest.fail(f"Live Groq request failed: {result}", pytrace=False)
    print(f"\nstatus: {result.status}\nanswer: {result.answer}\nsources: {[s.id for s in result.sources]}")
    assert result.status == "answered"
    assert "E-03" in [source.id for source in result.sources]
    assert "2024" in result.answer

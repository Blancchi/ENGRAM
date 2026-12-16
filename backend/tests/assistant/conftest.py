"""Fixtures for the AI assistant tests.

Groq is always replaced by an in-process fake (``httpx.MockTransport``), so these
tests never use the network. Settings are controlled, so a developer's local
``backend/.env`` is never used. All keys and data are fictional.
"""

import json
from collections.abc import Callable, Iterator

import httpx
import pytest
from fastapi.testclient import TestClient

from app.assistant import router as assistant_router
from app.database import get_db
from app.diary import router as dev_gate

DEV_KEY = "fictional-dev-key-0123456789"
GROQ_KEY = "fictional-groq-key-0123456789"


class FakeGroq:
    """Records requests and returns whatever the test configured."""

    def __init__(self) -> None:
        self.requests: list[httpx.Request] = []
        self.handler: Callable[[httpx.Request], httpx.Response] | None = None

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        assert self.handler is not None, "the test did not configure a Groq reply"
        return self.handler(request)

    def reply_text(self, content: str | None, finish_reason: str = "stop") -> None:
        body = {"choices": [{"message": {"role": "assistant", "content": content}, "finish_reason": finish_reason}]}
        self.handler = lambda request: httpx.Response(200, json=body)

    def reply_claims(self, *claims: dict[str, str], status: str = "answered") -> None:
        self.reply_text(json.dumps({"status": status, "claims": list(claims)}))

    def reply_status(self, code: int, headers: dict[str, str] | None = None) -> None:
        body = {"error": {"message": f"provider detail {GROQ_KEY}", "type": "fake"}}
        self.handler = lambda request: httpx.Response(code, json=body, headers=headers)

    def reply_json_error(self, code: int, error_code: object) -> None:
        body = {"error": {"message": f"provider detail {GROQ_KEY}", "code": error_code}}
        self.handler = lambda request: httpx.Response(code, json=body)

    def reply_error(self, error: Exception) -> None:
        def fail(request: httpx.Request) -> httpx.Response:
            raise error

        self.handler = fail

    @property
    def sent(self) -> dict:
        return json.loads(self.requests[-1].content)


@pytest.fixture
def groq() -> FakeGroq:
    return FakeGroq()


@pytest.fixture
def settings(monkeypatch: pytest.MonkeyPatch) -> dict[str, str]:
    values = {"ENGRAM_ENV": "development", "ENGRAM_DEV_API_KEY": DEV_KEY, "GROQ_API_KEY": GROQ_KEY}
    monkeypatch.setattr(dev_gate, "read_environment", lambda: values)
    return values


@pytest.fixture
def auth() -> dict[str, str]:
    return {dev_gate.DEV_KEY_HEADER: DEV_KEY}


@pytest.fixture
def ai_client(settings: dict[str, str], groq: FakeGroq, monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    """The app with a fake Groq. Any use of the diary database fails the test."""
    from app import main as main_module

    def forbidden_db() -> None:
        raise AssertionError("The assistant must not use the diary database")

    def fake_http_client() -> Iterator[httpx.Client]:
        with httpx.Client(transport=httpx.MockTransport(groq)) as http:
            yield http

    app = main_module.app
    monkeypatch.setattr(main_module, "_init_diary_tables", lambda: None)
    app.dependency_overrides[get_db] = forbidden_db
    app.dependency_overrides[assistant_router.get_http_client] = fake_http_client
    try:
        with TestClient(app) as client:
            yield client
    finally:
        app.dependency_overrides.pop(get_db, None)
        app.dependency_overrides.pop(assistant_router.get_http_client, None)
        if hasattr(app.state, "dev_api_enabled"):
            del app.state.dev_api_enabled

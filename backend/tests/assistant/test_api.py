"""API tests for POST /dev/assistant/ask with a fake Groq (no network)."""

import logging
import ssl

import httpx
import pytest
from fastapi.testclient import TestClient

from tests.assistant.conftest import DEV_KEY, GROQ_KEY, FakeGroq

URL = "/dev/assistant/ask"
QUESTION = {"question": "How do I cook the family adobo?"}
QUOTE = "Brown the chicken first, then add vinegar and do not stir until it boils."
CLAIM = {"entry_id": "E-03", "text": "Brown the chicken first, then add vinegar.", "quote": QUOTE}


def test_grounded_answer(ai_client: TestClient, auth: dict[str, str], groq: FakeGroq) -> None:
    groq.reply_claims(CLAIM)
    response = ai_client.post(URL, json=QUESTION, headers=auth)
    assert response.status_code == 200
    assert response.headers["X-ENGRAM-Mode"] == "development-unauthenticated"
    body = response.json()
    assert "fictional" in body.pop("notice").lower()
    assert body == {
        "status": "answered",
        "answer": "Brown the chicken first, then add vinegar. (Mar 9, 2024)",
        "sources": [{
            "id": "E-03",
            "title": "Cooking the family adobo",
            "created_at": "2024-03-09T18:05:00+08:00",
            "excerpt": QUOTE,
        }],
    }


def test_invented_answer_is_not_shown(ai_client: TestClient, auth: dict[str, str], groq: FakeGroq) -> None:
    groq.reply_claims({"entry_id": "E-03", "text": "Add garlic.", "quote": "Add garlic to the pot."})
    body = ai_client.post(URL, json=QUESTION, headers=auth).json()
    assert body["status"] == "insufficient_evidence"
    assert body["sources"] == []
    assert "garlic" not in body["answer"].lower()


def test_request_sent_to_groq(ai_client: TestClient, auth: dict[str, str], groq: FakeGroq) -> None:
    groq.reply_claims(CLAIM)
    ai_client.post(URL, json=QUESTION, headers=auth)
    [request] = groq.requests
    assert (request.method, str(request.url)) == ("POST", "https://api.groq.com/openai/v1/chat/completions")
    assert request.headers["Authorization"] == f"Bearer {GROQ_KEY}"
    assert GROQ_KEY not in request.content.decode() and DEV_KEY not in request.content.decode()
    assert DEV_KEY not in str(request.headers)
    sent = groq.sent
    assert sent["model"] == "openai/gpt-oss-20b"
    assert sent["response_format"]["type"] == "json_schema"
    assert sent["response_format"]["json_schema"]["strict"] is True
    assert "tools" not in sent and "stream" not in sent


@pytest.mark.parametrize(
    "kwargs",
    [
        {"json": {"question": ""}},
        {"json": {"question": "   "}},
        {"json": {"question": "x" * 501}},
        {"json": {"question": 5}},
        {"json": {}},
        {"json": {**QUESTION, "entries": ["E-04"]}},
        {"content": b"{not json"},
    ],
    ids=["empty", "blank", "too-long", "wrong-type", "missing", "extra-field", "bad-json"],
)
def test_invalid_question_is_422_and_never_sent(
    ai_client: TestClient, auth: dict[str, str], groq: FakeGroq, kwargs: dict
) -> None:
    response = ai_client.post(URL, headers=auth, **kwargs)
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "invalid_question"
    assert groq.requests == []


@pytest.mark.parametrize("value", [None, "", "   ", "two words", "line\nbreak", "clé-secrète"])
def test_missing_or_unusable_groq_key_is_503(
    ai_client: TestClient, auth: dict[str, str], groq: FakeGroq, settings: dict[str, str], value: str | None
) -> None:
    if value is None:
        del settings["GROQ_API_KEY"]
    else:
        settings["GROQ_API_KEY"] = value
    response = ai_client.post(URL, json=QUESTION, headers=auth)
    assert (response.status_code, response.json()["detail"]["code"]) == (503, "ai_not_configured")
    assert groq.requests == []


@pytest.mark.parametrize(
    ("provider_status", "status", "code"),
    [
        (401, 503, "ai_key_rejected"),
        (403, 503, "ai_key_rejected"),
        (429, 429, "ai_rate_limited"),
        (400, 502, "ai_failed"),
        (404, 502, "ai_failed"),
        (302, 502, "ai_failed"),
        (500, 502, "ai_failed"),
        (503, 502, "ai_failed"),
    ],
)
def test_provider_errors(
    ai_client: TestClient, auth: dict[str, str], groq: FakeGroq, provider_status: int, status: int, code: str
) -> None:
    groq.reply_status(provider_status)
    response = ai_client.post(URL, json=QUESTION, headers=auth)
    assert (response.status_code, response.json()["detail"]["code"]) == (status, code)
    assert GROQ_KEY not in response.text and "provider detail" not in response.text
    assert len(groq.requests) == 1  # never retried automatically


def test_rate_limit_passes_on_retry_after(ai_client: TestClient, auth: dict[str, str], groq: FakeGroq) -> None:
    groq.reply_status(429, {"retry-after": "12"})
    assert ai_client.post(URL, json=QUESTION, headers=auth).headers["retry-after"] == "12"
    groq.reply_status(429, {"retry-after": "soon"})
    assert "retry-after" not in ai_client.post(URL, json=QUESTION, headers=auth).headers


@pytest.mark.parametrize(
    ("error", "status", "code"),
    [(httpx.ReadTimeout("slow"), 504, "ai_timeout"), (httpx.ConnectError("offline"), 502, "ai_failed")],
)
def test_network_errors(
    ai_client: TestClient, auth: dict[str, str], groq: FakeGroq, error: Exception, status: int, code: str
) -> None:
    groq.reply_error(error)
    response = ai_client.post(URL, json=QUESTION, headers=auth)
    assert (response.status_code, response.json()["detail"]["code"]) == (status, code)


@pytest.mark.parametrize(
    ("content", "finish"),
    [(None, "stop"), ("", "stop"), ("not json", "stop"), ("[]", "stop"), ('{"status": "maybe"}', "stop"),
     ('{"status": "answered", "claims": []}', "length")],
)
def test_unusable_replies_are_502(
    ai_client: TestClient, auth: dict[str, str], groq: FakeGroq, content: str | None, finish: str
) -> None:
    groq.reply_text(content, finish)
    response = ai_client.post(URL, json=QUESTION, headers=auth)
    assert (response.status_code, response.json()["detail"]["code"]) == (502, "ai_failed")


@pytest.mark.parametrize("body", [b"<html>", b"{}", b'{"choices": []}', b'{"choices": [{}]}'])
def test_unexpected_provider_bodies_are_502(
    ai_client: TestClient, auth: dict[str, str], groq: FakeGroq, body: bytes
) -> None:
    groq.handler = lambda request: httpx.Response(200, content=body)
    assert ai_client.post(URL, json=QUESTION, headers=auth).status_code == 502


def _certificate_error() -> httpx.ConnectError:
    error = httpx.ConnectError(f"certificate detail {GROQ_KEY}")
    error.__cause__ = ssl.SSLCertVerificationError(f"certificate detail {GROQ_KEY}")
    return error


@pytest.mark.parametrize(
    ("configure", "logged"),
    [
        (lambda g: g.reply_error(_certificate_error()), "ai_failed (certificate_not_trusted)"),
        (lambda g: g.reply_error(httpx.ConnectError(GROQ_KEY)), "ai_failed (connection_failed)"),
        (lambda g: g.reply_error(httpx.ReadError(GROQ_KEY)), "ai_failed (network_error)"),
        (lambda g: g.reply_error(httpx.ReadTimeout(GROQ_KEY)), "ai_timeout (timeout)"),
        (lambda g: g.reply_status(400), "ai_failed (http_400)"),
        (lambda g: g.reply_status(418), "ai_failed (http_other)"),
        (lambda g: g.reply_json_error(400, "json_validate_failed"), "ai_failed (http_400:json_validate_failed)"),
        (lambda g: g.reply_json_error(400, f"new_code_{GROQ_KEY}"), "ai_failed (http_400)"),
        (lambda g: g.reply_json_error(400, ["list"]), "ai_failed (http_400)"),
        (lambda g: g.reply_json_error(401, "invalid_api_key"), "ai_key_rejected (http_401:invalid_api_key)"),
        (lambda g: g.reply_json_error(429, "rate_limit_exceeded"), "ai_rate_limited (http_429:rate_limit_exceeded)"),
        (lambda g: g.reply_text("not json"), "ai_failed (reply_not_json)"),
        (lambda g: g.reply_text("{", "length"), "ai_failed (reply_truncated)"),
        (lambda g: g.reply_text("{}"), "ai_failed (reply_unexpected_shape)"),
    ],
)
def test_diagnostics_are_fixed_codes_in_the_log_only(
    ai_client: TestClient, auth: dict[str, str], groq: FakeGroq, caplog: pytest.LogCaptureFixture, configure, logged: str
) -> None:
    configure(groq)
    response = ai_client.post(URL, json=QUESTION, headers=auth)
    messages = [r.getMessage() for r in caplog.records if r.name == "app.assistant.router"]
    assert messages == [f"AI request failed: {logged}"]
    assert GROQ_KEY not in caplog.text and QUESTION["question"] not in caplog.text
    # The public contract is unchanged: no diagnostic reaches the app.
    assert set(response.json()) == {"detail"}
    assert set(response.json()["detail"]) == {"code", "message"}
    assert logged.split("(")[1].rstrip(")") not in response.text.replace("ai_timeout", "")


@pytest.mark.parametrize("headers", [{}, {"X-ENGRAM-Dev-Key": "wrong-key-wrong-key"}])
def test_development_key_is_required(ai_client: TestClient, groq: FakeGroq, headers: dict[str, str]) -> None:
    assert ai_client.post(URL, json=QUESTION, headers=headers).status_code == 401
    assert groq.requests == []


@pytest.mark.parametrize("method", ["GET", "POST", "PUT", "DELETE", "OPTIONS"])
@pytest.mark.parametrize("path", [URL, "/dev/assistant", "/dev/assistant/", "/dev/assistant/other"])
def test_disabled_api_looks_like_an_unknown_route(
    ai_client: TestClient, auth: dict[str, str], groq: FakeGroq, settings: dict[str, str], method: str, path: str
) -> None:
    settings["ENGRAM_ENV"] = "production"
    response = ai_client.request(method, path, headers=auth, content=b"{bad", follow_redirects=False)
    assert (response.status_code, response.json()) == (404, {"detail": "Not Found"})
    assert "X-ENGRAM-Mode" not in response.headers
    assert groq.requests == []


def test_other_methods_are_405_when_enabled(ai_client: TestClient, auth: dict[str, str]) -> None:
    assert ai_client.get(URL, headers=auth).status_code == 405


@pytest.mark.parametrize("outcome", ["answered", "error"])
def test_nothing_private_is_logged(
    ai_client: TestClient, auth: dict[str, str], groq: FakeGroq, caplog: pytest.LogCaptureFixture, outcome: str
) -> None:
    caplog.set_level(logging.DEBUG)
    if outcome == "answered":
        groq.reply_claims(CLAIM)
    else:
        groq.reply_status(500)
    ai_client.post(URL, json=QUESTION, headers=auth)
    for private in (GROQ_KEY, DEV_KEY, QUESTION["question"], QUOTE, CLAIM["text"]):
        assert private not in caplog.text

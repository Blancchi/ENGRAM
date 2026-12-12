"""Tests for the development-only diary API (Kaneo Task 2.05, Step 4).

All requests use fictional data and a throwaway database per test.
"""

import json
import unicodedata
from collections.abc import Callable
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.diary import GENESIS_HASH, AppendConflictError
from app.diary import router as router_module

DEV_MODE_HEADER = router_module.DEV_MODE_HEADER
NOTICE = "Development-only diary. Not authenticated. Fictional data only. Not vault access."
FIXTURES_FILE = Path(__file__).resolve().parents[3] / "tests" / "fixtures" / "fictional_entries.json"
VALID = {"title": "Planting calamansi seedlings", "content": "We planted six calamansi seedlings."}

# Requests used to probe the gate: (method, path, body).
GATE_PROBES = [
    ("GET", "/dev/entries", None),
    ("POST", "/dev/entries", VALID),
    ("POST", "/dev/entries", "{not json"),
    ("GET", "/dev/entries/verify", None),
    ("GET", "/dev/entries/verify?expected_seq=1", None),
    ("GET", "/dev/entries/1", None),
    ("GET", "/dev/entries/abc", None),
    ("GET", "/dev/entries/1/suggestion", None),
    ("PUT", "/dev/entries", VALID),
    ("PATCH", "/dev/entries/1", VALID),
    ("DELETE", "/dev/entries/1", None),
    ("POST", "/dev/entries/verify", VALID),
    ("OPTIONS", "/dev/entries", None),
]


def send(client: TestClient, method: str, path: str, body: object = None, headers: dict | None = None):
    if isinstance(body, str):
        return client.request(method, path, content=body,
                              headers={**(headers or {}), "Content-Type": "application/json"})
    return client.request(method, path, json=body, headers=headers or {})


def post(client: TestClient, auth: dict[str, str], **fields: object):
    return client.post("/dev/entries", json={**VALID, **fields}, headers=auth)


def assert_hidden(response) -> None:
    """The response a disabled API must give: indistinguishable from an unknown route."""
    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}
    assert DEV_MODE_HEADER not in response.headers


# --- the gate: disabled unless explicitly enabled -----------------------------------------------


@pytest.mark.parametrize(("method", "path", "body"), GATE_PROBES)
def test_disabled_by_default_every_route_is_hidden(
    open_client: Callable[[], TestClient], dev_settings: dict[str, str],
    auth: dict[str, str], method: str, path: str, body: object,
) -> None:
    dev_settings.clear()
    client = open_client()

    assert_hidden(send(client, method, path, body, auth))


def test_head_on_collection_is_hidden_when_disabled(
    open_client: Callable[[], TestClient], dev_settings: dict[str, str], auth: dict[str, str],
) -> None:
    # HEAD responses have no body, so this is checked without assert_hidden().
    dev_settings.clear()
    client = open_client()

    response = client.head("/dev/entries", headers=auth)

    assert response.status_code == 404
    assert DEV_MODE_HEADER not in response.headers


def test_head_on_collection_is_405_when_enabled(api_client: TestClient, auth: dict[str, str]) -> None:
    response = api_client.head("/dev/entries", headers=auth)

    assert response.status_code == 405
    assert response.headers[DEV_MODE_HEADER] == "development-unauthenticated"


@pytest.mark.parametrize("env_value", ["production", "Development", "", "dev", "development "])
def test_wrong_environment_value_hides_the_api(
    open_client: Callable[[], TestClient], dev_settings: dict[str, str],
    auth: dict[str, str], env_value: str,
) -> None:
    dev_settings["ENGRAM_ENV"] = env_value
    client = open_client()

    assert_hidden(client.get("/dev/entries", headers=auth))
    assert_hidden(post(client, auth))


@pytest.mark.parametrize("key", [None, "", "x" * 15])
def test_missing_or_short_key_hides_the_api(
    open_client: Callable[[], TestClient], dev_settings: dict[str, str], key: str | None,
) -> None:
    if key is None:
        del dev_settings["ENGRAM_DEV_API_KEY"]
    else:
        dev_settings["ENGRAM_DEV_API_KEY"] = key
    client = open_client()

    assert_hidden(client.get("/dev/entries", headers={router_module.DEV_KEY_HEADER: key or ""}))


def test_tables_are_created_only_when_enabled_at_startup(
    open_client: Callable[[], TestClient], dev_settings: dict[str, str], init_calls: list[int],
) -> None:
    open_client()

    assert init_calls == [1]


def test_no_tables_are_created_when_disabled_at_startup(
    open_client: Callable[[], TestClient], dev_settings: dict[str, str], init_calls: list[int],
) -> None:
    dev_settings.clear()
    open_client()

    assert init_calls == []


def test_enabling_after_startup_does_not_open_the_api(
    open_client: Callable[[], TestClient], dev_settings: dict[str, str], dev_key: str, auth: dict[str, str],
) -> None:
    dev_settings.clear()
    client = open_client()
    dev_settings.update({"ENGRAM_ENV": "development", "ENGRAM_DEV_API_KEY": dev_key})

    assert_hidden(client.get("/dev/entries", headers=auth))


def test_switching_to_production_after_startup_closes_the_api(
    api_client: TestClient, dev_settings: dict[str, str], auth: dict[str, str],
) -> None:
    assert api_client.get("/dev/entries", headers=auth).status_code == 200
    dev_settings["ENGRAM_ENV"] = "production"

    assert_hidden(api_client.get("/dev/entries", headers=auth))


@pytest.mark.parametrize("headers", [{}, {"X-ENGRAM-Dev-Key": "wrong-key-0123456789"}, {"X-ENGRAM-Dev-Key": ""}])
def test_missing_or_wrong_key_is_rejected(api_client: TestClient, headers: dict[str, str]) -> None:
    response = api_client.get("/dev/entries", headers=headers)

    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid or missing development key"}


def test_wrong_key_writes_nothing(api_client: TestClient, auth: dict[str, str]) -> None:
    assert api_client.post("/dev/entries", json=VALID, headers={"X-ENGRAM-Dev-Key": "nope"}).status_code == 401

    assert api_client.get("/dev/entries", headers=auth).json()["count"] == 0


def test_key_is_never_echoed(api_client: TestClient, auth: dict[str, str], dev_key: str) -> None:
    responses = [
        post(api_client, auth),
        api_client.get("/dev/entries", headers=auth),
        api_client.get("/dev/entries/99", headers=auth),
        api_client.get("/dev/entries", headers={"X-ENGRAM-Dev-Key": dev_key + "x"}),
        api_client.post("/dev/entries", content="{bad", headers=auth),
    ]
    for response in responses:
        assert dev_key not in response.text
        assert all(dev_key not in value for value in response.headers.values())


# --- create --------------------------------------------------------------------------------------


def test_create_returns_the_entry_with_notice_and_header(api_client: TestClient, auth: dict[str, str]) -> None:
    response = post(api_client, auth, created_at="2024-01-03T07:15:00+08:00")

    assert response.status_code == 201
    assert response.headers[DEV_MODE_HEADER] == "development-unauthenticated"
    body = response.json()
    assert body["notice"] == NOTICE
    entry = body["entry"]
    assert set(entry) == {"append_seq", "created_at", "appended_at", "title", "content",
                          "writing_mode", "prev_hash", "entry_hash"}
    assert (entry["append_seq"], entry["prev_hash"]) == (1, GENESIS_HASH)
    assert entry["created_at"] == "2024-01-03T07:15:00+08:00"
    assert entry["writing_mode"] == "verbatim"
    assert body["suggestion"] is None


def test_entries_are_linked(api_client: TestClient, auth: dict[str, str]) -> None:
    first = post(api_client, auth).json()["entry"]
    second = post(api_client, auth, title="Second").json()["entry"]

    assert second["append_seq"] == 2
    assert second["prev_hash"] == first["entry_hash"]


def test_content_and_title_are_stored_exactly(api_client: TestClient, auth: dict[str, str]) -> None:
    content = f"{unicodedata.normalize('NFD', 'Café')} visit\r\n\r\n  two  spaces  \U0001F33A  "
    created = post(api_client, auth, title="  Exact  ", content=content).json()["entry"]

    stored = api_client.get(f"/dev/entries/{created['append_seq']}", headers=auth).json()["entry"]
    assert stored["content"] == content
    assert stored["title"] == "  Exact  "


def test_created_at_with_z_is_stored_as_sent(api_client: TestClient, auth: dict[str, str]) -> None:
    entry = post(api_client, auth, created_at="2026-12-12T01:02:03.456Z").json()["entry"]

    assert entry["created_at"] == "2026-12-12T01:02:03.456Z"


def test_created_at_defaults_to_appended_at(api_client: TestClient, auth: dict[str, str]) -> None:
    entry = post(api_client, auth).json()["entry"]

    assert entry["created_at"] == entry["appended_at"]


# --- Light Fix suggestions (never stored) ------------------------------------------------------


def test_light_fix_returns_a_suggestion_and_keeps_the_original(api_client: TestClient, auth: dict[str, str]) -> None:
    original = "we planted six calamansi seedlings ,the children argued."
    body = post(api_client, auth, content=original, writing_mode="light_fix").json()

    assert body["entry"]["content"] == original
    suggestion = body["suggestion"]
    assert suggestion["corrected"] == "We planted six calamansi seedlings, the children argued."
    assert suggestion["has_changes"] is True
    assert "[-" in suggestion["diff"] and "{+" in suggestion["diff"]
    assert "family" in suggestion["topics"]
    stored = api_client.get("/dev/entries/1", headers=auth).json()["entry"]
    assert stored["content"] == original


@pytest.mark.parametrize("mode", ["verbatim", "review"])
def test_other_modes_return_no_suggestion(api_client: TestClient, auth: dict[str, str], mode: str) -> None:
    body = post(api_client, auth, writing_mode=mode).json()

    assert body["entry"]["writing_mode"] == mode
    assert body["suggestion"] is None


def test_suggestion_failure_saves_nothing(
    api_client: TestClient, auth: dict[str, str], monkeypatch: pytest.MonkeyPatch
) -> None:
    def broken_pipeline(_content: str):
        raise RuntimeError("simulated pipeline failure")

    monkeypatch.setattr(router_module, "process_text", broken_pipeline)

    response = post(api_client, auth, content="we planted seedlings.", writing_mode="light_fix")

    assert response.status_code == 500
    assert response.json() == {"detail": "Suggestion could not be generated; nothing was written."}
    assert response.headers[DEV_MODE_HEADER] == "development-unauthenticated"
    assert api_client.get("/dev/entries", headers=auth).json()["count"] == 0
    # Modes that need no suggestion are unaffected by the broken pipeline.
    assert post(api_client, auth, writing_mode="verbatim").status_code == 201


def test_suggestion_endpoint_does_not_change_stored_content(api_client: TestClient, auth: dict[str, str]) -> None:
    original = "i dont know teh answer."
    post(api_client, auth, content=original)

    response = api_client.get("/dev/entries/1/suggestion", headers=auth)

    assert response.status_code == 200
    assert response.json()["suggestion"]["corrected"] == "I don't know the answer."
    assert api_client.get("/dev/entries/1", headers=auth).json()["entry"]["content"] == original
    assert api_client.get("/dev/entries/verify", headers=auth).json()["valid"] is True


def test_suggestion_for_missing_entry_is_404(api_client: TestClient, auth: dict[str, str]) -> None:
    response = api_client.get("/dev/entries/5/suggestion", headers=auth)

    assert response.status_code == 404
    assert response.headers[DEV_MODE_HEADER] == "development-unauthenticated"


# --- validation (422, nothing written) -------------------------------------------------------------


@pytest.mark.parametrize(
    "payload",
    [
        {**VALID, "writing_mode": "lightfix"},
        {**VALID, "entry_hash": "f" * 64},
        {**VALID, "title": "   "},
        {**VALID, "content": "\n\t "},
        {**VALID, "title": "x" * 201},
        {**VALID, "content": "x" * 20_001},
        {**VALID, "created_at": "2024-01-03T07:15:00"},
        {**VALID, "created_at": "yesterday"},
        {**VALID, "title": 123},
        {"title": "Only a title"},
        [VALID],
        "{not json",
        "",
    ],
)
def test_invalid_payloads_are_rejected_and_nothing_is_written(
    api_client: TestClient, auth: dict[str, str], payload: object
) -> None:
    response = send(api_client, "POST", "/dev/entries", payload if not isinstance(payload, list) else json.dumps(payload), auth)

    assert response.status_code == 422
    assert response.headers[DEV_MODE_HEADER] == "development-unauthenticated"
    assert api_client.get("/dev/entries", headers=auth).json()["count"] == 0


def test_validation_errors_do_not_echo_the_content(api_client: TestClient, auth: dict[str, str]) -> None:
    secret_text = "fictional-private-sentence-xyz"
    response = post(api_client, auth, content=secret_text, writing_mode="lightfix")

    assert response.status_code == 422
    assert secret_text not in response.text


# --- list and get ----------------------------------------------------------------------------------


def test_list_returns_entries_in_chain_order(api_client: TestClient, auth: dict[str, str]) -> None:
    for title in ("One", "Two", "Three"):
        post(api_client, auth, title=title)

    body = api_client.get("/dev/entries", headers=auth).json()

    assert body["notice"] == NOTICE
    assert body["count"] == 3
    assert [e["title"] for e in body["entries"]] == ["One", "Two", "Three"]
    assert [e["append_seq"] for e in body["entries"]] == [1, 2, 3]


def test_get_missing_entry_is_404_with_dev_header(api_client: TestClient, auth: dict[str, str]) -> None:
    response = api_client.get("/dev/entries/7", headers=auth)

    assert response.status_code == 404
    assert response.json() == {"detail": "Entry not found"}
    assert response.headers[DEV_MODE_HEADER] == "development-unauthenticated"


@pytest.mark.parametrize("path", ["/dev/entries/0", "/dev/entries/-1", "/dev/entries/abc"])
def test_invalid_sequence_numbers_are_422(api_client: TestClient, auth: dict[str, str], path: str) -> None:
    assert api_client.get(path, headers=auth).status_code == 422


def test_unknown_subpath_is_404_when_enabled(api_client: TestClient, auth: dict[str, str]) -> None:
    response = api_client.get("/dev/entries/1/unknown", headers=auth)

    assert response.status_code == 404


# --- verify and checkpoints ---------------------------------------------------------------------


def test_verify_empty_chain(api_client: TestClient, auth: dict[str, str]) -> None:
    body = api_client.get("/dev/entries/verify", headers=auth).json()

    assert body["valid"] is True
    assert (body["checked"], body["tip_seq"], body["tip_hash"]) == (0, None, None)
    assert body["checkpoint_checked"] is False


def test_verify_reports_the_tip(api_client: TestClient, auth: dict[str, str]) -> None:
    post(api_client, auth)
    last = post(api_client, auth, title="Second").json()["entry"]

    body = api_client.get("/dev/entries/verify", headers=auth).json()

    assert body["valid"] is True
    assert (body["checked"], body["tip_seq"], body["tip_hash"]) == (2, 2, last["entry_hash"])


def test_verify_with_matching_checkpoint(api_client: TestClient, auth: dict[str, str]) -> None:
    first = post(api_client, auth).json()["entry"]
    post(api_client, auth, title="Second")

    body = api_client.get("/dev/entries/verify",
                          params={"expected_seq": 1, "expected_hash": first["entry_hash"]}, headers=auth).json()

    assert body["valid"] is True
    assert body["checkpoint_checked"] is True


def test_verify_with_mismatched_checkpoint(api_client: TestClient, auth: dict[str, str]) -> None:
    post(api_client, auth)

    body = api_client.get("/dev/entries/verify",
                          params={"expected_seq": 3, "expected_hash": "a" * 64}, headers=auth).json()

    assert body["valid"] is False
    assert (body["reason"], body["first_invalid_seq"]) == ("checkpoint_mismatch", 3)


@pytest.mark.parametrize(
    "params",
    [{"expected_seq": 1}, {"expected_hash": "a" * 64}, {"expected_seq": 0, "expected_hash": "a" * 64},
     {"expected_seq": 1, "expected_hash": "A" * 64}, {"expected_seq": 1, "expected_hash": "abc"}],
)
def test_verify_rejects_incomplete_or_malformed_checkpoints(
    api_client: TestClient, auth: dict[str, str], params: dict[str, object]
) -> None:
    assert api_client.get("/dev/entries/verify", params=params, headers=auth).status_code == 422


# --- integrity and conflicts -------------------------------------------------------------------


def test_append_onto_tampered_chain_is_409_and_writes_nothing(
    api_client: TestClient, auth: dict[str, str], api_engine: Engine
) -> None:
    for title in ("One", "Two", "Three"):
        post(api_client, auth, title=title)
    with api_engine.begin() as conn:  # simulate direct file access in this throwaway database
        conn.execute(text("DROP TRIGGER diary_entries_no_update"))
        conn.execute(text("UPDATE diary_entries SET content = 'tampered' WHERE append_seq = 2"))

    response = post(api_client, auth, title="Four")

    assert response.status_code == 409
    assert response.json()["detail"]["first_invalid_seq"] == 2
    assert response.json()["detail"]["reason"] == "hash_mismatch"
    assert api_client.get("/dev/entries", headers=auth).json()["count"] == 3
    verify = api_client.get("/dev/entries/verify", headers=auth).json()
    assert (verify["valid"], verify["first_invalid_seq"]) == (False, 2)


def test_append_conflict_is_409(
    api_client: TestClient, auth: dict[str, str], monkeypatch: pytest.MonkeyPatch
) -> None:
    def conflict(*_args, **_kwargs):
        raise AppendConflictError("simulated")

    monkeypatch.setattr(router_module, "append_entry", conflict)

    response = post(api_client, auth)

    assert response.status_code == 409
    assert "nothing was written" in response.json()["detail"]


# --- append-only -------------------------------------------------------------------------------


@pytest.mark.parametrize("method", ["PUT", "PATCH", "DELETE"])
@pytest.mark.parametrize("path", ["/dev/entries", "/dev/entries/1"])
def test_update_and_delete_methods_are_405(
    api_client: TestClient, auth: dict[str, str], method: str, path: str
) -> None:
    post(api_client, auth)

    response = api_client.request(method, path, json=VALID, headers=auth)

    assert response.status_code == 405
    assert api_client.get("/dev/entries/1", headers=auth).json()["entry"]["content"] == VALID["content"]


# --- fictional fixtures ------------------------------------------------------------------------


def test_fictional_fixture_entries_round_trip(api_client: TestClient, auth: dict[str, str]) -> None:
    fixtures = {e["id"]: e for e in json.loads(FIXTURES_FILE.read_text(encoding="utf-8"))["entries"]}
    for entry_id in ("E-01", "E-23"):
        fx = fixtures[entry_id]
        response = post(api_client, auth, title=fx["title"], content=fx["content"],
                        writing_mode=fx["writing_mode"], created_at=fx["created_at"])
        assert response.status_code == 201

    entries = api_client.get("/dev/entries", headers=auth).json()["entries"]
    assert [e["content"] for e in entries] == [fixtures["E-01"]["content"], fixtures["E-23"]["content"]]
    assert [e["created_at"] for e in entries] == [fixtures["E-01"]["created_at"], fixtures["E-23"]["created_at"]]
    assert api_client.get("/dev/entries/verify", headers=auth).json()["valid"] is True

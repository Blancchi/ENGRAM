"""TD-01 to TD-04: structural validation of the Task 1.07 fictional fixtures.

These tests check only that the fixture files are complete and consistent.
They do not test any application behaviour, and they do not compute whether an
access scenario's expected decision is correct; the QA lead verifies that
against the rules, and the module tests in tests/test-plan.md will exercise it.
"""

import json
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

import pytest

FIXTURES_DIR = Path(__file__).resolve().parents[3] / "tests" / "fixtures"

ENTRY_FIELDS = {
    "id", "vault", "type", "created_at", "appended_at", "append_seq", "title", "content",
    "tags", "mentions", "writing_mode", "access_policy", "release_date", "corrects_entry_id",
}
SCENARIO_FIELDS = {
    "id", "source", "requester", "action", "target", "question", "evaluated_at",
    "expected_decision", "expected_level", "expected_count", "expected_evidence",
    "rules", "rationale", "response_constraint", "excluded_evidence",
}
ENTRY_TYPES = {"diary", "letter", "legacy_lesson"}
WRITING_MODES = {"verbatim", "light_fix", "review"}
ACCESS_LEVELS = {"existence", "summary", "full"}
ACTIONS = {"read_entry", "update_policy", "ask_ai"}
SOURCES = {"handout", "engram"}
PERSON_ROLES = {"owner", "beneficiary", "release_verifier", "unregistered"}
VAULT_STATUSES = {"released", "sealed"}
HANDOUT_SCENARIO_IDS = {f"HS-0{n}" for n in range(1, 7)}


def _load(name: str) -> dict[str, Any]:
    with (FIXTURES_DIR / name).open(encoding="utf-8") as handle:
        return json.load(handle)


@pytest.fixture(scope="module")
def entries_doc() -> dict[str, Any]:
    return _load("fictional_entries.json")


@pytest.fixture(scope="module")
def scenarios_doc() -> dict[str, Any]:
    return _load("access_scenarios.json")


def _is_aware_timestamp(value: Any) -> bool:
    try:
        return datetime.fromisoformat(value).tzinfo is not None
    except (TypeError, ValueError):
        return False


def _ts(value: str) -> datetime:
    return datetime.fromisoformat(value)


# --- TD-01: required fields and types -------------------------------------------------


def test_td01_entries_have_required_fields_and_valid_values(entries_doc: dict[str, Any]) -> None:
    for entry in entries_doc["entries"]:
        assert set(entry) == ENTRY_FIELDS, entry["id"]
        assert entry["type"] in ENTRY_TYPES, entry["id"]
        assert entry["writing_mode"] in WRITING_MODES, entry["id"]
        assert isinstance(entry["title"], str) and entry["title"].strip(), entry["id"]
        assert isinstance(entry["content"], str) and entry["content"].strip(), entry["id"]
        assert isinstance(entry["tags"], list), entry["id"]
        assert all(isinstance(tag, str) and tag for tag in entry["tags"]), entry["id"]
        assert isinstance(entry["mentions"], list), entry["id"]
        assert isinstance(entry["append_seq"], int), entry["id"]

        policy = entry["access_policy"]
        assert set(policy) == {"owner_only", "grants", "denies"}, entry["id"]
        assert isinstance(policy["owner_only"], bool), entry["id"]
        for grant in policy["grants"]:
            assert set(grant) == {"beneficiary", "level", "available_from"}, entry["id"]
            assert grant["level"] in ACCESS_LEVELS, entry["id"]
        for deny in policy["denies"]:
            assert set(deny) == {"beneficiary"}, entry["id"]


def test_td01_people_vaults_and_scenarios_have_required_fields(
    entries_doc: dict[str, Any], scenarios_doc: dict[str, Any]
) -> None:
    for person in entries_doc["people"]:
        assert set(person) == {"id", "name", "role", "relationship", "registered"}
        assert person["role"] in PERSON_ROLES, person["id"]
    for vault in entries_doc["vaults"]:
        assert vault["status"] in VAULT_STATUSES, vault["id"]
        assert isinstance(vault["trigger_verified"], bool), vault["id"]
        assert isinstance(vault["policy_frozen"], bool), vault["id"]
    for scenario in scenarios_doc["scenarios"]:
        assert set(scenario) == SCENARIO_FIELDS, scenario["id"]
        assert scenario["source"] in SOURCES, scenario["id"]
        assert scenario["action"] in ACTIONS, scenario["id"]
        assert scenario["rationale"].strip(), scenario["id"]
        assert scenario["rules"], scenario["id"]
        assert scenario["expected_level"] is None or scenario["expected_level"] in ACCESS_LEVELS
        count = scenario["expected_count"]
        assert count is None or (isinstance(count, int) and count >= 0), scenario["id"]
        assert isinstance(scenario["expected_evidence"], list), scenario["id"]


# --- TD-02: unique identifiers ---------------------------------------------------------


@pytest.mark.parametrize(
    ("document", "collection"),
    [
        ("fictional_entries.json", "people"),
        ("fictional_entries.json", "vaults"),
        ("fictional_entries.json", "entries"),
        ("access_scenarios.json", "scenarios"),
    ],
)
def test_td02_ids_are_unique(document: str, collection: str) -> None:
    ids = [item["id"] for item in _load(document)[collection]]

    assert len(ids) == len(set(ids)), f"duplicate IDs in {collection}"


# --- TD-03: references resolve and fields are consistent -------------------------------


def test_td03_entry_references_resolve(entries_doc: dict[str, Any]) -> None:
    people = {p["id"]: p for p in entries_doc["people"]}
    vaults = {v["id"]: v for v in entries_doc["vaults"]}
    entries = {e["id"]: e for e in entries_doc["entries"]}
    beneficiaries = {pid for pid, p in people.items() if p["role"] == "beneficiary"}

    for vault in vaults.values():
        assert vault["owner"] in people, vault["id"]
        assert vault["verified_by"] is None or vault["verified_by"] in people, vault["id"]
        assert vault["trigger_verified"] == (vault["verified_by"] is not None), vault["id"]

    for entry in entries.values():
        assert entry["vault"] in vaults, entry["id"]
        assert set(entry["mentions"]) <= set(people), entry["id"]
        policy = entry["access_policy"]
        for rule in policy["grants"] + policy["denies"]:
            assert rule["beneficiary"] in beneficiaries, entry["id"]
        if policy["owner_only"]:
            assert policy["grants"] == [], f"{entry['id']} is owner-only but has grants"
        if entry["release_date"] is not None:
            assert entry["type"] == "letter", f"{entry['id']}: release_date is a letter-level seal"

        original_id = entry["corrects_entry_id"]
        if original_id is not None:
            assert original_id in entries, entry["id"]
            assert original_id != entry["id"], entry["id"]
            original = entries[original_id]
            assert original["corrects_entry_id"] is None, "corrections must target an original"
            assert _ts(original["created_at"]) < _ts(entry["created_at"]), entry["id"]
            assert original["append_seq"] < entry["append_seq"], (
                f"{entry['id']} must be appended after the entry it corrects"
            )


def test_td03_scenario_references_resolve(
    entries_doc: dict[str, Any], scenarios_doc: dict[str, Any]
) -> None:
    people = {p["id"] for p in entries_doc["people"]}
    vaults = {v["id"] for v in entries_doc["vaults"]}
    entries = {e["id"] for e in entries_doc["entries"]}

    for scenario in scenarios_doc["scenarios"]:
        assert scenario["requester"] in people, scenario["id"]
        if scenario["action"] == "ask_ai":
            assert scenario["target"] in vaults, scenario["id"]
            assert scenario["question"], scenario["id"]
        else:
            assert scenario["target"] in entries, scenario["id"]
        evidence = set(scenario["expected_evidence"])
        excluded = set(scenario["excluded_evidence"])
        assert evidence <= entries and excluded <= entries, scenario["id"]
        assert not evidence & excluded, f"{scenario['id']}: evidence overlaps excluded evidence"


def test_td03_expected_level_matches_decision(scenarios_doc: dict[str, Any]) -> None:
    for scenario in scenarios_doc["scenarios"]:
        if scenario["expected_decision"] == "ALLOW":
            assert scenario["expected_level"] in ACCESS_LEVELS, scenario["id"]
        else:
            assert scenario["expected_level"] is None, scenario["id"]
            assert scenario["expected_evidence"] == [], scenario["id"]


# --- TD-04: counts, formats, card criteria, coverage ------------------------------------


def test_td04_minimum_counts(entries_doc: dict[str, Any], scenarios_doc: dict[str, Any]) -> None:
    assert len(entries_doc["entries"]) >= 20
    assert len(scenarios_doc["scenarios"]) >= 6


def test_td04_timestamps_are_iso8601_with_offset(
    entries_doc: dict[str, Any], scenarios_doc: dict[str, Any]
) -> None:
    assert _is_aware_timestamp(entries_doc["_meta"]["reference_clock"])
    assert entries_doc["_meta"]["reference_clock"] == scenarios_doc["_meta"]["reference_clock"]

    for entry in entries_doc["entries"]:
        assert _is_aware_timestamp(entry["created_at"]), entry["id"]
        assert _is_aware_timestamp(entry["appended_at"]), entry["id"]
        assert entry["release_date"] is None or _is_aware_timestamp(entry["release_date"])
        for grant in entry["access_policy"]["grants"]:
            available_from = grant["available_from"]
            assert available_from is None or _is_aware_timestamp(available_from), entry["id"]
    for scenario in scenarios_doc["scenarios"]:
        evaluated_at = scenario["evaluated_at"]
        assert evaluated_at is None or _is_aware_timestamp(evaluated_at), scenario["id"]


def test_td04_expected_decisions_use_allowed_values(scenarios_doc: dict[str, Any]) -> None:
    allowed = set(scenarios_doc["_meta"]["allowed_decisions"])
    decisions = {s["expected_decision"] for s in scenarios_doc["scenarios"]}

    assert decisions <= allowed
    assert {"ALLOW", "DENY", "REJECT"} <= decisions, "scenarios must cover allow, deny and reject"


def test_td04_fixtures_are_marked_fictional(
    entries_doc: dict[str, Any], scenarios_doc: dict[str, Any]
) -> None:
    assert entries_doc["_meta"]["fictional"] is True
    assert scenarios_doc["_meta"]["fictional"] is True


def test_td04_ac3_family_and_business_tags_present(entries_doc: dict[str, Any]) -> None:
    tags = {tag for entry in entries_doc["entries"] for tag in entry["tags"]}

    assert {"family", "business"} <= tags


def test_td04_ac3_dataset_has_exactly_one_sealed_letter(entries_doc: dict[str, Any]) -> None:
    """Kaneo 1.07 AC-3 asks for one letter with a release date.

    This is a constraint on this fictional dataset only. ENGRAM itself must
    support any number of sealed letters.
    """
    sealed = [e for e in entries_doc["entries"] if e["release_date"] is not None]

    assert len(sealed) == 1
    assert sealed[0]["type"] == "letter"


def test_td04_ac4_all_six_handout_scenarios_present(scenarios_doc: dict[str, Any]) -> None:
    handout = {s["id"] for s in scenarios_doc["scenarios"] if s["source"] == "handout"}

    assert handout == HANDOUT_SCENARIO_IDS


def test_td04_append_order_is_explicit_and_independent_of_created_at(
    entries_doc: dict[str, Any],
) -> None:
    chain = sorted(entries_doc["entries"], key=lambda e: e["append_seq"])

    assert [e["append_seq"] for e in chain] == list(range(1, len(chain) + 1))
    for entry in chain:
        assert _ts(entry["appended_at"]) >= _ts(entry["created_at"]), entry["id"]
    for earlier, later in zip(chain, chain[1:]):
        assert _ts(later["appended_at"]) > _ts(earlier["appended_at"]), later["id"]
    assert any(
        _ts(later["created_at"]) < _ts(earlier["created_at"])
        for i, earlier in enumerate(chain)
        for later in chain[i + 1:]
    ), "the dataset must include a backdated entry appended after a newer one"


def test_td04_business_denial_is_actually_tested(
    entries_doc: dict[str, Any], scenarios_doc: dict[str, Any]
) -> None:
    conflicted_business = {
        entry["id"]
        for entry in entries_doc["entries"]
        if "business" in entry["tags"]
        and {g["beneficiary"] for g in entry["access_policy"]["grants"]}
        & {d["beneficiary"] for d in entry["access_policy"]["denies"]}
    }

    assert conflicted_business, "a business entry needs a grant and a deny for the same person"
    assert any(
        s["expected_decision"] == "DENY" and s["target"] in conflicted_business
        for s in scenarios_doc["scenarios"]
    )


def test_td04_release_boundary_scenarios_exist(
    entries_doc: dict[str, Any], scenarios_doc: dict[str, Any]
) -> None:
    letter = next(e for e in entries_doc["entries"] if e["release_date"] is not None)
    release = _ts(letter["release_date"])
    on_letter = [
        s for s in scenarios_doc["scenarios"]
        if s["target"] == letter["id"] and s["evaluated_at"] is not None
    ]

    assert any(
        _ts(s["evaluated_at"]) == release - timedelta(seconds=1) and s["expected_decision"] == "DENY"
        for s in on_letter
    ), "missing DENY scenario one second before the release date"
    assert any(
        _ts(s["evaluated_at"]) == release and s["expected_decision"] == "ALLOW"
        for s in on_letter
    ), "missing ALLOW scenario exactly at the release date"


def test_td04_scenarios_cover_all_access_levels(scenarios_doc: dict[str, Any]) -> None:
    levels = {s["expected_level"] for s in scenarios_doc["scenarios"]} - {None}

    assert levels == ACCESS_LEVELS

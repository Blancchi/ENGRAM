"""Tests for process_text and pipeline-wide properties (test plan IP-01 to IP-05).

Uses the fictional Task 1.07 fixtures as read-only input.
"""

import copy
import dataclasses
import json
import os
import subprocess
import sys
from pathlib import Path
from typing import Any

import pytest

from app.pipeline import ProcessedText, process_text

BACKEND_DIR = Path(__file__).resolve().parents[2]
FIXTURES_FILE = BACKEND_DIR.parent / "tests" / "fixtures" / "fictional_entries.json"


@pytest.fixture(scope="module")
def fixtures() -> dict[str, Any]:
    with FIXTURES_FILE.open(encoding="utf-8") as handle:
        return json.load(handle)


@pytest.fixture(scope="module")
def entries(fixtures: dict[str, Any]) -> dict[str, dict[str, Any]]:
    return {entry["id"]: entry for entry in fixtures["entries"]}


@pytest.fixture(scope="module")
def first_names(fixtures: dict[str, Any]) -> dict[str, str]:
    """Map each fictional beneficiary ID to their first name (for example BEN-04 to Maria)."""
    return {
        person["id"]: person["name"].split()[0]
        for person in fixtures["people"]
        if person["role"] == "beneficiary"
    }


def test_full_pipeline_on_a_messy_entry() -> None:
    original = "  we met teh  supplier ,maria said\r\n\r\n\r\ni dont mind.  "

    result = process_text(original, known_names=("Maria",))

    assert result.original == original
    assert result.normalized == "we met teh supplier ,maria said\n\ni dont mind."
    assert result.corrected == "We met the supplier, maria said\n\nI don't mind."
    assert result.extraction.topics == ("business",)
    assert result.extraction.names == ()  # lowercase "maria" is not the name "Maria"
    assert result.diff.has_changes


def test_ip03_original_is_preserved_exactly(entries: dict[str, dict[str, Any]]) -> None:
    original = entries["E-06"]["content"]

    result = process_text(original)

    assert result.original is original


def test_ip04_derived_values_are_separate_fields(entries: dict[str, dict[str, Any]]) -> None:
    result = process_text(entries["E-16"]["content"])

    assert [f.name for f in dataclasses.fields(ProcessedText)] == [
        "original", "normalized", "corrected", "extraction", "diff",
    ]
    assert result.original == entries["E-16"]["content"]


def test_ip05_steps_run_in_the_documented_order() -> None:
    original = "teh   end"

    result = process_text(original)

    assert result.normalized == "teh end"  # step 1 ran on the original
    assert result.corrected == "The end"  # step 3 ran on the normalized text
    # Step 4 compares the raw original, so the removed extra spaces are visible too.
    assert result.diff.render() == "[-teh   -]{+The +}end"


def test_ip01_fixture_entries_are_not_modified(
    entries: dict[str, dict[str, Any]], first_names: dict[str, str]
) -> None:
    snapshot = copy.deepcopy(entries)
    names = list(first_names.values())

    for entry in entries.values():
        process_text(entry["content"], known_names=names)

    assert entries == snapshot
    assert names == list(first_names.values())


def test_ip01_results_are_immutable() -> None:
    result = process_text("Maria sang.", known_names=("Maria",))

    with pytest.raises(dataclasses.FrozenInstanceError):
        result.corrected = "changed"  # type: ignore[misc]
    with pytest.raises(dataclasses.FrozenInstanceError):
        result.extraction.names = ()  # type: ignore[misc]
    assert isinstance(result.extraction.names, tuple)
    assert isinstance(result.diff.segments, tuple)


def test_ip02_same_input_gives_the_same_output(entries: dict[str, dict[str, Any]]) -> None:
    text = entries["E-23"]["content"]

    results = [process_text(text, known_names=("Maria",)) for _ in range(3)]

    assert results[0] == results[1] == results[2]


def test_ip02_output_does_not_depend_on_hash_seed() -> None:
    script = (
        "from app.pipeline import process_text\n"
        "r = process_text('Mom met teh supplier; the family cooked adobo at home.',"
        " known_names=['Maria', 'Marco'])\n"
        "print(repr(r))\n"
    )
    outputs = []
    for seed in ("1", "2"):
        completed = subprocess.run(
            [sys.executable, "-c", script],
            cwd=BACKEND_DIR,
            env={**os.environ, "PYTHONHASHSEED": seed},
            capture_output=True,
            text=True,
            timeout=60,
            check=True,
        )
        outputs.append(completed.stdout)

    assert outputs[0] == outputs[1]
    assert "family" in outputs[0]


def test_names_match_the_fixture_mentions(
    entries: dict[str, dict[str, Any]], first_names: dict[str, str]
) -> None:
    for entry_id in ("E-25", "E-26"):
        entry = entries[entry_id]
        expected = tuple(first_names[person_id] for person_id in entry["mentions"])

        result = process_text(entry["content"], known_names=first_names.values())

        assert result.extraction.names == expected, entry_id


def test_business_entry_has_business_and_family_topics(entries: dict[str, dict[str, Any]]) -> None:
    result = process_text(entries["E-23"]["content"])

    assert "business" in result.extraction.topics
    assert "family" in result.extraction.topics


@pytest.mark.parametrize("original", ["", "   \n\t "])
def test_empty_entry_gives_empty_derived_values(original: str) -> None:
    result = process_text(original, known_names=("Maria",))

    assert result.original == original
    assert result.normalized == result.corrected == ""
    assert result.extraction.names == result.extraction.topics == ()

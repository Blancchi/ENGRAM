"""Tests for diff_text (pipeline step 4)."""

import pytest

from app.pipeline import diff_text


def test_identical_texts_have_no_changes() -> None:
    text = "Maria played the piano."

    result = diff_text(text, text)

    assert not result.has_changes
    assert result.changes == ()
    assert result.render() == text


def test_replacement_is_shown_with_offsets() -> None:
    original = "I recieved the letter."

    result = diff_text(original, "I received the letter.")

    assert len(result.changes) == 1
    change = result.changes[0]
    assert (change.op, change.original, change.corrected) == ("replace", "recieved", "received")
    assert original[change.original_start:change.original_end] == "recieved"
    assert result.render() == "I [-recieved-]{+received+} the letter."


def test_insertion_and_deletion_are_shown() -> None:
    inserted = diff_text("We sang", "We sang loudly")
    deleted = diff_text("We sang loudly", "We sang")

    assert [c.op for c in inserted.changes] == ["insert"]
    assert inserted.render() == "We sang{+ loudly+}"
    assert [c.op for c in deleted.changes] == ["delete"]
    assert deleted.render() == "We sang[- loudly-]"


def test_insert_has_an_empty_span_in_the_original() -> None:
    change = diff_text("ab", "ab cd").changes[0]

    assert change.original_start == change.original_end == 2


def test_multiple_changes_are_listed_in_order() -> None:
    result = diff_text("teh cat , teh dog", "the cat, the dog")

    assert [c.original for c in result.changes] == ["teh", " ", "teh"]
    assert [c.corrected for c in result.changes] == ["the", "", "the"]


def test_segments_rebuild_both_texts_exactly() -> None:
    original, corrected = "we met  teh supplier ,maria", "We met the supplier, maria"

    result = diff_text(original, corrected)

    assert "".join(s.original for s in result.segments) == original
    assert "".join(s.corrected for s in result.segments) == corrected


def test_empty_texts_have_no_segments() -> None:
    result = diff_text("", "")

    assert result.segments == ()
    assert not result.has_changes
    assert result.render() == ""


def test_empty_original_against_text_is_one_insertion() -> None:
    result = diff_text("", "New entry.")

    assert [c.op for c in result.changes] == ["insert"]
    assert result.render() == "{+New entry.+}"


def test_whitespace_only_changes_are_visible() -> None:
    result = diff_text("two  spaces", "two spaces")

    assert result.has_changes
    assert result.render() == "two[-  -]{+ +}spaces"


def test_rejects_non_string_input() -> None:
    with pytest.raises(TypeError):
        diff_text("text", None)  # type: ignore[arg-type]

"""Tests for normalize_text (pipeline step 1)."""

import unicodedata

import pytest

from app.pipeline import normalize_text


def test_collapses_spaces_and_tabs_within_a_line() -> None:
    assert normalize_text("We  planted \t six   seedlings.") == "We planted six seedlings."


def test_trims_each_line_and_the_whole_text() -> None:
    assert normalize_text("   First line.   \n   Second line.   ") == "First line.\nSecond line."


@pytest.mark.parametrize("text", ["Line one.\r\nLine two.", "Line one.\rLine two."])
def test_unifies_line_endings(text: str) -> None:
    assert normalize_text(text) == "Line one.\nLine two."


def test_keeps_a_paragraph_break_but_collapses_extra_blank_lines() -> None:
    text = "Paragraph one.\n\n\n\n   \nParagraph two."

    assert normalize_text(text) == "Paragraph one.\n\nParagraph two."


def test_applies_unicode_nfc_and_replaces_non_breaking_spaces() -> None:
    decomposed = unicodedata.normalize("NFD", "Café visit")

    assert normalize_text(decomposed) == "Café visit"
    assert normalize_text(decomposed) == unicodedata.normalize("NFC", "Café visit")


@pytest.mark.parametrize("text", ["", "   ", "\n\n\t \r\n", "  "])
def test_empty_or_whitespace_only_text_becomes_empty(text: str) -> None:
    assert normalize_text(text) == ""


def test_does_not_change_case_punctuation_or_words() -> None:
    text = "Maria's recital... WOW! (Really?) i think so."

    assert normalize_text(text) == text


def test_is_idempotent() -> None:
    once = normalize_text("  A  b \r\n\r\n\r\n c  ")

    assert normalize_text(once) == once


def test_does_not_modify_the_input() -> None:
    text = "  keep   me  "
    normalize_text(text)

    assert text == "  keep   me  "


@pytest.mark.parametrize("value", [None, 42, b"bytes", ["list"]])
def test_rejects_non_string_input(value: object) -> None:
    with pytest.raises(TypeError):
        normalize_text(value)  # type: ignore[arg-type]

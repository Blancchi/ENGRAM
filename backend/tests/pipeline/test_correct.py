"""Tests for correct_text (pipeline step 3)."""

import re

import pytest

from app.pipeline import TYPO_FIXES, correct_text


def _words(text: str) -> list[str]:
    return re.findall(r"\w+", text.lower())


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("I recieved teh letter.", "I received the letter."),
        ("teh garden grew.", "The garden grew."),
        ("i dont know.", "I don't know."),
        ("We had alot of fun.", "We had a lot of fun."),
    ],
)
def test_fixes_listed_lowercase_typos(text: str, expected: str) -> None:
    assert correct_text(text) == expected


@pytest.mark.parametrize("text", ["Teh garden grew.", "I DONT know.", "TEH END"])
def test_capitalized_and_all_caps_typos_are_left_alone(text: str) -> None:
    assert correct_text(text) == text


@pytest.mark.parametrize(
    "text",
    ["I met Ms. Teh at the market.", "We visited the Im family.", "Im and Teh arrived early."],
)
def test_surnames_that_look_like_typos_are_not_changed(text: str) -> None:
    assert correct_text(text) == text


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Today i cooked.", "Today I cooked."),
        ("I think i'm ready and i've packed.", "I think I'm ready and I've packed."),
        ("Yes, im sure.", "Yes, I'm sure."),
    ],
)
def test_capitalizes_the_pronoun_i(text: str, expected: str) -> None:
    assert correct_text(text) == expected


def test_does_not_touch_i_inside_words_or_i_e() -> None:
    text = "It is fine, i.e. nothing changed in Hawai'i."

    assert correct_text(text) == text


def test_removes_spaces_before_punctuation() -> None:
    assert correct_text("We sang , then danced !") == "We sang, then danced!"


def test_adds_missing_spaces_after_punctuation() -> None:
    assert correct_text("We sang,then danced.Next day we rested.") == (
        "We sang, then danced. Next day we rested."
    )


@pytest.mark.parametrize("text", ["It cost 3.50 pesos at 10:30.", "We met in the U.S.A today.", "Smile :)"])
def test_leaves_decimals_times_abbreviations_and_emoticons_alone(text: str) -> None:
    assert correct_text(text) == text


def test_capitalizes_sentence_and_paragraph_starts() -> None:
    text = "we woke early. the bus was late!\n\nnext day was calm."

    assert correct_text(text) == "We woke early. The bus was late!\n\nNext day was calm."


def test_does_not_capitalize_after_ellipsis_or_abbreviation() -> None:
    text = "We waited... then left. Bring fruit, e.g. mangoes."

    assert correct_text(text) == text


def test_keeps_names_and_already_correct_text_unchanged() -> None:
    text = "Maria and Marco visited Lola in Baguio. It was lovely."

    assert correct_text(text) == text


def test_preserves_meaning() -> None:
    text = "we met teh supplier ,maria said i dont mind."
    corrected = correct_text(text)
    expected_words = [
        TYPO_FIXES.get(word, word).lower() for word in _words(text)
    ]

    assert _words(corrected) == _words(" ".join(expected_words))
    assert corrected == "We met the supplier, maria said I don't mind."


def test_empty_text_stays_empty() -> None:
    assert correct_text("") == ""


@pytest.mark.parametrize(
    "text",
    ["we met teh supplier ,then i left.", "already Correct. Text here!", "x:y and a ,b"],
)
def test_is_idempotent(text: str) -> None:
    once = correct_text(text)

    assert correct_text(once) == once


def test_rejects_non_string_input() -> None:
    with pytest.raises(TypeError):
        correct_text(None)  # type: ignore[arg-type]

"""Tests for extract_names_and_topics (pipeline step 2)."""

import copy
from types import MappingProxyType

import pytest

from app.pipeline import DEFAULT_TOPIC_KEYWORDS, Extraction, extract_names_and_topics

FAMILY = ("Maria", "Marco", "Bayani", "Dalisay")


def test_finds_known_names_in_order_of_first_appearance() -> None:
    text = "Bayani called, then Maria visited Marco."

    result = extract_names_and_topics(text, known_names=FAMILY)

    assert result.names == ("Bayani", "Maria", "Marco")


def test_repeated_names_are_listed_once() -> None:
    text = "Maria laughed. Maria sang. Then Marco and Maria danced."

    result = extract_names_and_topics(text, known_names=FAMILY)

    assert result.names == ("Maria", "Marco")


def test_possessive_names_are_found() -> None:
    result = extract_names_and_topics("Maria's piano recital.", known_names=FAMILY)

    assert result.names == ("Maria",)


def test_name_matching_is_case_sensitive() -> None:
    result = extract_names_and_topics("Please mark the date.", known_names=("Mark",))

    assert result.names == ()


def test_names_inside_longer_words_are_not_matched() -> None:
    result = extract_names_and_topics("Marconi invented the radio.", known_names=FAMILY)

    assert result.names == ()


def test_longer_names_take_precedence_over_shorter_ones() -> None:
    text = "Maria Clara arrived before Maria."

    result = extract_names_and_topics(text, known_names=("Maria", "Maria Clara"))

    assert result.names == ("Maria Clara", "Maria")


def test_without_known_names_no_names_are_extracted() -> None:
    result = extract_names_and_topics("Maria visited Marco.")

    assert result.names == ()


def test_multiple_topics_are_returned_in_table_order() -> None:
    text = "Met the bakery supplier, then cooked adobo for the family."

    result = extract_names_and_topics(text)

    assert result.topics == ("family", "business", "food")


def test_topics_match_case_insensitively_as_whole_words() -> None:
    assert extract_names_and_topics("HOSPITAL visit").topics == ("health", "travel")
    assert extract_names_and_topics("The busy schedule").topics == ()


def test_text_without_keywords_has_no_topics() -> None:
    assert extract_names_and_topics("The weather was mild.").topics == ()


@pytest.mark.parametrize("text", ["", "   ", "\n\n"])
def test_empty_text_gives_an_empty_extraction(text: str) -> None:
    assert extract_names_and_topics(text, known_names=FAMILY) == Extraction()


def test_custom_topic_table_is_used_in_its_own_order() -> None:
    topics = {"music": ("piano", "recital"), "school": ("teacher",)}

    result = extract_names_and_topics("The teacher praised the piano recital.", topic_keywords=topics)

    assert result.topics == ("music", "school")


def test_inputs_are_not_modified() -> None:
    names = ["Maria", "Marco"]
    topics = {"music": ["piano"], "family": ["mom"]}
    names_before, topics_before = copy.deepcopy(names), copy.deepcopy(topics)

    extract_names_and_topics("Mom heard Maria play piano.", known_names=names, topic_keywords=topics)

    assert names == names_before
    assert topics == topics_before


def test_default_topic_table_is_read_only() -> None:
    assert isinstance(DEFAULT_TOPIC_KEYWORDS, MappingProxyType)
    with pytest.raises(TypeError):
        DEFAULT_TOPIC_KEYWORDS["new"] = ("word",)  # type: ignore[index]


def test_rejects_a_single_string_as_known_names() -> None:
    with pytest.raises(TypeError):
        extract_names_and_topics("Maria", known_names="Maria")


@pytest.mark.parametrize("text", ["", "Some text"])
def test_rejects_invalid_topic_keywords_even_for_empty_text(text: str) -> None:
    with pytest.raises(TypeError):
        extract_names_and_topics(text, topic_keywords={"music": "piano"})

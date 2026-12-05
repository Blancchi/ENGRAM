"""Step 2 of the pipeline: rule-based extraction of names and topics (pure).

This is a deterministic keyword matcher, **not** a named-entity recognition
(NER) model. It only finds names it is given and topics whose keywords appear.
"""

import re
from collections.abc import Iterable, Mapping
from types import MappingProxyType

from app.pipeline.models import Extraction

# Default topic table. Order matters: topics are returned in this order.
# Keywords are matched case-insensitively as whole words; there is no
# stemming, so plural forms are listed explicitly.
DEFAULT_TOPIC_KEYWORDS: Mapping[str, tuple[str, ...]] = MappingProxyType({
    "family": (
        "family", "mother", "mom", "father", "dad", "parents", "daughter", "daughters",
        "son", "sons", "child", "children", "grandchild", "grandchildren", "sister",
        "brother", "wife", "husband", "spouse", "lola", "lolo",
    ),
    "business": (
        "business", "bakery", "supplier", "suppliers", "store", "shop", "customer",
        "customers", "sales", "profit", "loan",
    ),
    "health": (
        "health", "hospital", "clinic", "doctor", "nurse", "nurses", "check-up",
        "medicine", "sick", "illness",
    ),
    "finance": (
        "finance", "money", "budget", "savings", "payday", "bills", "debt", "bank",
    ),
    "faith": ("faith", "church", "prayer", "pray", "mass"),
    "travel": ("travel", "trip", "bus", "jeepney", "flight", "visit", "visited", "visiting"),
    "food": (
        "food", "cook", "cooking", "recipe", "breakfast", "lunch", "dinner", "adobo",
        "champorado",
    ),
    "home": ("home", "house", "roof", "garden", "kitchen", "yard", "fence"),
})


def _whole_word(alternatives: Iterable[str], flags: int = 0) -> re.Pattern[str]:
    """Match any alternative as a whole word (not inside a longer word)."""
    joined = "|".join(re.escape(term) for term in alternatives)
    return re.compile(rf"(?<!\w)(?:{joined})(?!\w)", flags)


def _clean_terms(values: Iterable[str], label: str) -> tuple[str, ...]:
    """Validate and de-duplicate terms, keeping their first-seen order."""
    if isinstance(values, str):
        raise TypeError(f"{label} must be a collection of strings, not a single string")
    cleaned: list[str] = []
    for value in values:
        if not isinstance(value, str):
            raise TypeError(f"{label} must contain only strings")
        stripped = value.strip()
        if stripped and stripped not in cleaned:
            cleaned.append(stripped)
    return tuple(cleaned)


def _extract_names(text: str, known_names: tuple[str, ...]) -> tuple[str, ...]:
    if not known_names:
        return ()
    # Longer names first, so "Maria Clara" wins over "Maria" at the same position.
    ordered = sorted(known_names, key=lambda name: (-len(name), known_names.index(name)))
    found: list[str] = []
    for match in _whole_word(ordered).finditer(text):
        name = match.group()
        if name not in found:
            found.append(name)
    return tuple(found)


def _extract_topics(text: str, topic_table: tuple[tuple[str, tuple[str, ...]], ...]) -> tuple[str, ...]:
    return tuple(
        topic
        for topic, terms in topic_table
        if terms and _whole_word(terms, re.IGNORECASE).search(text)
    )


def extract_names_and_topics(
    text: str,
    *,
    known_names: Iterable[str] = (),
    topic_keywords: Mapping[str, Iterable[str]] = DEFAULT_TOPIC_KEYWORDS,
) -> Extraction:
    """Return the known names and the topics that appear in ``text``.

    Names:
        Only names listed in ``known_names`` (for example the vault's
        registered beneficiaries) are found. Matching is case-sensitive and
        whole-word, so "Maria's" matches "Maria" but "Marconi" does not match
        "Marco". Each name appears once, in order of its first appearance.
        Without ``known_names``, no names are returned.

    Topics:
        A topic is included when any of its keywords appears as a whole word,
        case-insensitively. Topics are returned in the order of
        ``topic_keywords``.

    The inputs are only read, never modified. ``known_names`` and each
    keyword collection are read once, so pass a tuple or list: a generator
    would be used up by the call. Arguments are validated even for empty
    text. Empty text returns an empty ``Extraction``.
    """
    if not isinstance(text, str):
        raise TypeError(f"text must be a str, not {type(text).__name__}")
    names = _clean_terms(known_names, "known_names")
    topic_table = tuple(
        (topic, _clean_terms(keywords, f"keywords for topic {topic!r}"))
        for topic, keywords in topic_keywords.items()
    )
    if not text.strip():
        return Extraction()
    return Extraction(
        names=_extract_names(text, names),
        topics=_extract_topics(text, topic_table),
    )

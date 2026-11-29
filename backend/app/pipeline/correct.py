"""Step 3 of the pipeline: conservative, rule-based text correction (pure).

Only small, meaning-preserving fixes are made. There is no AI rewriting and
no external service. The original text is never modified; a corrected copy
is returned.
"""

import re
from types import MappingProxyType

# Whole-word misspellings and their fixes. Only all-lowercase words are matched,
# so capitalized words (which may be names, such as the surname "Teh") and
# all-caps words (which may be acronyms) are left alone.
TYPO_FIXES = MappingProxyType({
    "teh": "the",
    "recieve": "receive",
    "recieved": "received",
    "becuase": "because",
    "wich": "which",
    "freind": "friend",
    "freinds": "friends",
    "thier": "their",
    "untill": "until",
    "tommorow": "tomorrow",
    "definately": "definitely",
    "seperate": "separate",
    "alot": "a lot",
    "dont": "don't",
    "doesnt": "doesn't",
    "didnt": "didn't",
    "isnt": "isn't",
    "im": "I'm",
    "ive": "I've",
})

# Abbreviations after which the next word is not a new sentence.
_ABBREVIATIONS = frozenset({"e.g.", "i.e.", "etc.", "vs.", "mr.", "mrs.", "ms.", "dr.", "st."})

_TYPO_PATTERN = re.compile(
    r"(?<!\w)(?:" + "|".join(re.escape(word) for word in TYPO_FIXES) + r")(?!\w)"
)
# A standalone lowercase "i", alone or in i'm / i've / i'll / i'd, but not "i.e.".
_LOWERCASE_I = re.compile(r"(?<![\w'])i(?=(?:'(?:m|ve|ll|d))?(?![\w']))(?!\.\w)")
# Spaces before punctuation that ends a word (not emoticons such as " :)").
_SPACE_BEFORE_PUNCTUATION = re.compile(r" +([,.!?;:])(?=\s|$|[^\W\d_])")
# A comma, semicolon or colon directly followed by a letter (not "10:30").
_MISSING_SPACE_AFTER_CLAUSE = re.compile(r"([,;:])(?=[^\W\d_])")
# A sentence end glued to the next sentence ("end.Next"), not "U.S.A".
_MISSING_SPACE_AFTER_SENTENCE = re.compile(r"(?<=[a-z])([.!?])(?=[A-Z][a-z])")
# The first letter of the text, of a paragraph, or after a sentence end.
_SENTENCE_START = re.compile(r"(\A|\n\n|[.!?]\s+)([^\W\d_])")


def _fix_typo(match: re.Match[str]) -> str:
    return TYPO_FIXES[match.group()]


def _capitalize_sentence_start(match: re.Match[str]) -> str:
    boundary, letter = match.group(1), match.group(2)
    if boundary and boundary[0] in ".!?":
        before = match.string[: match.start()]
        previous_word = (before.rsplit(None, 1)[-1] if before.split() else "") + boundary[0]
        if before.endswith(".") or previous_word.lower() in _ABBREVIATIONS:
            return match.group()  # ellipsis or abbreviation: not a new sentence
    return boundary + letter.upper()


def correct_text(text: str) -> str:
    """Return a corrected copy of ``text`` using a fixed set of safe rules.

    Rules, applied in this order:

    1. Fix whole-word misspellings from ``TYPO_FIXES``. Only all-lowercase
       words are fixed: "teh" becomes "the", but "Teh" and "TEH" are left
       alone because they may be a name or an acronym.
    2. Capitalize a standalone "i" (and "i'm", "i've", "i'll", "i'd").
    3. Remove spaces before ``, . ! ? ; :``.
    4. Add a missing space after ``, ; :`` before a letter, and after
       ``. ! ?`` when a capitalized word follows.
    5. Capitalize the first letter of the text, of each paragraph and of each
       sentence (not after an ellipsis or a common abbreviation).

    Capitalized words are never changed, which protects names written with
    a capital letter. No rule-based corrector can recognize every possible
    name, so a lowercase word that is both a name and a listed typo would
    still be changed. Word order and repeated punctuation are never changed.
    Empty text returns ``""``. The function is idempotent.
    """
    if not isinstance(text, str):
        raise TypeError(f"text must be a str, not {type(text).__name__}")

    corrected = _TYPO_PATTERN.sub(_fix_typo, text)
    corrected = _LOWERCASE_I.sub("I", corrected)
    corrected = _SPACE_BEFORE_PUNCTUATION.sub(r"\1", corrected)
    corrected = _MISSING_SPACE_AFTER_CLAUSE.sub(r"\1 ", corrected)
    corrected = _MISSING_SPACE_AFTER_SENTENCE.sub(r"\1 ", corrected)
    return _SENTENCE_START.sub(_capitalize_sentence_start, corrected)

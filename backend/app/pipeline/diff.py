"""Step 4 of the pipeline: a word-level diff of original vs corrected text (pure)."""

import re
from difflib import SequenceMatcher
from itertools import accumulate

from app.pipeline.models import DiffSegment, TextDiff

# Words, runs of whitespace and single punctuation marks are separate tokens,
# so joining the tokens always gives back the exact text.
_TOKEN = re.compile(r"\s+|\w+|[^\w\s]")


def _tokenize(text: str) -> tuple[str, ...]:
    return tuple(_TOKEN.findall(text))


def diff_text(original: str, corrected: str) -> TextDiff:
    """Return the word-level differences between ``original`` and ``corrected``.

    The result lists every segment in order: ``equal`` runs and the
    ``insert``, ``delete`` and ``replace`` changes, each with its character
    offsets in the original text. ``TextDiff.render()`` shows the changes
    inline as ``[-removed-]{+added+}``.

    Identical texts give a diff with no changes. Two empty texts give no
    segments at all. Neither input is modified.
    """
    for label, value in (("original", original), ("corrected", corrected)):
        if not isinstance(value, str):
            raise TypeError(f"{label} must be a str, not {type(value).__name__}")

    original_tokens = _tokenize(original)
    corrected_tokens = _tokenize(corrected)
    offsets = (0, *accumulate(len(token) for token in original_tokens))
    matcher = SequenceMatcher(None, original_tokens, corrected_tokens, autojunk=False)

    return TextDiff(
        segments=tuple(
            DiffSegment(
                op=op,
                original="".join(original_tokens[i1:i2]),
                corrected="".join(corrected_tokens[j1:j2]),
                original_start=offsets[i1],
                original_end=offsets[i2],
            )
            for op, i1, i2, j1, j2 in matcher.get_opcodes()
        )
    )

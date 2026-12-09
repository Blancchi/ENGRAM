"""Step 1 of the pipeline: whitespace and Unicode normalization (pure)."""

import re
import unicodedata

# Any whitespace character except a newline (spaces, tabs, non-breaking spaces, ...).
_HORIZONTAL_WHITESPACE = re.compile(r"[^\S\n]+")
# Three or more newlines means two or more blank lines in a row.
_EXTRA_BLANK_LINES = re.compile(r"\n{3,}")


def normalize_text(text: str) -> str:
    """Return a whitespace-normalized copy of ``text``.

    Rules, applied in this order:

    1. Unicode NFC normalization (a decomposed "é" becomes the composed one).
    2. ``\\r\\n`` and ``\\r`` line endings become ``\\n``.
    3. Any run of horizontal whitespace (spaces, tabs, non-breaking spaces)
       becomes a single space, and each line is trimmed.
    4. Two or more blank lines in a row become one blank line, so paragraph
       breaks are kept.
    5. Leading and trailing whitespace of the whole text is removed.

    Letters, case, punctuation and words are never changed. Empty or
    whitespace-only text returns ``""``. The function is idempotent:
    ``normalize_text(normalize_text(t)) == normalize_text(t)``.
    """
    if not isinstance(text, str):
        raise TypeError(f"text must be a str, not {type(text).__name__}")

    composed = unicodedata.normalize("NFC", text)
    unified_newlines = composed.replace("\r\n", "\n").replace("\r", "\n")
    lines = (
        _HORIZONTAL_WHITESPACE.sub(" ", line).strip()
        for line in unified_newlines.split("\n")
    )
    collapsed = _EXTRA_BLANK_LINES.sub("\n\n", "\n".join(lines))
    return collapsed.strip()

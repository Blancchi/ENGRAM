"""Immutable result types for the entry-processing pipeline.

Every type is a frozen dataclass that holds only immutable values (strings,
ints and tuples), so results can be shared freely and never change after
they are created.
"""

from dataclasses import dataclass
from typing import Literal

DiffOp = Literal["equal", "insert", "delete", "replace"]


@dataclass(frozen=True, slots=True)
class Extraction:
    """Names and topics found in a text, each in a stable, documented order."""

    names: tuple[str, ...] = ()
    topics: tuple[str, ...] = ()


@dataclass(frozen=True, slots=True)
class DiffSegment:
    """One run of the diff.

    ``original_start``/``original_end`` are character offsets into the
    original text. For an ``insert`` they are equal (an empty span).
    """

    op: DiffOp
    original: str
    corrected: str
    original_start: int
    original_end: int


@dataclass(frozen=True, slots=True)
class TextDiff:
    """The full diff between an original and a corrected text."""

    segments: tuple[DiffSegment, ...] = ()

    @property
    def changes(self) -> tuple[DiffSegment, ...]:
        """Only the segments that differ (insert, delete, replace)."""
        return tuple(segment for segment in self.segments if segment.op != "equal")

    @property
    def has_changes(self) -> bool:
        return bool(self.changes)

    def render(self) -> str:
        """Inline view of the changes: ``[-removed-]`` and ``{+added+}``.

        Unchanged text is shown as-is, so a diff with no changes renders as
        the original text.
        """
        parts: list[str] = []
        for segment in self.segments:
            if segment.op == "equal":
                parts.append(segment.original)
                continue
            if segment.original:
                parts.append(f"[-{segment.original}-]")
            if segment.corrected:
                parts.append(f"{{+{segment.corrected}+}}")
        return "".join(parts)


@dataclass(frozen=True, slots=True)
class ProcessedText:
    """Everything the pipeline derives from one original text.

    ``original`` is the exact input; the derived values are kept in separate
    fields and never replace it.
    """

    original: str
    normalized: str
    corrected: str
    extraction: Extraction
    diff: TextDiff

"""ENGRAM functional entry-processing pipeline (Kaneo Task 2.04).

Pure functions over immutable text: each returns a new value and changes
nothing. No I/O, no database access, no AI and no shared mutable state.
"""

from app.pipeline.correct import TYPO_FIXES, correct_text
from app.pipeline.diff import diff_text
from app.pipeline.extract import DEFAULT_TOPIC_KEYWORDS, extract_names_and_topics
from app.pipeline.models import DiffSegment, Extraction, ProcessedText, TextDiff
from app.pipeline.normalize import normalize_text
from app.pipeline.process import process_text

__all__ = [
    "DEFAULT_TOPIC_KEYWORDS",
    "DiffSegment",
    "Extraction",
    "ProcessedText",
    "TYPO_FIXES",
    "TextDiff",
    "correct_text",
    "diff_text",
    "extract_names_and_topics",
    "normalize_text",
    "process_text",
]

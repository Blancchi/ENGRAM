"""Composition of the pipeline steps in a fixed order (pure)."""

from collections.abc import Iterable, Mapping

from app.pipeline.correct import correct_text
from app.pipeline.diff import diff_text
from app.pipeline.extract import DEFAULT_TOPIC_KEYWORDS, extract_names_and_topics
from app.pipeline.models import ProcessedText
from app.pipeline.normalize import normalize_text


def process_text(
    original: str,
    *,
    known_names: Iterable[str] = (),
    topic_keywords: Mapping[str, Iterable[str]] = DEFAULT_TOPIC_KEYWORDS,
) -> ProcessedText:
    """Run the pipeline on ``original`` and return every derived value.

    The steps always run in this order, which cannot be configured:

    1. ``normalize_text(original)``
    2. ``extract_names_and_topics(normalized)``
    3. ``correct_text(normalized)``
    4. ``diff_text(original, corrected)``, against the raw original, so the
       diff also shows whitespace changes made by normalization.

    ``known_names`` and ``topic_keywords`` are passed to step 2 and read
    once (pass a tuple or list, not a generator).

    The original text is returned unchanged in ``ProcessedText.original``.
    Nothing is written anywhere: whether the corrected text is used (for
    example as a Light Fix suggestion) is decided by the caller.
    """
    normalized = normalize_text(original)
    extraction = extract_names_and_topics(
        normalized, known_names=known_names, topic_keywords=topic_keywords
    )
    corrected = correct_text(normalized)
    return ProcessedText(
        original=original,
        normalized=normalized,
        corrected=corrected,
        extraction=extraction,
        diff=diff_text(original, corrected),
    )

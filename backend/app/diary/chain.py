"""Append-only hash chain for diary entries (pure functions; Kaneo Task 2.05).

Each record stores the SHA-256 hash of its own canonical content plus the hash
of the record before it, starting from ``GENESIS_HASH``. Records are ordered by
``append_seq`` (1, 2, 3, ...), never by ``created_at``.

The chain is **tamper evidence, not encryption**: hashed content is still
stored as readable text.

What ``verify_chain`` detects from the records alone:
  * edited content or metadata of any record (its recomputed hash differs);
  * forged ``entry_hash`` or ``prev_hash`` values (a hash or link breaks);
  * deleted records at the start or in the middle, duplicated or reordered
    records (``append_seq`` must run 1, 2, ... n without gaps).

What it CANNOT detect without a trusted external checkpoint:
  * deleting the last record(s) (truncation), and
  * rewriting the tail of the chain while recomputing every later hash.
Both leave a chain that is internally consistent. Pass a ``Checkpoint``
(a ``seq`` and ``entry_hash`` recorded earlier, kept outside the database) to
detect either case for every record up to that checkpoint.

All functions are pure: they never modify their inputs and use no I/O.
"""

import hashlib
import json
import re
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Literal

GENESIS_HASH = "0" * 64

_SHA256_HEX = re.compile(r"[0-9a-f]{64}")

FailureReason = Literal[
    "sequence_mismatch",
    "genesis_mismatch",
    "broken_link",
    "hash_mismatch",
    "checkpoint_mismatch",
]


def _is_positive_int(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and value >= 1


@dataclass(frozen=True, slots=True)
class ChainRecord:
    """One stored chain record. ``entry_hash`` is the hash as stored (claimed)."""

    append_seq: int
    created_at: str
    appended_at: str
    title: str
    content: str
    writing_mode: str
    prev_hash: str
    entry_hash: str


@dataclass(frozen=True, slots=True)
class Checkpoint:
    """A chain tip recorded earlier and kept outside the database.

    ``seq`` must be an integer >= 1 and ``entry_hash`` a lowercase 64-character
    hex SHA-256 digest; anything else raises ``ValueError``.
    """

    seq: int
    entry_hash: str

    def __post_init__(self) -> None:
        if not _is_positive_int(self.seq):
            raise ValueError("checkpoint seq must be an integer >= 1")
        if not isinstance(self.entry_hash, str) or not _SHA256_HEX.fullmatch(self.entry_hash):
            raise ValueError("checkpoint entry_hash must be a lowercase 64-character hex SHA-256 digest")


@dataclass(frozen=True, slots=True)
class ChainVerification:
    """Result of verifying a chain.

    ``checked`` is the number of records that passed before any failure.
    ``tip_seq``/``tip_hash`` are set only when the chain is valid.
    """

    valid: bool
    checked: int
    first_invalid_seq: int | None = None
    reason: FailureReason | None = None
    tip_seq: int | None = None
    tip_hash: str | None = None
    checkpoint_checked: bool = False


def canonical_payload(
    *,
    append_seq: int,
    created_at: str,
    appended_at: str,
    title: str,
    content: str,
    writing_mode: str,
    prev_hash: str,
) -> bytes:
    """Return the exact bytes that are hashed: canonical, compact UTF-8 JSON."""
    data = {
        "append_seq": append_seq,
        "appended_at": appended_at,
        "content": content,
        "created_at": created_at,
        "prev_hash": prev_hash,
        "title": title,
        "writing_mode": writing_mode,
    }
    return json.dumps(data, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def compute_entry_hash(
    *,
    append_seq: int,
    created_at: str,
    appended_at: str,
    title: str,
    content: str,
    writing_mode: str,
    prev_hash: str,
) -> str:
    """Return the lowercase hex SHA-256 of the record's canonical payload."""
    payload = canonical_payload(
        append_seq=append_seq,
        created_at=created_at,
        appended_at=appended_at,
        title=title,
        content=content,
        writing_mode=writing_mode,
        prev_hash=prev_hash,
    )
    return hashlib.sha256(payload).hexdigest()


def _hash_of(record: ChainRecord) -> str:
    return compute_entry_hash(
        append_seq=record.append_seq,
        created_at=record.created_at,
        appended_at=record.appended_at,
        title=record.title,
        content=record.content,
        writing_mode=record.writing_mode,
        prev_hash=record.prev_hash,
    )


def make_record(
    *,
    append_seq: int,
    created_at: str,
    appended_at: str,
    title: str,
    content: str,
    writing_mode: str,
    prev_hash: str,
) -> ChainRecord:
    """Build a record whose ``entry_hash`` is computed from its fields.

    Text fields are kept exactly as given (no trimming or normalization).
    """
    if not _is_positive_int(append_seq):
        raise ValueError("append_seq must be an integer >= 1")
    text_fields = {
        "created_at": created_at,
        "appended_at": appended_at,
        "title": title,
        "content": content,
        "writing_mode": writing_mode,
        "prev_hash": prev_hash,
    }
    for name, value in text_fields.items():
        if not isinstance(value, str):
            raise TypeError(f"{name} must be a str, not {type(value).__name__}")
    record = ChainRecord(entry_hash="", append_seq=append_seq, **text_fields)
    return ChainRecord(entry_hash=_hash_of(record), append_seq=append_seq, **text_fields)


def next_record(
    tip: ChainRecord | None,
    *,
    created_at: str,
    appended_at: str,
    title: str,
    content: str,
    writing_mode: str,
) -> ChainRecord:
    """Build the record that follows ``tip`` (or the first record if ``tip`` is None)."""
    return make_record(
        append_seq=1 if tip is None else tip.append_seq + 1,
        created_at=created_at,
        appended_at=appended_at,
        title=title,
        content=content,
        writing_mode=writing_mode,
        prev_hash=GENESIS_HASH if tip is None else tip.entry_hash,
    )


def verify_chain(
    records: Sequence[ChainRecord], checkpoint: Checkpoint | None = None
) -> ChainVerification:
    """Verify ``records`` given in stored ``append_seq`` order.

    Checks, for each record in order: its ``append_seq`` is its position
    (1, 2, ...), its stored hash matches its recomputed hash, and it links to
    the previous record (or to ``GENESIS_HASH`` for the first). Stops at the
    first failure. If ``checkpoint`` is given and the chain is otherwise valid,
    the record at ``checkpoint.seq`` must exist with ``checkpoint.entry_hash``.

    Without a checkpoint, deleting the last record(s) or rewriting the tail
    with recomputed hashes cannot be detected (see the module docstring).
    """
    chain = tuple(records)
    for record in chain:
        if not isinstance(record, ChainRecord):
            raise TypeError("records must contain only ChainRecord values")
    if checkpoint is not None and not isinstance(checkpoint, Checkpoint):
        raise TypeError("checkpoint must be a Checkpoint or None")

    for index, record in enumerate(chain):
        if record.append_seq != index + 1:
            return ChainVerification(False, index, record.append_seq, "sequence_mismatch")
        if _hash_of(record) != record.entry_hash:
            return ChainVerification(False, index, record.append_seq, "hash_mismatch")
        expected_prev = GENESIS_HASH if index == 0 else chain[index - 1].entry_hash
        if record.prev_hash != expected_prev:
            reason: FailureReason = "genesis_mismatch" if index == 0 else "broken_link"
            return ChainVerification(False, index, record.append_seq, reason)

    if checkpoint is not None:
        at_checkpoint = chain[checkpoint.seq - 1] if checkpoint.seq <= len(chain) else None
        if at_checkpoint is None or at_checkpoint.entry_hash != checkpoint.entry_hash:
            return ChainVerification(
                False, len(chain), checkpoint.seq, "checkpoint_mismatch", checkpoint_checked=True
            )

    tip = chain[-1] if chain else None
    return ChainVerification(
        valid=True,
        checked=len(chain),
        tip_seq=tip.append_seq if tip else None,
        tip_hash=tip.entry_hash if tip else None,
        checkpoint_checked=checkpoint is not None,
    )

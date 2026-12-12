"""Append-only repository for diary entries.

There are deliberately no update or delete functions. ``append_entry`` owns
its transaction: it verifies the stored chain, appends one entry and commits,
or rolls back and raises without writing anything.
"""

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, OperationalError
from sqlalchemy.orm import Session

from app.diary.chain import ChainRecord, ChainVerification, Checkpoint, next_record, verify_chain
from app.diary.models import WRITING_MODES, DiaryEntry

MAX_TITLE_LENGTH = 200
MAX_CONTENT_LENGTH = 20_000


class ChainIntegrityError(RuntimeError):
    """The stored chain failed verification, so it must not be extended."""

    def __init__(self, verification: ChainVerification) -> None:
        super().__init__(
            f"stored chain is invalid at entry {verification.first_invalid_seq} "
            f"({verification.reason}); refusing to append"
        )
        self.verification = verification


class TamperDetected(ChainIntegrityError):
    """Tamper evidence: the stored chain no longer matches its hashes, links or sequence.

    Raised when the stored chain fails verification before an append. It is a
    subclass of ``ChainIntegrityError``, so existing handlers keep working, and
    ``.verification`` carries ``first_invalid_seq`` and ``reason``. A hash chain
    is tamper evidence, not encryption.
    """


class AppendConflictError(RuntimeError):
    """Another append won the race (or the database was busy); nothing was written."""


class UncommittedChangesError(RuntimeError):
    """The session was not dedicated to the append (open transaction or pending changes)."""


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _require_aware_timestamp(value: str, name: str) -> None:
    if not isinstance(value, str):
        raise TypeError(f"{name} must be an ISO 8601 string")
    try:
        parsed = datetime.fromisoformat(value)
    except ValueError as exc:
        raise ValueError(f"{name} must be an ISO 8601 timestamp") from exc
    if parsed.tzinfo is None:
        raise ValueError(f"{name} must include a UTC offset")


def _validate(title: str, content: str, writing_mode: str, created_at: str, appended_at: str) -> None:
    for name, value, limit in (("title", title, MAX_TITLE_LENGTH), ("content", content, MAX_CONTENT_LENGTH)):
        if not isinstance(value, str):
            raise TypeError(f"{name} must be a str")
        if not value.strip():
            raise ValueError(f"{name} must not be blank")
        if len(value) > limit:
            raise ValueError(f"{name} must be at most {limit} characters")
    if writing_mode not in WRITING_MODES:
        raise ValueError(f"writing_mode must be one of {', '.join(WRITING_MODES)}")
    _require_aware_timestamp(created_at, "created_at")
    _require_aware_timestamp(appended_at, "appended_at")


def _is_dedicated(session: Session) -> bool:
    """True when the session has no open transaction and no pending ORM changes.

    Any statement run through the session (ORM query, flush or raw SQL)
    opens a transaction, so this rules out uncommitted work made through it.
    """
    return not (session.in_transaction() or session.new or session.dirty or session.deleted)


def list_entries(session: Session) -> list[DiaryEntry]:
    """All entries in chain order (``append_seq`` ascending)."""
    return list(session.scalars(select(DiaryEntry).order_by(DiaryEntry.append_seq)))


def get_entry(session: Session, append_seq: int) -> DiaryEntry | None:
    return session.scalar(select(DiaryEntry).where(DiaryEntry.append_seq == append_seq))


def _load_chain_records(session: Session) -> tuple[ChainRecord, ...]:
    return tuple(entry.to_chain_record() for entry in list_entries(session))


def verify_stored_chain(session: Session, checkpoint: Checkpoint | None = None) -> ChainVerification:
    """Verify the stored chain, optionally against an external checkpoint."""
    return verify_chain(_load_chain_records(session), checkpoint)


def append_entry(
    session: Session,
    *,
    title: str,
    content: str,
    writing_mode: str = "verbatim",
    created_at: str | None = None,
    appended_at: str | None = None,
) -> DiaryEntry:
    """Append one entry to the chain and commit.

    ``append_entry`` owns its transaction and requires a **dedicated session**:
    no open transaction and no pending ORM changes. A session that has run
    any statement (including reads or raw SQL) since its last commit or
    rollback is refused with ``UncommittedChangesError``, so work made through
    that session is never committed by accident. Use a fresh session per
    append, or commit/roll back first. A session joined to an external
    connection-level transaction is not supported.

    ``content`` and ``title`` are stored exactly as given. ``created_at``
    defaults to ``appended_at``, which defaults to the current UTC time.

    Raises ``ValueError``/``TypeError`` for invalid input,
    ``UncommittedChangesError`` as described above, ``TamperDetected`` (a
    ``ChainIntegrityError``) if the stored chain fails verification, and
    ``AppendConflictError`` if a concurrent append got there first or the
    database was busy.

    On **every** failure the session is rolled back (any changes it was
    holding are discarded) and nothing is written to the database.
    """
    try:
        appended = appended_at if appended_at is not None else utc_now_iso()
        created = created_at if created_at is not None else appended
        _validate(title, content, writing_mode, created, appended)
        if not _is_dedicated(session):
            raise UncommittedChangesError(
                "append_entry requires a dedicated session with no open transaction "
                "or pending changes; commit or roll back first"
            )

        records = _load_chain_records(session)
        verification = verify_chain(records)
        if not verification.valid:
            raise TamperDetected(verification)
        record = next_record(
            records[-1] if records else None,
            created_at=created,
            appended_at=appended,
            title=title,
            content=content,
            writing_mode=writing_mode,
        )
        entry = DiaryEntry.from_chain_record(record)
        session.add(entry)
        session.commit()
    except (IntegrityError, OperationalError) as exc:
        session.rollback()
        raise AppendConflictError("append conflicted with another write; nothing was written") from exc
    except BaseException:
        session.rollback()
        raise
    return entry

"""Tests for database-backed append-only diary storage (Kaneo Task 2.05).

Every test uses its own throwaway SQLite file (the root ``db_engine``
fixture), never the development database. All text is fictional.
"""

import json
import threading
import unicodedata
from collections.abc import Iterator
from pathlib import Path

import pytest
from sqlalchemy import Engine, delete, func, select, text, update
from sqlalchemy.exc import DBAPIError, IntegrityError
from sqlalchemy.orm import Session

from app.database import Base
from app.diary import (
    GENESIS_HASH,
    AppendConflictError,
    AppendOnlyViolation,
    ChainIntegrityError,
    Checkpoint,
    DiaryEntry,
    TamperDetected,
    UncommittedChangesError,
    append_entry,
    compute_entry_hash,
    get_entry,
    list_entries,
    verify_stored_chain,
)
from app.diary import repository as repository_module

FIXTURES_FILE = Path(__file__).resolve().parents[3] / "tests" / "fixtures" / "fictional_entries.json"
NOW = "2026-12-10T09:00:00+00:00"


@pytest.fixture
def engine(db_engine: Engine) -> Iterator[Engine]:
    Base.metadata.create_all(db_engine)
    yield db_engine


@pytest.fixture
def session(engine: Engine) -> Iterator[Session]:
    # Mirrors the app's session factory: no expire-on-commit, so reading a
    # returned entry does not silently open a new transaction.
    with Session(engine, expire_on_commit=False) as s:
        yield s


def add(session: Session, n: int = 1, **overrides: str) -> list[DiaryEntry]:
    entries = []
    for i in range(n):
        fields = {"title": f"Fictional entry {i + 1}", "content": f"Invented diary text {i + 1}.",
                  "appended_at": f"2026-12-10T09:00:0{i % 10}+00:00", **overrides}
        entries.append(append_entry(session, **fields))
    return entries


def drop_triggers(engine: Engine) -> None:
    """Simulate someone with direct write access to the database file."""
    with engine.begin() as conn:
        conn.execute(text("DROP TRIGGER diary_entries_no_update"))
        conn.execute(text("DROP TRIGGER diary_entries_no_delete"))


def row_count(engine: Engine) -> int:
    with Session(engine) as s:
        return s.scalar(select(func.count()).select_from(DiaryEntry))


def all_hashes(engine: Engine) -> list[str]:
    with Session(engine) as s:
        return [e.entry_hash for e in list_entries(s)]


def unrelated_entry(seq: int = 50) -> DiaryEntry:
    """A pending row that is not part of the append (it must never be committed by it)."""
    return DiaryEntry(append_seq=seq, created_at=NOW, appended_at=NOW, title="Unrelated",
                      content="Unrelated pending work.", writing_mode="verbatim",
                      prev_hash=f"{seq:064x}", entry_hash=f"{seq + 1:064x}")


# --- appending ------------------------------------------------------------------------------


def test_first_entry_links_to_genesis_and_hash_is_correct(session: Session) -> None:
    entry = append_entry(session, title="Calamansi", content="We planted seedlings.", appended_at=NOW)

    assert (entry.append_seq, entry.prev_hash) == (1, GENESIS_HASH)
    assert entry.entry_hash == compute_entry_hash(
        append_seq=1, created_at=NOW, appended_at=NOW, title="Calamansi",
        content="We planted seedlings.", writing_mode="verbatim", prev_hash=GENESIS_HASH,
    )
    assert entry.created_at == NOW  # defaults to appended_at


def test_entries_are_linked_in_append_order(session: Session) -> None:
    entries = add(session, 4)

    assert [e.append_seq for e in entries] == [1, 2, 3, 4]
    for previous, current in zip(entries, entries[1:]):
        assert current.prev_hash == previous.entry_hash
    result = verify_stored_chain(session)
    assert result.valid and (result.tip_seq, result.tip_hash) == (4, entries[-1].entry_hash)


def test_content_is_stored_exactly(engine: Engine, session: Session) -> None:
    content = f"{unicodedata.normalize('NFD', 'Café')} visit\r\n\r\n  two  spaces  \U0001F33A  "
    append_entry(session, title="  Exact title  ", content=content, appended_at=NOW)

    with Session(engine) as fresh:
        stored = get_entry(fresh, 1)
        assert stored.content == content
        assert stored.title == "  Exact title  "


def test_backdated_created_at_is_kept_and_does_not_change_order(session: Session) -> None:
    add(session, 2)
    backdated = append_entry(session, title="Old memory", content="Written down later.",
                             created_at="2019-05-01T08:00:00+08:00", appended_at=NOW)

    assert backdated.append_seq == 3
    assert backdated.created_at == "2019-05-01T08:00:00+08:00"
    assert verify_stored_chain(session).valid


def test_fictional_fixture_entries_round_trip(engine: Engine, session: Session) -> None:
    fixtures = {e["id"]: e for e in json.loads(FIXTURES_FILE.read_text(encoding="utf-8"))["entries"]}
    for entry_id in ("E-01", "E-23"):
        fx = fixtures[entry_id]
        append_entry(session, title=fx["title"], content=fx["content"],
                     writing_mode=fx["writing_mode"], created_at=fx["created_at"], appended_at=NOW)

    with Session(engine) as fresh:
        stored = list_entries(fresh)
        assert [s.content for s in stored] == [fixtures["E-01"]["content"], fixtures["E-23"]["content"]]
        assert [s.writing_mode for s in stored] == ["verbatim", "light_fix"]
    assert verify_stored_chain(session).valid


def test_list_and_get(session: Session) -> None:
    add(session, 3)

    assert [e.append_seq for e in list_entries(session)] == [1, 2, 3]
    assert get_entry(session, 2).append_seq == 2
    assert get_entry(session, 99) is None


# --- input validation (nothing written) -------------------------------------------------------


@pytest.mark.parametrize(
    "overrides",
    [
        {"title": "   "},
        {"content": "\n\t "},
        {"title": "x" * 201},
        {"content": "x" * 20_001},
        {"writing_mode": "lightfix"},
        {"writing_mode": "LIGHT_FIX"},
        {"created_at": "2024-01-03T07:15:00"},
        {"created_at": "not a date"},
        {"appended_at": "2026-12-10 09:00"},
    ],
)
def test_invalid_input_is_rejected_and_nothing_is_written(
    engine: Engine, session: Session, overrides: dict[str, str]
) -> None:
    fields = {"title": "Valid", "content": "Valid text.", "appended_at": NOW, **overrides}

    with pytest.raises(ValueError):
        append_entry(session, **fields)
    assert row_count(engine) == 0


def test_light_fix_and_review_modes_are_accepted(session: Session) -> None:
    add(session, 1, writing_mode="light_fix")
    add(session, 1, writing_mode="review")

    assert [e.writing_mode for e in list_entries(session)] == ["light_fix", "review"]


# --- dedicated-session transaction safety -------------------------------------------------------


def test_session_is_usable_after_a_failed_append(engine: Engine, session: Session) -> None:
    add(session, 1)
    with pytest.raises(ValueError):
        append_entry(session, title=" ", content="x", appended_at=NOW)

    assert not (session.new or session.dirty or session.deleted)
    add(session, 1)
    assert row_count(engine) == 2
    assert verify_stored_chain(session).valid


def test_failed_validation_rolls_back_pending_changes(engine: Engine, session: Session) -> None:
    add(session, 1)
    session.add(unrelated_entry())

    with pytest.raises(ValueError):
        append_entry(session, title="   ", content="Invalid title.", appended_at=NOW)

    assert not (session.new or session.dirty or session.deleted)  # rolled back, predictable state
    assert row_count(engine) == 1  # the pending row was never committed
    add(session, 1)  # the session is still usable
    assert row_count(engine) == 2 and verify_stored_chain(session).valid


def test_pending_orm_changes_are_refused_not_committed(engine: Engine, session: Session) -> None:
    add(session, 1)
    session.add(unrelated_entry())

    with pytest.raises(UncommittedChangesError):
        append_entry(session, title="Valid", content="Valid text.", appended_at=NOW)

    assert not session.new
    assert row_count(engine) == 1


def test_pending_dirty_object_is_refused_and_rolled_back(engine: Engine, session: Session) -> None:
    entry = add(session, 1)[0]
    original = entry.content
    entry.title = "Unsaved edit"  # dirty, not yet flushed

    with pytest.raises(UncommittedChangesError):
        append_entry(session, title="Valid", content="Valid text.", appended_at=NOW)

    with Session(engine) as fresh:
        stored = get_entry(fresh, 1)
        assert (stored.title, stored.content) == ("Fictional entry 1", original)
    assert row_count(engine) == 1


def test_flushed_but_uncommitted_writes_are_refused_not_committed(engine: Engine, session: Session) -> None:
    add(session, 1)
    session.add(unrelated_entry())
    session.flush()  # written inside the transaction, not committed

    with pytest.raises(UncommittedChangesError):
        append_entry(session, title="Valid", content="Valid text.", appended_at=NOW)

    assert row_count(engine) == 1  # the flushed row was rolled back, never committed


def test_raw_sql_write_in_open_transaction_is_refused_not_committed(
    engine: Engine, session: Session
) -> None:
    add(session, 1)
    session.execute(text(
        "INSERT INTO diary_entries (append_seq, created_at, appended_at, title, content, "
        "writing_mode, prev_hash, entry_hash) VALUES (50, :now, :now, 'Raw', 'Raw SQL write.', "
        "'verbatim', :prev, :hash)"
    ), {"now": NOW, "prev": f"{50:064x}", "hash": f"{51:064x}"})

    with pytest.raises(UncommittedChangesError):
        append_entry(session, title="Valid", content="Valid text.", appended_at=NOW)

    assert row_count(engine) == 1  # the raw insert was rolled back, never committed


def test_open_read_transaction_is_refused_until_ended(engine: Engine, session: Session) -> None:
    add(session, 2)
    list_entries(session)  # opens a transaction

    with pytest.raises(UncommittedChangesError):
        append_entry(session, title="After reads", content="Refused.", appended_at=NOW)
    assert row_count(engine) == 2

    list_entries(session)
    session.rollback()  # end the read transaction; the session is dedicated again
    entry = append_entry(session, title="After rollback", content="Allowed.", appended_at=NOW)
    assert entry.append_seq == 3 and verify_stored_chain(session).valid


# --- append-only enforcement ------------------------------------------------------------------


def test_orm_update_is_blocked(engine: Engine, session: Session) -> None:
    entry = add(session, 1)[0]
    original = entry.content

    entry.content = "Rewritten."
    with pytest.raises(AppendOnlyViolation):
        session.flush()
    session.rollback()

    with Session(engine) as fresh:
        assert get_entry(fresh, 1).content == original


def test_orm_delete_is_blocked(engine: Engine, session: Session) -> None:
    entry = add(session, 1)[0]

    session.delete(entry)
    with pytest.raises(AppendOnlyViolation):
        session.flush()
    session.rollback()
    assert row_count(engine) == 1


@pytest.mark.parametrize(
    "sql",
    ["UPDATE diary_entries SET content = 'tampered' WHERE append_seq = 1",
     "DELETE FROM diary_entries WHERE append_seq = 1"],
)
def test_raw_sql_update_and_delete_are_aborted_by_triggers(engine: Engine, session: Session, sql: str) -> None:
    add(session, 2)
    before = all_hashes(engine)

    with pytest.raises(DBAPIError, match="append-only"):
        with engine.begin() as conn:
            conn.execute(text(sql))
    assert all_hashes(engine) == before


def test_bulk_orm_statements_are_aborted_by_triggers(engine: Engine, session: Session) -> None:
    add(session, 2)

    with pytest.raises(DBAPIError, match="append-only"):
        session.execute(update(DiaryEntry).values(title="tampered"))
    session.rollback()
    with pytest.raises(DBAPIError, match="append-only"):
        session.execute(delete(DiaryEntry))
    session.rollback()
    assert row_count(engine) == 2


# --- tampering with the stored chain ------------------------------------------------------------


def test_tampered_stored_entry_is_detected(engine: Engine, session: Session) -> None:
    add(session, 3)
    drop_triggers(engine)
    with engine.begin() as conn:
        conn.execute(text("UPDATE diary_entries SET content = 'tampered' WHERE append_seq = 2"))

    with Session(engine) as fresh:
        result = verify_stored_chain(fresh)
    assert (result.valid, result.first_invalid_seq, result.reason) == (False, 2, "hash_mismatch")


def test_append_onto_tampered_chain_is_refused_and_writes_nothing(engine: Engine, session: Session) -> None:
    add(session, 3)
    drop_triggers(engine)
    with engine.begin() as conn:
        conn.execute(text("UPDATE diary_entries SET content = 'tampered' WHERE append_seq = 2"))
    before_count, before_hashes = row_count(engine), all_hashes(engine)

    with Session(engine) as fresh:
        with pytest.raises(ChainIntegrityError) as excinfo:
            append_entry(fresh, title="New", content="Should not be stored.", appended_at=NOW)
    assert excinfo.value.verification.first_invalid_seq == 2
    assert row_count(engine) == before_count
    assert all_hashes(engine) == before_hashes


def test_tamper_detected_is_a_chain_integrity_error() -> None:
    assert issubclass(TamperDetected, ChainIntegrityError)


@pytest.mark.parametrize(
    ("tamper_sql", "first_invalid_seq", "reason"),
    [
        ("UPDATE diary_entries SET content = 'tampered' WHERE append_seq = 2", 2, "hash_mismatch"),
        ("DELETE FROM diary_entries WHERE append_seq = 2", 3, "sequence_mismatch"),
    ],
    ids=["modified-entry", "deleted-middle-entry"],
)
def test_append_onto_tampered_chain_raises_tamper_detected(
    engine: Engine, session: Session, tamper_sql: str, first_invalid_seq: int, reason: str
) -> None:
    add(session, 3)
    drop_triggers(engine)
    with engine.begin() as conn:
        conn.execute(text(tamper_sql))
    before_count, before_hashes = row_count(engine), all_hashes(engine)

    with Session(engine) as fresh:
        with pytest.raises(TamperDetected) as excinfo:
            append_entry(fresh, title="New", content="Should not be stored.", appended_at=NOW)
    assert (excinfo.value.verification.first_invalid_seq, excinfo.value.verification.reason) == (
        first_invalid_seq, reason)
    message = str(excinfo.value)
    assert f"at entry {first_invalid_seq} " in message
    assert f"({reason})" in message
    assert row_count(engine) == before_count
    assert all_hashes(engine) == before_hashes


def test_truncated_tail_needs_an_external_checkpoint(engine: Engine, session: Session) -> None:
    entries = add(session, 3)
    checkpoint = Checkpoint(seq=3, entry_hash=entries[-1].entry_hash)
    drop_triggers(engine)
    with engine.begin() as conn:
        conn.execute(text("DELETE FROM diary_entries WHERE append_seq = 3"))

    with Session(engine) as fresh:
        assert verify_stored_chain(fresh).valid  # documented limitation
        assert verify_stored_chain(fresh, checkpoint).reason == "checkpoint_mismatch"


# --- conflicts and concurrency -----------------------------------------------------------------


def test_duplicate_append_seq_is_rejected_by_the_database(engine: Engine, session: Session) -> None:
    first = add(session, 1)[0]
    session.add(DiaryEntry(append_seq=1, created_at=NOW, appended_at=NOW, title="Fork",
                           content="Fork attempt.", writing_mode="verbatim",
                           prev_hash="a" * 64, entry_hash="b" * 64))
    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()
    assert all_hashes(engine) == [first.entry_hash]


def test_duplicate_prev_hash_is_rejected_by_the_database(engine: Engine, session: Session) -> None:
    add(session, 2)
    session.add(DiaryEntry(append_seq=3, created_at=NOW, appended_at=NOW, title="Fork",
                           content="Second child of entry 1.", writing_mode="verbatim",
                           prev_hash=get_entry(session, 1).entry_hash, entry_hash="c" * 64))
    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()
    assert row_count(engine) == 2


def test_stale_writer_gets_a_conflict_and_writes_nothing(
    engine: Engine, session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    add(session, 2)
    stale_view = repository_module._load_chain_records(session)[:1]  # as if entry 2 were unseen
    session.rollback()  # end the read so the session is dedicated again
    monkeypatch.setattr(repository_module, "_load_chain_records", lambda _s: stale_view)
    before = all_hashes(engine)

    with pytest.raises(AppendConflictError):
        append_entry(session, title="Late", content="Based on an old tip.", appended_at=NOW)
    assert all_hashes(engine) == before


def test_concurrent_appends_never_fork_or_lose_entries(engine: Engine) -> None:
    attempts_per_thread, threads = 5, 4
    outcomes: list[str] = []
    lock = threading.Lock()

    def worker(worker_id: int) -> None:
        for i in range(attempts_per_thread):
            with Session(engine) as s:
                try:
                    append_entry(s, title=f"Thread {worker_id}", content=f"Fictional note {i}.")
                    result = "ok"
                except AppendConflictError:
                    result = "conflict"
            with lock:
                outcomes.append(result)

    pool = [threading.Thread(target=worker, args=(w,)) for w in range(threads)]
    for t in pool:
        t.start()
    for t in pool:
        t.join(timeout=60)

    assert len(outcomes) == attempts_per_thread * threads  # every attempt either succeeded or reported a conflict
    with Session(engine) as fresh:
        entries = list_entries(fresh)
        assert len(entries) == outcomes.count("ok")
        assert [e.append_seq for e in entries] == list(range(1, len(entries) + 1))
        assert verify_stored_chain(fresh).valid

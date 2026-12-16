"""SQLAlchemy model for append-only diary entries.

Append-only is enforced in three layers:
  1. the repository offers no update or delete functions;
  2. ORM ``before_update`` / ``before_delete`` listeners raise
     ``AppendOnlyViolation`` for changes made through ORM objects;
  3. SQLite ``BEFORE UPDATE`` / ``BEFORE DELETE`` triggers abort every other
     change, including raw SQL and bulk ORM statements.

Someone with direct write access to the database file can still remove the
triggers; the hash chain is what makes such tampering evident.
"""

from sqlalchemy import DDL, CheckConstraint, Integer, String, Text, event
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base
from app.diary.chain import ChainRecord

WRITING_MODES = ("verbatim", "light_fix", "review")

APPEND_ONLY_MESSAGE = "diary_entries is append-only"


class AppendOnlyViolation(RuntimeError):
    """Raised when code tries to update or delete a stored diary entry."""


class DiaryEntry(Base):
    __tablename__ = "diary_entries"
    __table_args__ = (
        CheckConstraint("append_seq >= 1", name="append_seq_positive"),
        CheckConstraint(
            "writing_mode IN ('verbatim', 'light_fix', 'review')", name="writing_mode_valid"
        ),
        CheckConstraint("length(prev_hash) = 64", name="prev_hash_length"),
        CheckConstraint("length(entry_hash) = 64", name="entry_hash_length"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    # Chain order. UNIQUE: two entries can never claim the same position.
    append_seq: Mapped[int] = mapped_column(Integer, nullable=False, unique=True)
    # ISO 8601 text with a UTC offset, stored exactly as given.
    created_at: Mapped[str] = mapped_column(String(40), nullable=False)
    appended_at: Mapped[str] = mapped_column(String(40), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    # The original text, never trimmed, normalized or rewritten.
    content: Mapped[str] = mapped_column(Text, nullable=False)
    writing_mode: Mapped[str] = mapped_column(String(16), nullable=False)
    # UNIQUE: no two entries can share a predecessor, so the chain cannot fork.
    prev_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    entry_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)

    def to_chain_record(self) -> ChainRecord:
        return ChainRecord(
            append_seq=self.append_seq,
            created_at=self.created_at,
            appended_at=self.appended_at,
            title=self.title,
            content=self.content,
            writing_mode=self.writing_mode,
            prev_hash=self.prev_hash,
            entry_hash=self.entry_hash,
        )

    @classmethod
    def from_chain_record(cls, record: ChainRecord) -> "DiaryEntry":
        return cls(
            append_seq=record.append_seq,
            created_at=record.created_at,
            appended_at=record.appended_at,
            title=record.title,
            content=record.content,
            writing_mode=record.writing_mode,
            prev_hash=record.prev_hash,
            entry_hash=record.entry_hash,
        )


@event.listens_for(DiaryEntry, "before_update")
def _block_orm_update(_mapper, _connection, target: DiaryEntry) -> None:
    raise AppendOnlyViolation(f"{APPEND_ONLY_MESSAGE}: entry {target.append_seq} cannot be updated")


@event.listens_for(DiaryEntry, "before_delete")
def _block_orm_delete(_mapper, _connection, target: DiaryEntry) -> None:
    raise AppendOnlyViolation(f"{APPEND_ONLY_MESSAGE}: entry {target.append_seq} cannot be deleted")


for _operation in ("UPDATE", "DELETE"):
    event.listen(
        DiaryEntry.__table__,
        "after_create",
        DDL(
            f"CREATE TRIGGER diary_entries_no_{_operation.lower()} "
            f"BEFORE {_operation} ON diary_entries "
            f"BEGIN SELECT RAISE(ABORT, '{APPEND_ONLY_MESSAGE}'); END"
        ).execute_if(dialect="sqlite"),
    )

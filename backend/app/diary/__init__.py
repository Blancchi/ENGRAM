"""ENGRAM append-only diary storage with hash-chain integrity (Kaneo Task 2.05).

Importing this package registers the ``DiaryEntry`` model with the shared
SQLAlchemy ``Base``.

Development scope: there is no authentication or authorization here. The
hash chain is tamper evidence, not encryption.
"""

from app.diary.chain import (
    GENESIS_HASH,
    ChainRecord,
    ChainVerification,
    Checkpoint,
    compute_entry_hash,
    verify_chain,
)
from app.diary.models import WRITING_MODES, AppendOnlyViolation, DiaryEntry
from app.diary.repository import (
    AppendConflictError,
    ChainIntegrityError,
    TamperDetected,
    UncommittedChangesError,
    append_entry,
    get_entry,
    list_entries,
    verify_stored_chain,
)

__all__ = [
    "GENESIS_HASH",
    "WRITING_MODES",
    "AppendConflictError",
    "AppendOnlyViolation",
    "ChainIntegrityError",
    "ChainRecord",
    "ChainVerification",
    "Checkpoint",
    "DiaryEntry",
    "TamperDetected",
    "UncommittedChangesError",
    "append_entry",
    "compute_entry_hash",
    "get_entry",
    "list_entries",
    "verify_chain",
    "verify_stored_chain",
]

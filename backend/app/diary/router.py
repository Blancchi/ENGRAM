"""Development-only diary API (Kaneo Task 2.05).

NOT AUTHENTICATION. Every route is refused with 404 unless the server was
started with ``ENGRAM_ENV=development`` and an ``ENGRAM_DEV_API_KEY`` of at
least 16 characters, and both are still set. Requests must then send that
key in the ``X-ENGRAM-Dev-Key`` header. The key is a disposable development
secret shared by whoever runs the demo; it identifies no user and grants no
vault or beneficiary access. Fictional data only.

The key is never logged, echoed or included in any response.
"""

import os
import re
import secrets
from collections.abc import Mapping

from dotenv import dotenv_values
from fastapi import APIRouter, Depends, HTTPException, Path, Query, Request, Response, status
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.database import get_db
from app.database.config import ENV_FILE
from app.diary.chain import Checkpoint
from app.diary.repository import (
    AppendConflictError,
    ChainIntegrityError,
    append_entry,
    get_entry,
    list_entries,
    verify_stored_chain,
)
from app.diary.schemas import (
    DEV_NOTICE,
    CreateEntryResponse,
    EntryCreate,
    EntryListResponse,
    EntryOut,
    EntryResponse,
    SuggestionOut,
    SuggestionResponse,
    VerifyResponse,
)
from app.pipeline import process_text

DEV_ENV_VAR = "ENGRAM_ENV"
DEV_KEY_VAR = "ENGRAM_DEV_API_KEY"
DEV_KEY_HEADER = "X-ENGRAM-Dev-Key"
DEV_MODE_HEADER = "X-ENGRAM-Mode"
DEV_MODE_VALUE = "development-unauthenticated"
MIN_KEY_LENGTH = 16

_MODE_HEADERS = {DEV_MODE_HEADER: DEV_MODE_VALUE}
_KNOWN_SUBPATHS = re.compile(r"verify|\d+|\d+/suggestion")


def read_environment() -> Mapping[str, str | None]:
    """Settings from ``backend/.env`` overridden by real environment variables."""
    file_values = dotenv_values(ENV_FILE) if ENV_FILE.is_file() else {}
    return {**file_values, **os.environ}


def _configured_key(settings: Mapping[str, str | None]) -> str | None:
    """The development key if development mode is fully configured, else None."""
    if settings.get(DEV_ENV_VAR) != "development":
        return None
    key = settings.get(DEV_KEY_VAR) or ""
    return key if len(key) >= MIN_KEY_LENGTH else None


def dev_api_enabled() -> bool:
    """True when the current settings enable the development API."""
    return _configured_key(read_environment()) is not None


def _not_found() -> HTTPException:
    # Identical to FastAPI's response for an unknown route.
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not Found")


def _error(status_code: int, detail: object) -> HTTPException:
    """An error raised after the gate passed: labelled as development mode."""
    return HTTPException(status_code=status_code, detail=detail, headers=_MODE_HEADERS)


def require_dev_access(request: Request, response: Response) -> None:
    """Fail-closed gate, evaluated before anything else on every request."""
    if getattr(request.app.state, "dev_api_enabled", False) is not True:
        raise _not_found()
    key = _configured_key(read_environment())
    if key is None:
        raise _not_found()
    supplied = request.headers.get(DEV_KEY_HEADER, "")
    if not secrets.compare_digest(supplied.encode("utf-8"), key.encode("utf-8")):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED,
                            detail="Invalid or missing development key")
    response.headers[DEV_MODE_HEADER] = DEV_MODE_VALUE


async def _raw_body(request: Request) -> bytes:
    """Read the body without parsing it, so the gate always runs first."""
    return await request.body()


def _suggestion(content: str) -> SuggestionOut:
    result = process_text(content)
    return SuggestionOut(
        corrected=result.corrected,
        diff=result.diff.render(),
        has_changes=result.diff.has_changes,
        topics=list(result.extraction.topics),
    )


router = APIRouter(
    prefix="/dev/entries",
    tags=["Development diary"],
    dependencies=[Depends(require_dev_access)],
)

_DESCRIPTION = (
    f"{DEV_NOTICE} Requires ENGRAM_ENV=development at start-up and the "
    f"{DEV_KEY_HEADER} header. Entries are append-only and hash-chained."
)


@router.post("", status_code=status.HTTP_201_CREATED, response_model=CreateEntryResponse,
             summary="Append a diary entry", description=_DESCRIPTION)
def create_entry(body: bytes = Depends(_raw_body), db: Session = Depends(get_db)) -> CreateEntryResponse:
    try:
        payload = EntryCreate.model_validate_json(body)
    except ValidationError as exc:
        raise _error(status.HTTP_422_UNPROCESSABLE_CONTENT,
                     exc.errors(include_url=False, include_context=False, include_input=False))

    # Build the Light Fix suggestion BEFORE writing, from the validated original
    # text (which is stored unchanged). If this fails, nothing is saved.
    suggestion = None
    if payload.writing_mode == "light_fix":
        try:
            suggestion = _suggestion(payload.content)
        except Exception:
            raise _error(status.HTTP_500_INTERNAL_SERVER_ERROR,
                         "Suggestion could not be generated; nothing was written.")

    try:
        # The first statement on this request's dedicated session.
        entry = append_entry(
            db,
            title=payload.title,
            content=payload.content,
            writing_mode=payload.writing_mode,
            created_at=payload.created_at,
        )
    except ChainIntegrityError as exc:
        raise _error(status.HTTP_409_CONFLICT, {
            "message": "Stored chain failed verification; nothing was written.",
            "first_invalid_seq": exc.verification.first_invalid_seq,
            "reason": exc.verification.reason,
        })
    except AppendConflictError:
        raise _error(status.HTTP_409_CONFLICT,
                     "Append conflicted with another write; nothing was written. Retry.")
    except (ValueError, TypeError) as exc:
        raise _error(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc))

    return CreateEntryResponse(entry=EntryOut.model_validate(entry), suggestion=suggestion)


@router.get("", response_model=EntryListResponse, summary="List entries in chain order",
            description=_DESCRIPTION)
def list_all(db: Session = Depends(get_db)) -> EntryListResponse:
    entries = [EntryOut.model_validate(e) for e in list_entries(db)]
    return EntryListResponse(count=len(entries), entries=entries)


@router.get("/verify", response_model=VerifyResponse, summary="Verify the hash chain",
            description=_DESCRIPTION + " Pass expected_seq and expected_hash (an externally "
            "recorded tip) to detect truncation or a rewritten tail.")
def verify(
    expected_seq: int | None = Query(default=None, ge=1),
    expected_hash: str | None = Query(default=None, pattern=r"^[0-9a-f]{64}$"),
    db: Session = Depends(get_db),
) -> VerifyResponse:
    if (expected_seq is None) != (expected_hash is None):
        raise _error(status.HTTP_422_UNPROCESSABLE_CONTENT,
                     "expected_seq and expected_hash must be given together")
    checkpoint = None if expected_seq is None else Checkpoint(seq=expected_seq, entry_hash=expected_hash)
    result = verify_stored_chain(db, checkpoint)
    return VerifyResponse(
        valid=result.valid,
        checked=result.checked,
        first_invalid_seq=result.first_invalid_seq,
        reason=result.reason,
        tip_seq=result.tip_seq,
        tip_hash=result.tip_hash,
        checkpoint_checked=result.checkpoint_checked,
    )


@router.get("/{append_seq}", response_model=EntryResponse, summary="Get one entry",
            description=_DESCRIPTION)
def get_one(append_seq: int = Path(ge=1), db: Session = Depends(get_db)) -> EntryResponse:
    entry = get_entry(db, append_seq)
    if entry is None:
        raise _error(status.HTTP_404_NOT_FOUND, "Entry not found")
    return EntryResponse(entry=EntryOut.model_validate(entry))


@router.get("/{append_seq}/suggestion", response_model=SuggestionResponse,
            summary="Light Fix suggestion for a stored entry (never stored)", description=_DESCRIPTION)
def suggestion_for(append_seq: int = Path(ge=1), db: Session = Depends(get_db)) -> SuggestionResponse:
    entry = get_entry(db, append_seq)
    if entry is None:
        raise _error(status.HTTP_404_NOT_FOUND, "Entry not found")
    return SuggestionResponse(append_seq=entry.append_seq, suggestion=_suggestion(entry.content))


# Explicit fallbacks so unsupported methods and unknown paths also pass through
# the gate first (404 while disabled), instead of Starlette answering 405 early.
_WRITE_METHODS = ["HEAD", "PUT", "PATCH", "DELETE", "OPTIONS"]
_ALL_METHODS = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]


@router.api_route("", methods=_WRITE_METHODS, include_in_schema=False)
def collection_not_allowed() -> None:
    raise _error(status.HTTP_405_METHOD_NOT_ALLOWED, "Diary entries are append-only")


@router.api_route("/{subpath:path}", methods=_ALL_METHODS, include_in_schema=False)
def fallback(subpath: str) -> None:
    if _KNOWN_SUBPATHS.fullmatch(subpath):
        raise _error(status.HTTP_405_METHOD_NOT_ALLOWED, "Diary entries are append-only")
    raise _error(status.HTTP_404_NOT_FOUND, "Not Found")

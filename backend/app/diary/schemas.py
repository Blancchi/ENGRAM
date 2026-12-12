"""Request and response models for the development-only diary API (Kaneo Task 2.05).

These models describe a development diary only: there is no user identity,
vault or authorization here.
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

DEV_NOTICE = "Development-only diary. Not authenticated. Fictional data only. Not vault access."

WritingMode = Literal["verbatim", "light_fix", "review"]


class EntryCreate(BaseModel):
    """Body of ``POST /dev/entries``.

    Text is never stripped or normalized here; blank text is rejected by the
    repository. ``writing_mode`` uses the Python value ``light_fix`` (the APL
    keyword ``lightfix`` is rejected). ``created_at`` must be ISO 8601 with a
    UTC offset and is stored exactly as sent.
    """

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)

    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1, max_length=20_000)
    writing_mode: WritingMode = "verbatim"
    created_at: str | None = Field(default=None, min_length=1, max_length=40)


class EntryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    append_seq: int
    created_at: str
    appended_at: str
    title: str
    content: str
    writing_mode: str
    prev_hash: str
    entry_hash: str


class SuggestionOut(BaseModel):
    """A Light Fix suggestion. It is never stored and never replaces the original."""

    corrected: str
    diff: str
    has_changes: bool
    topics: list[str]


class CreateEntryResponse(BaseModel):
    notice: str = DEV_NOTICE
    entry: EntryOut
    suggestion: SuggestionOut | None


class EntryListResponse(BaseModel):
    notice: str = DEV_NOTICE
    count: int
    entries: list[EntryOut]


class EntryResponse(BaseModel):
    notice: str = DEV_NOTICE
    entry: EntryOut


class SuggestionResponse(BaseModel):
    notice: str = DEV_NOTICE
    append_seq: int
    suggestion: SuggestionOut


class VerifyResponse(BaseModel):
    notice: str = DEV_NOTICE
    valid: bool
    checked: int
    first_invalid_seq: int | None
    reason: str | None
    tip_seq: int | None
    tip_hash: str | None
    checkpoint_checked: bool

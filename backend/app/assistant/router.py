"""Development-only AI assistant endpoint.

Uses the same fail-closed gate as the diary API (404 unless development mode is
enabled, 401 without the development key). It is not user authentication. The
diary database is never used here.
"""

import logging
from collections.abc import Iterator
from typing import Literal

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, ConfigDict, StrictStr, ValidationError, field_validator

from app.assistant.groq_client import AssistantError, new_http_client, usable_key
from app.assistant.service import ask
from app.diary import router as dev_gate

logger = logging.getLogger(__name__)

GROQ_KEY_VAR = "GROQ_API_KEY"
MAX_QUESTION_LENGTH = 500
NOTICE = "Development-only AI demo. Answers use fictional demo memories only."
_HEADERS = {dev_gate.DEV_MODE_HEADER: dev_gate.DEV_MODE_VALUE}


class AskRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    question: StrictStr

    @field_validator("question")
    @classmethod
    def _check_question(cls, value: str) -> str:
        value = value.strip()
        if not 1 <= len(value) <= MAX_QUESTION_LENGTH:
            raise ValueError("invalid length")
        return value


class SourceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    title: str
    created_at: str
    excerpt: str


class AskResponse(BaseModel):
    notice: str = NOTICE
    status: Literal["answered", "insufficient_evidence"]
    answer: str
    sources: list[SourceOut]


def get_http_client() -> Iterator[httpx.Client]:
    with new_http_client() as http:
        yield http


async def _raw_body(request: Request) -> bytes:
    """Read the body without parsing it, so the gate always runs first."""
    return await request.body()


def _error(status_code: int, code: str, message: str, retry_after: str | None = None) -> HTTPException:
    headers = _HEADERS | ({"Retry-After": retry_after} if retry_after else {})
    return HTTPException(status_code, detail={"code": code, "message": message}, headers=headers)


router = APIRouter(
    prefix="/dev/assistant",
    tags=["Development AI assistant"],
    dependencies=[Depends(dev_gate.require_dev_access)],
)


@router.post("/ask", response_model=AskResponse, summary="Ask about the fictional demo memories", description=NOTICE)
def ask_question(
    body: bytes = Depends(_raw_body), http: httpx.Client = Depends(get_http_client)
) -> AskResponse:
    try:
        question = AskRequest.model_validate_json(body).question
    except ValidationError:
        raise _error(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "invalid_question",
            f"Please enter a question of 1 to {MAX_QUESTION_LENGTH} characters.") from None

    # Read per request, so the key can be added or replaced without a restart.
    api_key = usable_key(dev_gate.read_environment().get(GROQ_KEY_VAR))
    if api_key is None:
        raise _error(
            status.HTTP_503_SERVICE_UNAVAILABLE, "ai_not_configured", "The AI assistant is not available right now.")
    try:
        result = ask(question, api_key=api_key, http=http)
    except AssistantError as exc:
        # Development log only (this route exists only in development mode): fixed codes, no content.
        logger.warning("AI request failed: %s (%s)", exc.code, exc.reason)
        raise _error(exc.status, exc.code, exc.message, exc.retry_after) from None
    return AskResponse(
        status=result.status, answer=result.answer, sources=[SourceOut.model_validate(s) for s in result.sources])


# Other methods and paths also pass the gate first (404 while disabled).
_METHODS = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]


@router.api_route("", methods=_METHODS, include_in_schema=False)
@router.api_route("/{subpath:path}", methods=_METHODS, include_in_schema=False)
def fallback(subpath: str = "") -> None:
    if subpath == "ask":
        raise HTTPException(status.HTTP_405_METHOD_NOT_ALLOWED, "Use POST", headers=_HEADERS)
    raise HTTPException(status.HTTP_404_NOT_FOUND, "Not Found", headers=_HEADERS)

"""Minimal GroqCloud client for one structured chat completion.

One request per question, never retried automatically. Errors carry only our own
safe messages: provider details, the API key and the prompt are never logged or
returned. ``AssistantError.reason`` is a diagnostic for the development log, built
only from the fixed values in this file; it is not part of the API response.
"""

import json
import ssl

import certifi
import httpx

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
MODEL = "openai/gpt-oss-20b"
TIMEOUT = httpx.Timeout(20.0, connect=5.0)
MAX_COMPLETION_TOKENS = 1500


class AssistantError(Exception):
    """A failure that is safe to show to the app."""

    def __init__(
        self, status: int, code: str, message: str, retry_after: str | None = None, *, reason: str
    ) -> None:
        super().__init__(code)
        self.status = status
        self.code = code
        self.message = message
        self.retry_after = retry_after
        self.reason = reason


def failed(reason: str) -> AssistantError:
    return AssistantError(502, "ai_failed", "The AI assistant could not answer. Please try again.", reason=reason)


_KNOWN_STATUSES = frozenset({400, 401, 403, 404, 413, 422, 424, 429, 498, 499, 500, 502, 503})
_KNOWN_PROVIDER_CODES = frozenset({
    "context_length_exceeded", "invalid_api_key", "invalid_request_error", "json_validate_failed",
    "model_decommissioned", "model_not_found", "rate_limit_exceeded",
})


def _http_reason(response: httpx.Response) -> str:
    """E.g. "http_400:json_validate_failed". Anything not on the lists above is left out."""
    status = f"http_{response.status_code}" if response.status_code in _KNOWN_STATUSES else "http_other"
    try:
        error = response.json()["error"]
        found = [error.get("code"), error.get("type")]
    except (ValueError, KeyError, TypeError, AttributeError):
        return status
    known = next((c for c in found if isinstance(c, str) and c in _KNOWN_PROVIDER_CODES), None)
    return f"{status}:{known}" if known else status


def _network_reason(error: BaseException) -> str:
    cause: BaseException | None = error
    while cause is not None:
        if isinstance(cause, ssl.SSLCertVerificationError):
            return "certificate_not_trusted"
        cause = cause.__cause__ or cause.__context__
    return "connection_failed" if isinstance(error, httpx.ConnectError) else "network_error"


def new_http_client() -> httpx.Client:
    """Trust the operating system's certificates as well as the standard list.

    Antivirus software that inspects HTTPS adds its certificate to the system list.
    Certificate and hostname verification always stay on.
    """
    context = ssl.create_default_context()
    context.load_verify_locations(certifi.where())
    return httpx.Client(timeout=TIMEOUT, verify=context)


def usable_key(value: str | None) -> str | None:
    """The trimmed key, or None when it is missing or could not be a valid header value."""
    key = (value or "").strip()
    valid = key and key.isascii() and key.isprintable() and " " not in key
    return key if valid else None


def complete_json(
    messages: list[dict[str, str]], schema: dict[str, object], *, api_key: str, http: httpx.Client
) -> dict[str, object]:
    """Ask the model for one JSON object that follows ``schema``."""
    body = {
        "model": MODEL,
        "messages": messages,
        "temperature": 0,
        "max_completion_tokens": MAX_COMPLETION_TOKENS,
        "reasoning_effort": "low",
        "include_reasoning": False,
        "response_format": {
            "type": "json_schema",
            "json_schema": {"name": "grounded_answer", "strict": True, "schema": schema},
        },
    }
    # "from None" keeps request details out of any traceback.
    try:
        response = http.post(GROQ_URL, json=body, headers={"Authorization": f"Bearer {api_key}"})
    except httpx.TimeoutException:
        raise AssistantError(
            504, "ai_timeout", "The AI assistant took too long to answer. Please try again.",
            reason="timeout") from None
    except httpx.HTTPError as exc:
        raise failed(_network_reason(exc)) from None

    if response.status_code in (401, 403):
        raise AssistantError(
            503, "ai_key_rejected", "The AI assistant is not available right now.", reason=_http_reason(response))
    if response.status_code == 429:
        retry_after = response.headers.get("retry-after", "")
        raise AssistantError(
            429, "ai_rate_limited", "The AI assistant is busy. Please wait a moment and try again.",
            retry_after if retry_after.isascii() and retry_after.isdigit() else None, reason=_http_reason(response))
    if response.status_code != 200:
        raise failed(_http_reason(response))

    try:
        choice = response.json()["choices"][0]
        truncated = choice.get("finish_reason") == "length"
        content = choice["message"]["content"]
    except (ValueError, KeyError, IndexError, TypeError, AttributeError):
        raise failed("reply_unexpected_shape") from None
    if truncated:
        raise failed("reply_truncated")
    try:
        result = json.loads(content)
    except (ValueError, TypeError):
        raise failed("reply_not_json") from None
    if not isinstance(result, dict):
        raise failed("reply_unexpected_shape")
    return result

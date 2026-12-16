
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.assistant.router import router as assistant_router
from app.database import Base, get_engine
from app.diary.router import dev_api_enabled
from app.diary.router import router as diary_router


def _init_diary_tables() -> None:
    """Create missing diary tables (no migrations yet; never alters or drops data)."""
    Base.metadata.create_all(get_engine())


@asynccontextmanager
async def lifespan(app_: FastAPI) -> AsyncIterator[None]:
    # The development diary API (and its tables) exist only when enabled at start-up.
    enabled = dev_api_enabled()
    app_.state.dev_api_enabled = enabled
    if enabled:
        _init_diary_tables()
    yield


app = FastAPI(
    title="ENGRAM API",
    description="Backend API for ENGRAM – Alaala: My Personal AI Diary",
    version="0.1.0",
    lifespan=lifespan,
)

# Development-only diary API: every request is refused (404) unless the server
# was started with ENGRAM_ENV=development and a valid ENGRAM_DEV_API_KEY, and
# both are still set. It appears in /docs only when enabled at start-up.
app.include_router(diary_router, include_in_schema=dev_api_enabled())

# Development-only AI assistant: same gate, fictional demo memories only.
app.include_router(assistant_router, include_in_schema=dev_api_enabled())


@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "application": "ENGRAM",
        "message": "Backend is running successfully",
    }

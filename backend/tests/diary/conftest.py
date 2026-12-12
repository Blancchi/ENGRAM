"""Fixtures for the development-only diary API tests.

Each test gets its own throwaway SQLite database (``api_engine``) and fully
controlled settings (``dev_settings``), so results never depend on a
developer's local ``backend/.env`` and never touch the development database.
All keys and data are fictional.
"""

import secrets
from collections.abc import Callable, Iterator
from contextlib import ExitStack

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.database import Base, get_db
from app.diary import router as router_module


@pytest.fixture
def dev_key() -> str:
    return "fictional-dev-key-" + secrets.token_hex(8)


@pytest.fixture
def dev_settings(monkeypatch: pytest.MonkeyPatch, dev_key: str) -> dict[str, str]:
    """Mutable settings read by the gate; enabled by default. Clear or edit them per test."""
    settings = {"ENGRAM_ENV": "development", "ENGRAM_DEV_API_KEY": dev_key}
    monkeypatch.setattr(router_module, "read_environment", lambda: settings)
    return settings


@pytest.fixture
def auth(dev_key: str) -> dict[str, str]:
    return {router_module.DEV_KEY_HEADER: dev_key}


@pytest.fixture
def api_engine(db_engine: Engine) -> Iterator[Engine]:
    Base.metadata.create_all(db_engine)
    yield db_engine


@pytest.fixture
def init_calls(monkeypatch: pytest.MonkeyPatch) -> list[int]:
    """Records start-up table creation instead of touching any database."""
    from app import main as main_module

    calls: list[int] = []
    monkeypatch.setattr(main_module, "_init_diary_tables", lambda: calls.append(1))
    return calls


@pytest.fixture
def open_client(
    dev_settings: dict[str, str], api_engine: Engine, init_calls: list[int]
) -> Iterator[Callable[[], TestClient]]:
    """Factory that starts the app (running its lifespan) against ``api_engine``."""
    from app.main import app

    factory = sessionmaker(bind=api_engine, autoflush=False, expire_on_commit=False)

    def override_get_db() -> Iterator[Session]:
        session = factory()  # a dedicated session per request
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    stack = ExitStack()
    try:
        yield lambda: stack.enter_context(TestClient(app))
    finally:
        stack.close()
        app.dependency_overrides.pop(get_db, None)
        if hasattr(app.state, "dev_api_enabled"):
            del app.state.dev_api_enabled


@pytest.fixture
def api_client(open_client: Callable[[], TestClient]) -> TestClient:
    """A client started with development mode enabled."""
    return open_client()

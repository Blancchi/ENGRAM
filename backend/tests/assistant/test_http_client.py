"""The Groq HTTP client must always verify certificates (no network used here)."""

import ssl

import certifi
import httpx
import pytest

from app.assistant import groq_client
from app.assistant import router as assistant_router


@pytest.fixture
def client_options(monkeypatch: pytest.MonkeyPatch) -> dict[str, object]:
    """The options passed to httpx.Client by new_http_client()."""
    options: dict[str, object] = {}
    real_client = httpx.Client

    def recording_client(**kwargs: object) -> httpx.Client:
        options.update(kwargs)
        return real_client(**kwargs)

    monkeypatch.setattr(groq_client.httpx, "Client", recording_client)
    return options


def test_certificate_and_hostname_checks_are_on(client_options: dict[str, object]) -> None:
    groq_client.new_http_client().close()
    context = client_options["verify"]
    assert isinstance(context, ssl.SSLContext)
    assert context.verify_mode is ssl.CERT_REQUIRED
    assert context.check_hostname is True
    assert client_options["timeout"] is groq_client.TIMEOUT


def test_system_and_certifi_certificates_are_both_trusted(client_options: dict[str, object]) -> None:
    groq_client.new_http_client().close()
    trusted = set(client_options["verify"].get_ca_certs(binary_form=True))
    system = set(ssl.create_default_context().get_ca_certs(binary_form=True))
    standard = set(ssl.create_default_context(cafile=certifi.where()).get_ca_certs(binary_form=True))
    assert standard and system | standard <= trusted


def test_router_uses_the_verified_client_and_closes_it(client_options: dict[str, object]) -> None:
    dependency = assistant_router.get_http_client()
    http = next(dependency)
    assert client_options["verify"].verify_mode is ssl.CERT_REQUIRED
    dependency.close()
    assert http.is_closed

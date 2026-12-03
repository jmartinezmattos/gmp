"""Contratos comerciales y límites, exclusivamente sobre SQLite/mocks aislados."""

from datetime import UTC, datetime, timedelta
from io import BytesIO
from unittest.mock import Mock
from uuid import uuid4

import pytest
from PIL import Image
from sqlalchemy import select

import backend.app as api
from backend.commerce import enforce_limit
from backend.models import Inquiry, RequestLimit
from backend.tests.test_api import AUTH, PAYLOAD


def published(client, **changes):
    response = client.post(
        "/api/admin/properties",
        headers=AUTH,
        json={**PAYLOAD, "published": True, "reference": "GMP-TEST", **changes},
    )
    assert response.status_code == 201, response.text
    return response.json()


def inquiry(**changes):
    return {
        "id": str(uuid4()),
        "name": "Consulta de prueba",
        "contactKind": "phone",
        "contact": "094000000",
        "intent": "buyer",
        "consent": True,
        **changes,
    }


def test_public_catalog_is_compact_and_detail_requires_publication(client):
    item = published(
        client,
        sourceText="Archivo original",
        sourceDetails=[{"label": "Patio", "value": "Sí", "section": "Detalles"}],
    )
    row = client.get("/api/catalog").json()[0]
    assert row["reference"] == "GMP-TEST"
    assert "sourceText" not in row and "sourceDetails" not in row and "description" not in row
    detail = client.get("/api/properties/GMP-TEST").json()
    assert detail["description"] == PAYLOAD["description"]
    assert detail["sourceDetails"][0]["label"] == "Patio"
    assert client.get("/api/properties/no-existe").status_code == 404
    assert client.get("/api/properties/invalid%3Aref").status_code == 404
    item["published"] = False
    assert (
        client.put(
            f"/api/admin/properties/{item['id']}",
            headers=AUTH,
            json={k: v for k, v in item.items() if k != "id"},
        ).status_code
        == 200
    )
    assert client.get("/api/catalog").json() == []
    assert client.get("/api/properties/GMP-TEST").status_code == 404
    assert client.get(f"/api/admin/preview/{item['id']}").status_code == 401
    assert (
        client.get(f"/api/admin/preview/{item['id']}", headers=AUTH).json()["sourceText"]
        == "Archivo original"
    )


@pytest.mark.parametrize("availability", ["Vendida", "Alquilada"])
def test_retired_property_is_not_public(client, availability):
    published(client, availability=availability)
    assert client.get("/api/catalog").json() == []
    assert client.get("/api/properties/GMP-TEST").status_code == 404


@pytest.mark.parametrize(
    "values",
    [
        {"latitude": "-34.123456"},
        {"latitude": "-91", "longitude": "-56"},
        {"verifiedAt": "2026-02-30"},
        {"verifiedAt": "2999-01-01"},
        {"videoUrl": "https://evil.example/watch?v=123"},
        {"tourUrl": "javascript:alert(1)"},
        {"planUrl": "http://example.com/plan.pdf"},
        {"sourceUrl": "javascript:alert(1)"},
        {"garage": -1},
    ],
)
def test_editor_rejects_unverified_or_unsafe_extension_values(client, values):
    assert (
        client.post("/api/admin/properties", headers=AUTH, json={**PAYLOAD, **values}).status_code
        == 422
    )


def test_inquiry_persists_once_and_never_discloses_contacts_publicly(client, monkeypatch):
    monkeypatch.setenv("LEADS_ENABLED", "true")
    data = inquiry()
    first = client.post("/api/inquiries", json=data)
    assert first.status_code == 201 and first.json() == {"id": data["id"], "received": True}
    assert client.post("/api/inquiries", json=data).json() == first.json()
    assert client.post("/api/inquiries", json={**data, "contact": "095000000"}).status_code == 409
    assert client.get("/api/admin/inquiries").status_code == 401
    rows = client.get("/api/admin/inquiries", headers=AUTH).json()
    assert len(rows) == 1 and rows[0]["contact"] == data["contact"]
    assert (
        client.put(
            f"/api/admin/inquiries/{data['id']}", headers=AUTH, json={"status": "Contactada"}
        ).status_code
        == 200
    )
    assert client.get("/api/admin/inquiries", headers=AUTH).json()[0]["first_response_at"]
    counters = client.get("/api/admin/metrics", headers=AUTH).json()["counters"]
    assert sum(row["count"] for row in counters if row["event"] == "lead_received") == 1
    assert data["contact"] not in str(counters)
    assert client.delete(f"/api/admin/inquiries/{data['id']}").status_code == 401
    assert client.delete(f"/api/admin/inquiries/{data['id']}", headers=AUTH).status_code == 204
    assert client.delete(f"/api/admin/inquiries/{data['id']}", headers=AUTH).status_code == 404


def test_inquiry_email_settings_and_send_are_private_and_idempotent(client, monkeypatch):
    from backend import notifications

    for key, value in {
        "RESEND_API_KEY": "test",
        "INQUIRY_EMAIL_TO": "owner@example.com",
        "INQUIRY_EMAIL_FROM": "gmp@example.com",
    }.items():
        monkeypatch.setenv(key, value)
    send = Mock(return_value={"id": "email-test"})
    monkeypatch.setattr(notifications.resend.Emails, "send", send)
    path = "/api/admin/notification-settings"
    assert client.get(path).status_code == 401
    assert client.put(path, json={"enabled": True}).status_code == 401
    assert client.get(path, headers=AUTH).json() == {"enabled": False, "configured": True}
    assert client.put(path, headers=AUTH, json={"enabled": True}).json()["enabled"]
    payload = inquiry(contactKind="email", contact="person@example.com", message="Me interesa")
    assert client.post("/api/inquiries", json=payload).status_code == 201
    assert client.post("/api/inquiries", json=payload).status_code == 201
    assert send.call_count == 1
    params, options = send.call_args.args
    assert params["to"] == ["owner@example.com"] and params["reply_to"] == payload["contact"]
    assert payload["message"] in params["text"] and options["idempotency_key"].endswith(
        payload["id"]
    )
    assert not client.put(path, headers=AUTH, json={"enabled": False}).json()["enabled"]
    assert client.post("/api/inquiries", json=inquiry()).status_code == 201
    assert send.call_count == 1


def test_email_failure_does_not_lose_inquiry(client, monkeypatch):
    from backend import notifications

    for key in ("RESEND_API_KEY", "INQUIRY_EMAIL_TO", "INQUIRY_EMAIL_FROM"):
        monkeypatch.setenv(key, "test")
    monkeypatch.setattr(
        notifications.resend.Emails, "send", Mock(side_effect=RuntimeError("secret"))
    )
    assert (
        client.put(
            "/api/admin/notification-settings", headers=AUTH, json={"enabled": True}
        ).status_code
        == 200
    )
    data = inquiry()
    assert client.post("/api/inquiries", json=data).status_code == 201
    assert client.get("/api/admin/inquiries", headers=AUTH).json()[0]["id"] == data["id"]


@pytest.mark.parametrize(
    "changes",
    [
        {"consent": False},
        {"website": "spam"},
        {"contactKind": "email", "contact": "not-an-email"},
        {"contact": "abcde"},
        {"intent": "visit"},
        {"name": "x"},
        {"contact": "a\nb@c.com", "contactKind": "email"},
    ],
)
def test_inquiry_validation(client, changes):
    assert client.post("/api/inquiries", json=inquiry(**changes)).status_code == 422


def test_visit_needs_published_property_and_receipt_can_be_disabled(client, monkeypatch):
    monkeypatch.setenv("LEADS_ENABLED", "true")
    assert (
        client.post("/api/inquiries", json=inquiry(intent="visit", reference="missing")).status_code
        == 404
    )
    published(client)
    assert (
        client.post(
            "/api/inquiries",
            json=inquiry(intent="visit", reference="GMP-TEST", preference="Martes de tarde"),
        ).status_code
        == 201
    )
    monkeypatch.setenv("LEADS_ENABLED", "false")
    assert not client.get("/api/site-config").json()["leadsEnabled"]
    assert client.post("/api/inquiries", json=inquiry()).status_code == 503


def test_shared_rate_limits_are_enforced_and_expire(client):
    session_factory = api.app.dependency_overrides[api.db]
    request = Mock()
    request.client.host = "127.0.0.1"
    request.headers = {}
    for _ in range(2):
        with next(session_factory()) as session:
            enforce_limit(session, request, "shared-test", 2, 60)
    with next(session_factory()) as session:
        with pytest.raises(api.HTTPException) as error:
            enforce_limit(session, request, "shared-test", 2, 60)
        assert error.value.status_code == 429
        assert int(error.value.headers["Retry-After"]) >= 1
        assert "127.0.0.1" not in session.scalar(select(RequestLimit.key))


def test_inquiry_rate_limit(client, monkeypatch):
    monkeypatch.setenv("LEADS_ENABLED", "true")
    for _ in range(5):
        assert client.post("/api/inquiries", json=inquiry()).status_code == 201
    blocked = client.post("/api/inquiries", json=inquiry())
    assert blocked.status_code == 429 and blocked.headers["retry-after"]


def test_events_are_deduplicated_and_accept_no_pii(client):
    data = {"id": str(uuid4()), "event": "property_view"}
    assert client.post("/api/events", json=data).status_code == 204
    assert client.post("/api/events", json=data).status_code == 204
    assert (
        client.post("/api/events", json={**data, "contact": "no@data.example"}).status_code == 422
    )
    assert (
        client.post(
            "/api/events",
            json={**data, "id": str(uuid4()), "event": "web_vital", "metric": "INP", "value": 130},
        ).status_code
        == 204
    )
    assert (
        client.post(
            "/api/events", json={**data, "id": str(uuid4()), "event": "web_vital"}
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/events", json={**data, "id": str(uuid4()), "metric": "CLS", "value": 1}
        ).status_code
        == 422
    )
    assert client.get("/api/admin/metrics").status_code == 401
    counters = client.get("/api/admin/metrics", headers=AUTH).json()["counters"]
    assert sum(row["count"] for row in counters if row["event"] == "property_view") == 1
    assert any(row["dimension"].endswith("/INP/good") for row in counters)


def test_images_need_public_reference_and_variants_preserve_original(client, monkeypatch):
    image = BytesIO()
    Image.new("RGB", (1200, 800), (20, 50, 30)).save(image, format="JPEG")
    objects = {}
    storage = Mock()
    storage.put_object.side_effect = lambda **values: objects.update(
        {values["Key"]: values["Body"]}
    )
    storage.get_object.side_effect = lambda **values: {"Body": BytesIO(objects[values["Key"]])}
    monkeypatch.setattr(api, "storage", lambda: storage)
    uploaded = client.post(
        "/api/admin/images",
        headers=AUTH,
        files={"file": ("photo.jpg", image.getvalue(), "image/jpeg")},
    ).json()["url"]
    assert client.get(uploaded).status_code == 404
    assert client.get(uploaded, headers=AUTH).headers["cache-control"] == "no-store"
    item = published(client, image=uploaded, images=[uploaded])
    variant = client.get(uploaded + "?w=160&format=webp")
    assert variant.status_code == 200 and variant.headers["content-type"] == "image/webp"
    assert max(Image.open(BytesIO(variant.content)).size) <= 160
    assert Image.open(BytesIO(client.get(uploaded).content)).size == (1200, 800)
    assert client.get(uploaded + "?w=123").status_code == 404
    client.delete(f"/api/admin/properties/{item['id']}", headers=AUTH)
    assert client.get(uploaded).status_code == 404


def test_request_limits_reject_oversized_json_before_validation(client):
    response = client.post(
        "/api/auth/login", content=b"x" * 5000, headers={"Content-Type": "application/json"}
    )
    assert response.status_code == 413
    assert "x" * 10 not in response.text


def test_audit_records_names_of_fields_without_values(client):
    item = published(client)
    history = client.get("/api/admin/audit", headers=AUTH).json()
    assert any(
        row["reference"] == item["reference"] and row["action"] == "property_created"
        for row in history
    )
    assert PAYLOAD["description"] not in str(history)
    assert client.get("/api/admin/audit").status_code == 401


def test_expired_inquiry_is_not_listed_or_editable(client):
    data = inquiry()
    assert client.post("/api/inquiries", json=data).status_code == 201
    with next(api.app.dependency_overrides[api.db]()) as session:
        item = session.get(Inquiry, data["id"])
        item.expires_at = datetime.now(UTC) - timedelta(days=1)
        session.commit()
    assert client.get("/api/admin/inquiries", headers=AUTH).json() == []
    assert (
        client.put(
            f"/api/admin/inquiries/{data['id']}", headers=AUTH, json={"status": "Cerrada"}
        ).status_code
        == 404
    )

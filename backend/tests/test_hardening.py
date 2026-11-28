import os
import subprocess
import sys
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from sqlalchemy import select

import backend.app as api
from backend.maintenance import expired_report, storage_report
from backend.models import AdminUser, Inquiry
from backend.tests.test_api import AUTH, PAYLOAD


def test_vercel_entrypoint_starts_from_backend_directory(client):
    environment = {**os.environ, "DATABASE_URL": "sqlite:///:memory:"}
    environment.pop("VERCEL", None)
    result = subprocess.run(  # noqa: S603
        [
            sys.executable,
            "-c",
            "import app; from fastapi.testclient import TestClient; "
            "assert TestClient(app.app).get('/api/health').json() == {'status': 'ok'}",
        ],
        cwd=api.ROOT / "backend",
        env=environment,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stderr


def test_property_requires_explicit_publication(client):
    payload = {key: value for key, value in PAYLOAD.items() if key != "published"}
    result = client.post("/api/admin/properties", json=payload, headers=AUTH)
    assert result.status_code == 201
    assert result.json()["published"] is False
    assert client.get("/api/catalog").json() == []
    assert client.get(f"/api/properties/{result.json()['id']}").status_code == 404


def test_production_signing_key_is_not_an_integration_credential(client, monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("JWT_SECRET", "test-signing-secret-with-more-than-32-characters")
    monkeypatch.setenv("ADMIN_INTEGRATION_TOKEN", "test-integration-secret-at-least-32-characters")
    monkeypatch.delenv("ALLOW_LEGACY_ADMIN_TOKEN", raising=False)
    assert client.get("/api/admin/properties", headers=AUTH).status_code == 401
    assert (
        client.get(
            "/api/admin/properties",
            headers={"Authorization": "Bearer test-signing-secret-with-more-than-32-characters"},
        ).status_code
        == 401
    )
    assert (
        client.get(
            "/api/admin/properties",
            headers={"Authorization": "Bearer test-integration-secret-at-least-32-characters"},
        ).status_code
        == 200
    )
    with next(api.app.dependency_overrides[api.db]()) as session:
        session.add(
            AdminUser(
                username="auditor", password_hash=api.password_hasher.hash("test-only-password-123")
            )
        )
        session.commit()
    result = client.post(
        "/api/auth/login", json={"username": "auditor", "password": "test-only-password-123"}
    )
    assert result.status_code == 200
    assert (
        client.get(
            "/api/admin/properties",
            headers={"Authorization": "Bearer " + result.json()["access_token"]},
        ).status_code
        == 200
    )


def test_approximate_coordinates_are_redacted_in_every_public_contract(client):
    payload = {
        **PAYLOAD,
        "published": True,
        "reference": "GEO-TEST",
        "latitude": "-34.761234",
        "longitude": "-56.221234",
        "locationPrecision": "approximate",
    }
    assert client.post("/api/admin/properties", headers=AUTH, json=payload).status_code == 201
    for url in ("/api/catalog", "/api/properties", "/api/properties/GEO-TEST"):
        data = client.get(url).json()
        row = data[0] if isinstance(data, list) else data
        assert float(row["latitude"]) == -34.76 and float(row["longitude"]) == -56.22
    assert (
        float(client.get("/api/admin/properties", headers=AUTH).json()[0]["latitude"]) == -34.761234
    )


def test_chunked_body_does_not_bypass_actual_stream_limit(client):
    response = client.post(
        "/api/auth/login",
        content=iter([b'{"username":"', b"x" * 5000, b'"}']),
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 413


def test_maintenance_defaults_to_inventory_and_never_deletes_storage(client):
    from unittest.mock import Mock

    with next(api.app.dependency_overrides[api.db]()) as session:
        session.add(
            Inquiry(
                id=str(uuid4()),
                name="Expired local test",
                contact_kind="phone",
                contact="094000000",
                intent="buyer",
                expires_at=datetime.now(UTC) - timedelta(days=1),
            )
        )
        session.commit()
        assert expired_report(session)["inquiries"] == 1
        assert session.scalar(select(Inquiry)) is not None
        assert expired_report(session, apply=True)["inquiries"] == 1
        assert session.scalar(select(Inquiry)) is None
        storage = Mock()
        storage.get_paginator.return_value.paginate.return_value = [
            {"Contents": [{"Key": "unreferenced.jpg"}]}
        ]
        result = storage_report(session, storage, "test-bucket")
        assert result["deleted"] == 0 and result["unreferencedCandidates"] == ["unreferenced.jpg"]
        storage.delete_object.assert_not_called()

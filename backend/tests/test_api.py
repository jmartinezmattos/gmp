import os
from datetime import UTC, datetime, timedelta
from io import BytesIO
from unittest.mock import Mock

import jwt

os.environ["DATABASE_URL"] = "sqlite://"
os.environ["ADMIN_TOKEN"] = "test-only-token-with-at-least-32-characters"

import pytest
from PIL import Image
from sqlalchemy import func, select

import backend.app as api
from backend.app import app, db

AUTH = {"Authorization": "Bearer test-only-token-with-at-least-32-characters"}
PAYLOAD = dict(
    title="Casa de prueba",
    location="Pocitos, Montevideo",
    operation="Venta",
    kind="Casa",
    price=200000,
    currency="USD",
    bedrooms=2,
    bathrooms=1,
    area=90,
    description="Descripción de prueba de la propiedad.",
    image="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0",
    published=False,
)


def test_authorization(client):
    assert client.post("/api/admin/properties", json=PAYLOAD).status_code == 401
    assert (
        client.get(
            "/api/admin/properties", headers={"Authorization": "Bearer incorrecto"}
        ).status_code
        == 401
    )


def test_manual_catalog_order_requires_admin_and_persists(client):
    first = client.post(
        "/api/admin/properties", json={**PAYLOAD, "published": True}, headers=AUTH
    ).json()
    second = client.post(
        "/api/admin/properties", json={**PAYLOAD, "published": True}, headers=AUTH
    ).json()
    draft = client.post("/api/admin/properties", json=PAYLOAD, headers=AUTH).json()
    order = [draft["id"], second["id"], first["id"]]
    assert client.put("/api/admin/property-order", json={"ids": order}).status_code == 401
    assert (
        client.put(
            "/api/admin/property-order", json={"ids": [first["id"]]}, headers=AUTH
        ).status_code
        == 409
    )
    assert (
        client.put("/api/admin/property-order", json={"ids": order}, headers=AUTH).status_code
        == 200
    )
    assert [p["id"] for p in client.get("/api/admin/properties", headers=AUTH).json()] == order
    for path in ("/api/properties", "/api/catalog"):
        assert [p["id"] for p in client.get(path).json()] == [second["id"], first["id"]]
    third = client.post(
        "/api/admin/properties", json={**PAYLOAD, "published": True}, headers=AUTH
    ).json()
    assert [p["id"] for p in client.get("/api/catalog").json()] == [
        second["id"],
        first["id"],
        third["id"],
    ]


def test_publish_edit_and_hide(client):
    created = client.post("/api/admin/properties", json=PAYLOAD, headers=AUTH)
    assert created.status_code == 201, created.text
    assert client.get("/api/properties").json() == []
    key = created.json()["id"]
    published = {**PAYLOAD, "published": True, "title": "Casa actualizada"}
    assert (
        client.put(f"/api/admin/properties/{key}", json=published, headers=AUTH).status_code == 200
    )
    assert client.get("/api/properties").json()[0]["title"] == "Casa actualizada"
    assert client.put(f"/api/admin/properties/{key}", json=PAYLOAD, headers=AUTH).status_code == 200
    assert client.get("/api/properties").json() == []


@pytest.mark.parametrize("published", [False, True])
def test_delete_property_requires_admin_and_removes_gallery(client, account, published):
    payload = {
        **PAYLOAD,
        "published": published,
        "images": [PAYLOAD["image"], "https://example.com/second.jpg"],
    }
    created = client.post("/api/admin/properties", json=payload, headers=AUTH).json()
    other = client.post("/api/admin/properties", json=PAYLOAD, headers=AUTH).json()
    path = f"/api/admin/properties/{created['id']}"
    assert client.delete(path).status_code == 401
    assert client.delete(path, headers={"Authorization": "Bearer wrong"}).status_code == 401
    assert len(client.get("/api/admin/properties", headers=AUTH).json()) == 2
    login = client.post(
        "/api/auth/login", json={"username": "test-admin", "password": "local-test-password-only"}
    ).json()
    response = client.delete(path, headers={"Authorization": f"Bearer {login['access_token']}"})
    assert response.status_code == 204
    assert response.content == b""
    assert response.headers["cache-control"] == "no-store"
    assert client.get("/api/properties").json() == []
    assert [row["id"] for row in client.get("/api/admin/properties", headers=AUTH).json()] == [
        other["id"]
    ]
    iterator = app.dependency_overrides[db]()
    session = next(iterator)
    assert session.scalar(select(func.count()).select_from(api.PropertyImage)) == 1
    iterator.close()
    assert client.delete(path, headers=AUTH).status_code == 404


def test_delete_cors_allows_only_configured_origins(client):
    for origin, status in [("http://localhost:5175", 200), ("https://untrusted.example", 400)]:
        response = client.options(
            "/api/admin/properties/example",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "DELETE",
                "Access-Control-Request-Headers": "Authorization",
            },
        )
        assert response.status_code == status
        if status == 200:
            assert "DELETE" in response.headers["access-control-allow-methods"]
            assert response.headers["access-control-allow-origin"] == origin
        else:
            assert "access-control-allow-origin" not in response.headers


def test_invalid_payload(client):
    assert (
        client.post(
            "/api/admin/properties", json={**PAYLOAD, "price": -1}, headers=AUTH
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/admin/properties", json={**PAYLOAD, "image": "javascript:alert(1)"}, headers=AUTH
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/admin/properties", json={**PAYLOAD, "unexpected": True}, headers=AUTH
        ).status_code
        == 422
    )
    assert (
        client.put("/api/admin/properties/missing", json=PAYLOAD, headers=AUTH).status_code == 404
    )


def test_upload_validation(client):
    assert (
        client.post(
            "/api/admin/images",
            files={"file": ("image.png", b"not an image", "image/png")},
            headers=AUTH,
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/admin/images",
            files={"file": ("image.png", b"x" * (5 * 1024 * 1024 + 1), "image/png")},
            headers=AUTH,
        ).status_code
        == 413
    )


@pytest.mark.parametrize("format_name", ["GIF", "BMP", "TIFF"])
def test_upload_rejects_unsupported_real_formats_even_with_jpeg_mime(
    client, monkeypatch, format_name
):
    picture = BytesIO()
    Image.new("RGB", (8, 8)).save(picture, format_name)
    fake = Mock()
    monkeypatch.setattr(api, "storage", lambda: fake)
    response = client.post(
        "/api/admin/images",
        files={"file": ("photo.jpg", picture.getvalue(), "image/jpeg")},
        headers=AUTH,
    )
    assert response.status_code == 422
    fake.put_object.assert_not_called()


def test_upload_rejects_excessive_dimensions_and_four_megabyte_limit(client, monkeypatch):
    picture = BytesIO()
    Image.new("1", (5000, 4001)).save(picture, "PNG")
    fake = Mock()
    monkeypatch.setattr(api, "storage", lambda: fake)
    for data, status in [(picture.getvalue(), 422), (b"x" * (4 * 1024 * 1024 + 1), 413)]:
        response = client.post(
            "/api/admin/images", files={"file": ("large.png", data, "image/png")}, headers=AUTH
        )
        assert response.status_code == status
    fake.put_object.assert_not_called()


def test_upload_returns_recoverable_storage_error_without_internal_details(client, monkeypatch):
    from botocore.exceptions import ClientError

    picture = BytesIO()
    Image.new("RGB", (8, 8)).save(picture, "PNG")
    fake = Mock()
    fake.put_object.side_effect = ClientError(
        {"Error": {"Code": "AccessDenied", "Message": "private-storage-details"}}, "PutObject"
    )
    monkeypatch.setattr(api, "storage", lambda: fake)
    response = client.post(
        "/api/admin/images",
        files={"file": ("photo.png", picture.getvalue(), "image/png")},
        headers=AUTH,
    )
    assert response.status_code == 503
    assert "private-storage-details" not in response.text
    assert "Intenta de nuevo" in response.json()["detail"]


def test_cors(client):
    response = client.options(
        "/api/admin/properties",
        headers={"Origin": "https://untrusted.example", "Access-Control-Request-Method": "POST"},
    )
    assert "access-control-allow-origin" not in response.headers


def test_en_pozo_and_land(client):
    assert (
        client.post(
            "/api/admin/properties", json={**PAYLOAD, "operation": "En pozo"}, headers=AUTH
        ).status_code
        == 201
    )
    result = client.post(
        "/api/admin/properties",
        json={
            **PAYLOAD,
            "kind": "Terreno",
            "bedrooms": 0,
            "bathrooms": 0,
            "area": 24000,
            "published": True,
        },
        headers=AUTH,
    )
    assert result.status_code == 201
    assert client.get("/api/properties").json()[0]["kind"] == "Terreno"


def test_admin_list_and_headers(client):
    client.post("/api/admin/properties", json=PAYLOAD, headers=AUTH)
    response = client.get("/api/admin/properties", headers=AUTH)
    assert len(response.json()) == 1
    assert response.headers["cache-control"] == "no-store"
    assert response.headers["x-content-type-options"] == "nosniff"
    assert client.get("/api/health").json() == {"status": "ok"}


def test_missing_admin_configuration(client, monkeypatch):
    monkeypatch.setenv("ADMIN_TOKEN", "")
    assert client.get("/api/admin/properties", headers=AUTH).status_code == 503


def test_storage_roundtrip_and_reencoding(client, monkeypatch):
    objects = {}
    fake = Mock()

    def put(**values):
        objects[values["Key"]] = values["Body"]

    def get(**values):
        return {"Body": BytesIO(objects[values["Key"]])}

    fake.put_object.side_effect = put
    fake.get_object.side_effect = get
    monkeypatch.setattr(api, "storage", lambda: fake)
    png = BytesIO()
    Image.new("RGB", (2400, 20), (10, 40, 30)).save(png, format="PNG")
    result = client.post(
        "/api/admin/images",
        headers=AUTH,
        files={"file": ("picture.png", png.getvalue(), "image/png")},
    )
    assert result.status_code == 200
    path = result.json()["url"]
    assert client.get(path).status_code == 404
    response = client.get(path, headers=AUTH)
    assert response.status_code == 200
    picture = Image.open(BytesIO(response.content))
    assert picture.format == "JPEG"
    assert max(picture.size) <= 2000
    assert response.headers["content-type"] == "image/jpeg"
    assert (
        client.post(
            "/api/admin/properties", json={**PAYLOAD, "image": path}, headers=AUTH
        ).status_code
        == 201
    )


def test_invalid_and_missing_images(client, monkeypatch):
    assert client.get("/api/images/invalid.jpg").status_code == 404
    assert client.get("/api/images/00000000-0000-0000-0000-000000000000").status_code == 404
    fake = Mock()
    fake.get_object.side_effect = OSError("internal credential details")
    monkeypatch.setattr(api, "storage", lambda: fake)
    response = client.get("/api/images/00000000-0000-0000-0000-000000000000.jpg")
    assert response.status_code == 404
    assert "credential" not in response.text


def test_storage_configuration(client, monkeypatch):
    for key in [
        "AWS_ENDPOINT_URL_S3",
        "S3_ENDPOINT_URL",
        "AWS_ACCESS_KEY_ID",
        "AWS_SECRET_ACCESS_KEY",
    ]:
        monkeypatch.delenv(key, raising=False)
    assert (
        client.get("/api/images/00000000-0000-0000-0000-000000000000.jpg", headers=AUTH).status_code
        == 503
    )
    monkeypatch.setenv("AWS_ENDPOINT_URL_S3", "https://storage.example.com")
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "test-access-key")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "test-secret-for-mocked-storage")
    fake = Mock()
    monkeypatch.setattr(api.boto3, "client", fake)
    api.storage()
    assert fake.call_args.kwargs["config"].s3["addressing_style"] == "path"


@pytest.fixture
def account(client):
    iterator = app.dependency_overrides[db]()
    session = next(iterator)
    user = api.AdminUser(
        username="test-admin", password_hash=api.password_hasher.hash("local-test-password-only")
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    key = user.id
    iterator.close()
    return key


def test_login_session_and_no_secret_disclosure(client, account):
    response = client.post(
        "/api/auth/login", json={"username": "test-admin", "password": "local-test-password-only"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["expires_in"] == 3600
    assert response.headers["cache-control"] == "no-store"
    assert "local-test-password-only" not in response.text
    assert "password_hash" not in response.text
    auth = {"Authorization": f"Bearer {data['access_token']}"}
    assert client.get("/api/admin/properties", headers=auth).status_code == 200
    assert client.post("/api/admin/properties", json=PAYLOAD, headers=auth).status_code == 201


def test_login_unknown_and_wrong_password(client, account):
    for username in ["test-admin", "unknown-admin"]:
        response = client.post(
            "/api/auth/login", json={"username": username, "password": "incorrect-test-password"}
        )
        assert response.status_code == 401
        assert response.json()["detail"] == "Usuario o contraseña incorrectos"
    response = client.post(
        "/api/auth/login", json={"username": "test-admin", "password": "secret-" + ("x" * 300)}
    )
    assert response.status_code == 422
    assert "secret-" not in response.text


def test_login_lockout_is_persistent(client, account):
    for _ in range(5):
        assert (
            client.post(
                "/api/auth/login",
                json={"username": "test-admin", "password": "incorrect-test-password"},
            ).status_code
            == 401
        )
    response = client.post(
        "/api/auth/login", json={"username": "test-admin", "password": "local-test-password-only"}
    )
    assert response.status_code == 429
    assert response.headers["retry-after"] == "900"


def test_session_expiration_and_revocation(client, account):
    now = datetime.now(UTC)
    expired = jwt.encode(
        {
            "sub": account,
            "iat": now - timedelta(hours=2),
            "exp": now - timedelta(hours=1),
            "iss": "gmp-api",
            "aud": "gmp-admin",
            "ver": 0,
        },
        os.environ["ADMIN_TOKEN"],
        algorithm="HS256",
    )
    assert (
        client.get(
            "/api/admin/properties", headers={"Authorization": f"Bearer {expired}"}
        ).status_code
        == 401
    )
    login = client.post(
        "/api/auth/login", json={"username": "test-admin", "password": "local-test-password-only"}
    ).json()
    iterator = app.dependency_overrides[db]()
    session = next(iterator)
    user = session.get(api.AdminUser, account)
    user.token_version += 1
    session.commit()
    iterator.close()
    assert (
        client.get(
            "/api/admin/properties", headers={"Authorization": f"Bearer {login['access_token']}"}
        ).status_code
        == 401
    )


def test_login_unconfigured(client, monkeypatch):
    monkeypatch.setenv("ADMIN_TOKEN", "")
    assert (
        client.post(
            "/api/auth/login",
            json={"username": "test-admin", "password": "local-test-password-only"},
        ).status_code
        == 503
    )


def test_gallery_metadata_survives_edit_and_publication(client):
    payload = {
        **PAYLOAD,
        "bathrooms": None,
        "reference": "GMP-REAL",
        "landArea": 500,
        "sourceDetails": [{"section": "DETALLES", "label": "FONDO", "value": "SI"}],
        "sourceUrl": "http://www.gonzalomartinez.com.uy/bc/ref.asp?ref=GMP-REAL",
        "images": [PAYLOAD["image"], "https://example.com/second.jpg"],
    }
    created = client.post("/api/admin/properties", json=payload, headers=AUTH)
    assert created.status_code == 201
    row = created.json()
    assert row["images"] == payload["images"]
    assert row["bathrooms"] is None
    property_id = row.pop("id")
    row["published"] = True
    response = client.put(f"/api/admin/properties/{property_id}", json=row, headers=AUTH)
    assert response.status_code == 200
    public = client.get("/api/properties").json()[0]
    for field in ("images", "sourceDetails", "sourceUrl", "reference", "landArea", "bathrooms"):
        assert public[field] == payload[field]


def test_gallery_rejects_unsafe_urls_and_malformed_keys(client):
    for url in ("javascript:alert(1)", "/api/images/" + "x" * 36 + ".jpg"):
        response = client.post(
            "/api/admin/properties", json={**PAYLOAD, "images": [url]}, headers=AUTH
        )
        assert response.status_code == 422


def test_gallery_removal_and_new_cover_persist_without_affecting_other_properties(client):
    photos = [PAYLOAD["image"], "https://example.com/second.jpg", "https://example.com/third.jpg"]
    payload = {**PAYLOAD, "images": photos, "published": True, "sourceText": "Original GMP"}
    first = client.post("/api/admin/properties", json=payload, headers=AUTH).json()
    second = client.post("/api/admin/properties", json=payload, headers=AUTH).json()
    path = f"/api/admin/properties/{first['id']}"
    edited = {**payload, "image": photos[1], "images": [photos[1], photos[2]]}
    assert client.put(path, json=edited).status_code == 401
    assert client.put(path, json=edited, headers=AUTH).status_code == 200
    rows = {row["id"]: row for row in client.get("/api/properties").json()}
    assert rows[first["id"]]["image"] == photos[1]
    assert rows[first["id"]]["images"] == photos[1:]
    assert rows[first["id"]]["sourceText"] == payload["sourceText"]
    assert rows[second["id"]]["images"] == photos
    iterator = app.dependency_overrides[db]()
    session = next(iterator)
    assert (
        session.scalar(
            select(func.count())
            .select_from(api.PropertyImage)
            .where(api.PropertyImage.property_id == first["id"])
        )
        == 2
    )
    iterator.close()
    invalid = {**edited, "image": "", "images": []}
    assert client.put(path, json=invalid, headers=AUTH).status_code == 422
    assert client.get("/api/properties").json() == list(rows.values())


def test_gallery_limit_includes_cover(client):
    photos = [f"https://example.com/{index}.jpg" for index in range(100)]
    response = client.post(
        "/api/admin/properties", json={**PAYLOAD, "images": photos}, headers=AUTH
    )
    assert response.status_code == 422
    assert client.get("/api/admin/properties", headers=AUTH).json() == []
    response = client.post(
        "/api/admin/properties",
        json={**PAYLOAD, "image": photos[0], "images": photos},
        headers=AUTH,
    )
    assert response.status_code == 201
    assert len(response.json()["images"]) == 100


def test_real_catalog_import_is_idempotent_and_preserves_edits(client, monkeypatch):
    from botocore.exceptions import ClientError

    from backend import import_catalog as importer

    iterator = app.dependency_overrides[db]()
    session = next(iterator)
    monkeypatch.setattr(importer, "engine", session.get_bind())
    objects = {}
    fake = Mock()

    def get(**values):
        if values["Key"] not in objects:
            raise ClientError({"Error": {"Code": "NoSuchKey"}}, "GetObject")
        return {"Body": BytesIO(objects[values["Key"]])}

    def put(**values):
        objects[values["Key"]] = values["Body"]

    fake.get_object.side_effect = get
    fake.put_object.side_effect = put
    monkeypatch.setattr(importer, "storage", lambda: fake)
    importer.import_catalog()
    importer.import_catalog()
    assert fake.put_object.call_count == 45
    catalog = client.get("/api/properties").json()
    assert len(catalog) == 9
    assert sum(len(row["images"]) for row in catalog) == 45
    item = catalog[0]
    property_id = item.pop("id")
    item["title"] = "Cambio del administrador"
    assert (
        client.put(f"/api/admin/properties/{property_id}", json=item, headers=AUTH).status_code
        == 200
    )
    with pytest.raises(RuntimeError, match="no se sobrescribieron"):
        importer.import_catalog()
    assert client.get("/api/properties").json()[0]["title"] == item["title"]
    iterator.close()


def test_neighborhood_management_and_location_visibility(client):
    neighborhood = {"department": "Montevideo", "city": "Montevideo", "name": "Pocitos"}
    assert client.get("/api/admin/neighborhoods").status_code == 401
    assert client.post("/api/admin/neighborhoods", json=neighborhood).status_code == 401
    created = client.post("/api/admin/neighborhoods", json=neighborhood, headers=AUTH)
    assert created.status_code == 201
    key = created.json()["id"]
    assert (
        client.post("/api/admin/neighborhoods", json=neighborhood, headers=AUTH).status_code == 409
    )
    assert client.get("/api/admin/neighborhoods", headers=AUTH).json()[0]["name"] == "Pocitos"
    payload = {
        **PAYLOAD,
        "department": "Montevideo",
        "city": "Montevideo",
        "neighborhood": "Pocitos",
        "showDepartment": False,
        "showCity": True,
        "showNeighborhood": True,
        "published": True,
    }
    prop = client.post("/api/admin/properties", json=payload, headers=AUTH)
    assert prop.status_code == 201, prop.text
    assert prop.json()["location"] == "Montevideo, Pocitos"
    assert client.get("/api/catalog").json()[0]["location"] == "Montevideo, Pocitos"
    assert (
        client.put(
            f"/api/admin/neighborhoods/{key}",
            json={**neighborhood, "name": "Pocitos Nuevo"},
            headers=AUTH,
        ).status_code
        == 200
    )
    assert client.delete(f"/api/admin/neighborhoods/{key}", headers=AUTH).status_code == 204
    assert client.get("/api/catalog").json()[0]["location"] == "Montevideo, Pocitos"
    invalid = {**payload, "showCity": False, "showNeighborhood": False}
    assert client.post("/api/admin/properties", json=invalid, headers=AUTH).status_code == 422


def test_local_branch_rejects_upload_to_production_storage(client, monkeypatch):
    monkeypatch.setenv("GMP_LOCAL_BRANCH", "1")
    response = client.post(
        "/api/admin/images",
        headers=AUTH,
        files={"file": ("foto.jpg", b"test", "image/jpeg")},
    )
    assert response.status_code == 503
    assert "rama de prueba" in response.json()["detail"]


@pytest.mark.parametrize(
    "origin",
    ["https://admin.gmp.uy", "https://gmp-frontend-admin.vercel.app", "http://127.0.0.1:5176"],
)
def test_admin_frontend_origins_allow_authenticated_api_preflight(client, origin):
    response = client.options(
        "/api/admin/properties",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin


def test_admin_frontend_origin_does_not_allow_unrelated_sites(client):
    response = client.options(
        "/api/admin/properties",
        headers={"Origin": "https://example.com", "Access-Control-Request-Method": "GET"},
    )
    assert response.status_code == 400

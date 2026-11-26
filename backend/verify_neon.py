"""Verificar el catálogo real: PostgreSQL -> API -> fotos del bucket privado."""

import argparse
import os
from hashlib import sha256

import httpx
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.app import ROOT, Property, PropertyImage, PropertyInput, engine, storage
from backend.import_catalog import prepare_catalog


def verify(base_url):
    if engine.dialect.name != "postgresql":
        raise RuntimeError("La verificación requiere PostgreSQL real")
    expected, objects = prepare_catalog()
    with Session(engine) as session:
        count = session.scalar(select(func.count()).select_from(Property))
        photo_count = session.scalar(select(func.count()).select_from(PropertyImage))
        assert count == len(expected), (count, len(expected))
        assert photo_count == len(objects), (photo_count, len(objects))
        for property_id, payload in expected:
            row = session.get(Property, property_id)
            assert PropertyInput.model_validate(row, from_attributes=True) == payload, property_id
    print(
        f"PostgreSQL: {count} propiedades y {photo_count} fotos relacionadas; datos originales OK."
    )

    client = storage()
    bucket = os.getenv("S3_BUCKET", "uploads")
    with httpx.Client(base_url=base_url, timeout=60) as http:
        response = http.get("/api/properties")
        response.raise_for_status()
        catalog = {row["id"]: row for row in response.json()}
        assert set(catalog) == {key for key, _ in expected}
        for property_id, payload in expected:
            row = dict(catalog[property_id])
            row.pop("id")
            assert PropertyInput.model_validate(row) == payload, property_id
        print(
            f"GET /api/properties: {response.status_code}, {len(catalog)} fichas y galerías completas."
        )
        for key, content, digest in objects.values():
            response = http.get(f"/api/images/{key}")
            response.raise_for_status()
            assert response.headers["content-type"] == "image/jpeg"
            assert sha256(response.content).hexdigest() == digest
            remote = client.get_object(Bucket=bucket, Key=key)
            body = remote["Body"]
            try:
                assert body.read() == content
            finally:
                body.close()
        print(
            f"Object Storage -> API: {len(objects)}/{len(objects)} JPEG, SHA-256 idéntico al original."
        )
        key = next(iter(objects.values()))[0]
        unsigned = http.get(f"{client.meta.endpoint_url.rstrip('/')}/{bucket}/{key}")
        assert unsigned.status_code in {401, 403, 404}, unsigned.status_code
        print(f"Bucket privado: lectura anónima rechazada ({unsigned.status_code}).")
        response = http.get("/api/admin/properties")
        assert response.status_code in {401, 503}
        print(f"Administración: acceso sin credenciales rechazado ({response.status_code}).")

    # Vite must never put the server credentials in browser assets.
    secrets = [os.getenv(name) for name in ("AWS_SECRET_ACCESS_KEY", "DATABASE_URL", "ADMIN_TOKEN")]
    assets = list((ROOT / "frontend/dist/assets").glob("*.js"))
    assert assets, "Ejecutar npm run build antes de verificar"
    for asset in assets:
        content = asset.read_text(encoding="utf-8")
        assert all(secret not in content for secret in secrets if secret)
    print("Build: credenciales del servidor ausentes de JavaScript público.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default="http://127.0.0.1:5175")
    verify(parser.parse_args().base_url)

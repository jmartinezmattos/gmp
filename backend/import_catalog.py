"""Migrar el snapshot real de GMP y sus fotos. No genera datos de demostración."""

import argparse
import json
import os
from hashlib import sha256
from uuid import NAMESPACE_URL, uuid5

from botocore.exceptions import ClientError
from sqlalchemy.orm import Session

from backend.app import ROOT, Property, PropertyInput, apply_property, engine, storage


def prepare_catalog():
    catalog = json.loads((ROOT / "frontend/src/data/properties.json").read_text(encoding="utf-8"))
    public = (ROOT / "frontend/public").resolve()
    prepared, objects = [], {}
    for original in catalog:
        values = dict(original)
        for image_url in original["images"]:
            path = (public / image_url.lstrip("/")).resolve()
            if not path.is_relative_to(public / "images/properties"):
                raise ValueError("Foto fuera del catálogo GMP")
            content = path.read_bytes()
            digest = sha256(content).hexdigest()
            key = f"{uuid5(NAMESPACE_URL, image_url + ':' + digest)}.jpg"
            objects[image_url] = (key, content, digest)
        values["image"] = f"/api/images/{objects[original['image']][0]}"
        values["images"] = [f"/api/images/{objects[url][0]}" for url in original["images"]]
        property_id = values.pop("id")
        prepared.append((property_id, PropertyInput.model_validate(values)))
    return prepared, objects


def import_catalog():
    prepared, objects = prepare_catalog()
    client = storage()
    bucket = os.getenv("S3_BUCKET", "uploads")
    inserted = uploaded = 0
    with Session(engine) as session:
        # Check every row before touching storage. Never replace an administrator's edits.
        for property_id, payload in prepared:
            item = session.get(Property, property_id)
            if item:
                current = PropertyInput.model_validate(item, from_attributes=True)
                if current != payload:
                    raise RuntimeError(f"{property_id}: datos distintos; no se sobrescribieron.")
        for key, content, digest in objects.values():
            try:
                remote = client.get_object(Bucket=bucket, Key=key)
                body = remote["Body"]
                try:
                    stored = body.read()
                finally:
                    body.close()
                if sha256(stored).hexdigest() != digest:
                    raise RuntimeError("Objeto existente con contenido distinto")
            except ClientError as error:
                if error.response["Error"]["Code"] not in {"NoSuchKey", "404", "NotFound"}:
                    raise
                client.put_object(
                    Bucket=bucket,
                    Key=key,
                    Body=content,
                    ContentType="image/jpeg",
                    Metadata={"sha256": digest},
                )
                uploaded += 1
        for property_id, payload in prepared:
            if session.get(Property, property_id):
                continue
            item = Property(id=property_id)
            apply_property(item, payload)
            session.add(item)
            inserted += 1
        session.commit()
    print(
        f"Catálogo: {len(prepared)} propiedades, {inserted} nuevas; "
        f"fotos: {len(objects)} originales, {uploaded} subidas."
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--apply", action="store_true", help="Escribir el catálogo real y las fotos"
    )
    if parser.parse_args().apply:
        import_catalog()
    else:
        items, photos = prepare_catalog()
        print(
            f"Vista previa: {len(items)} propiedades y {len(photos)} fotos. Usar --apply para migrar."
        )

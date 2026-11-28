"""Entorno local aislado: copia explícita del snapshot, sin conexiones a Neon/S3."""

import json
import os
from io import BytesIO
from pathlib import Path
from secrets import token_urlsafe

ROOT = Path(__file__).resolve().parents[1]
directory = ROOT / "output" / "local-review"
directory.mkdir(parents=True, exist_ok=True)
database = directory / "review.db"
os.environ["DATABASE_URL"] = "sqlite:///" + database.as_posix()
os.environ["ADMIN_TOKEN"] = token_urlsafe(48)
os.environ["JWT_SECRET"] = token_urlsafe(48)
os.environ["RATE_LIMIT_SECRET"] = token_urlsafe(48)
os.environ["ADMIN_INTEGRATION_TOKEN"] = ""
for credential in (
    "AWS_ENDPOINT_URL_S3",
    "S3_ENDPOINT_URL",
    "AWS_ACCESS_KEY_ID",
    "AWS_SECRET_ACCESS_KEY",
):
    os.environ[credential] = ""
os.environ["ALLOWED_ORIGINS"] = "http://127.0.0.1:5176,http://localhost:5176"
os.environ["LEADS_ENABLED"] = "true"
os.environ["LEAD_RETENTION_DAYS"] = "90"
os.environ.pop("VERCEL", None)

import uvicorn  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

import backend.app as api  # noqa: E402
from backend.app import (  # noqa: E402
    AdminUser,
    Base,
    Property,
    PropertyInput,  # noqa: E402
    app,
    apply_property,
    engine,
    password_hasher,
)
from backend.models import PropertyImage  # noqa: E402

if __name__ == "__main__":

    class LocalStorage:
        def __init__(self):
            self.root = (directory / "images").resolve()
            self.root.mkdir(exist_ok=True)

        def path(self, key):
            path = (self.root / key).resolve()
            if self.root not in path.parents:
                raise ValueError("Ruta local inválida")
            return path

        def put_object(self, **values):
            self.path(values["Key"]).write_bytes(values["Body"])

        def get_object(self, **values):
            return {"Body": BytesIO(self.path(values["Key"]).read_bytes())}

    local_storage = LocalStorage()
    api.storage = lambda: local_storage
    Base.metadata.create_all(engine)
    password = token_urlsafe(24)
    with Session(engine) as session:
        if not session.query(Property).first():
            rows = json.loads(
                (ROOT / "frontend/src/data/properties.json").read_text(encoding="utf-8")
            )
            for row in rows:
                values = dict(row)
                item = Property(id=values.pop("id"))
                photo_paths = list(dict.fromkeys([values["image"], *values.get("images", [])]))
                values["image"] = "https://example.invalid/local-review.jpg"
                values["images"] = []
                apply_property(item, PropertyInput(**values))
                item.image = photo_paths[0]
                item.photos = [
                    PropertyImage(position=i, external_url=source)
                    for i, source in enumerate(photo_paths)
                ]
                session.add(item)
        user = session.query(AdminUser).filter_by(username="revision-local").first()
        if not user:
            user = AdminUser(username="revision-local")
            session.add(user)
        user.password_hash = password_hasher.hash(password)
        user.failed_attempts = 0
        user.locked_until = None
        user.active = True
        session.commit()
    (directory / "session.json").write_text(
        json.dumps({"username": "revision-local", "password": password}), encoding="utf-8"
    )
    uvicorn.run(app, host="127.0.0.1", port=8007)

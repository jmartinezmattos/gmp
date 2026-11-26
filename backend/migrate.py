"""Aplicar migraciones versionadas con la conexión directa de PostgreSQL."""

import os
from hashlib import sha256

from sqlalchemy import create_engine, text

from backend.app import ROOT


def migrate():
    url = os.getenv("DATABASE_URL_UNPOOLED")
    if not url or not url.startswith(("postgres://", "postgresql://", "postgresql+psycopg://")):
        raise SystemExit("Configurar DATABASE_URL_UNPOOLED de PostgreSQL para migrar.")
    url = "postgresql+psycopg://" + url.split("://", 1)[1]
    engine = create_engine(url, hide_parameters=True)
    try:
        with engine.begin() as connection:
            connection.exec_driver_sql(
                "CREATE TABLE IF NOT EXISTS gmp_schema_migrations "
                "(version TEXT PRIMARY KEY, checksum TEXT NOT NULL, "
                "applied_at TIMESTAMPTZ NOT NULL DEFAULT now())"
            )
            connection.exec_driver_sql("LOCK TABLE gmp_schema_migrations IN EXCLUSIVE MODE")
            for path in sorted((ROOT / "backend" / "migrations").glob("*.sql")):
                sql = path.read_text(encoding="utf-8")
                checksum = sha256(sql.encode()).hexdigest()
                existing = connection.execute(
                    text("SELECT checksum FROM gmp_schema_migrations WHERE version = :version"),
                    {"version": path.name},
                ).scalar_one_or_none()
                if existing:
                    if existing != checksum:
                        raise RuntimeError(f"La migración aplicada {path.name} fue modificada.")
                    print(f"{path.name}: ya aplicada")
                    continue
                connection.exec_driver_sql(sql)
                connection.execute(
                    text("INSERT INTO gmp_schema_migrations (version, checksum) VALUES (:v, :c)"),
                    {"v": path.name, "c": checksum},
                )
                print(f"{path.name}: aplicada")
    finally:
        engine.dispose()


if __name__ == "__main__":
    migrate()

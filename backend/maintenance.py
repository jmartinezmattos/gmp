"""Inventario sin borrado por defecto; purga únicamente datos vencidos si se pide --apply."""

import argparse
import json
import os
from datetime import UTC, datetime

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from backend.app import engine, storage
from backend.models import Inquiry, MetricReceipt, PropertyImage, RequestLimit


def expired_report(session, apply=False):
    now = datetime.now(UTC)
    result = {}
    for model in (Inquiry, MetricReceipt, RequestLimit):
        result[model.__tablename__] = session.scalar(
            select(func.count()).select_from(model).where(model.expires_at < now)
        )
        if apply:
            session.execute(delete(model).where(model.expires_at < now))
    if apply:
        session.commit()
    return result


def storage_report(session, client, bucket):
    referenced = set(
        session.scalars(
            select(PropertyImage.storage_key).where(PropertyImage.storage_key.is_not(None))
        ).all()
    )
    keys = []
    for page in client.get_paginator("list_objects_v2").paginate(Bucket=bucket):
        keys.extend(item["Key"] for item in page.get("Contents", []))
    return {
        "referenced": len(referenced),
        "objects": len(keys),
        "unreferencedCandidates": [key for key in keys if key not in referenced],
        "deleted": 0,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Eliminar únicamente consultas y contadores con vencimiento cumplido",
    )
    parser.add_argument(
        "--storage", action="store_true", help="Inventariar S3; nunca eliminar objetos"
    )
    args = parser.parse_args()
    with Session(engine) as session:
        report = {"applied": args.apply, "expired": expired_report(session, args.apply)}
        if args.storage:
            report["storage"] = storage_report(
                session, storage(), os.getenv("S3_BUCKET", "uploads")
            )
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

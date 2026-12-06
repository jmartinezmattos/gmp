"""Publicación, consultas y métricas mínimas."""

import hashlib
import hmac
import ipaddress
import math
import os
import re
import time
from datetime import UTC, datetime, timedelta
from io import BytesIO
from typing import Literal
from urllib.parse import urlsplit
from uuid import UUID
from zoneinfo import ZoneInfo

from botocore.exceptions import BotoCoreError, ClientError
from fastapi import Depends, HTTPException, Query, Request
from fastapi.responses import JSONResponse, Response
from fastapi.security import HTTPBearer
from PIL import Image
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from sqlalchemy import delete, func, or_, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session, load_only, selectinload

if __package__:
    from . import notifications
    from .models import (
        AuditEvent,
        Inquiry,
        MetricCounter,
        MetricReceipt,
        NotificationSettings,
        Property,
        PropertyImage,
        RequestLimit,
    )
else:
    import notifications
    from models import (
        AuditEvent,
        Inquiry,
        MetricCounter,
        MetricReceipt,
        NotificationSettings,
        Property,
        PropertyImage,
        RequestLimit,
    )

PUBLIC_STATES = ("A confirmar", "Disponible", "Reservada")
PUBLIC_FIELDS = (
    "id",
    "reference",
    "title",
    "location",
    "department",
    "city",
    "neighborhood",
    "showDepartment",
    "showCity",
    "showNeighborhood",
    "operation",
    "kind",
    "price",
    "currency",
    "bedrooms",
    "bathrooms",
    "area",
    "landArea",
    "areaLabel",
    "image",
    "garage",
    "commonExpenses",
    "expensesCurrency",
    "availability",
    "verifiedAt",
    "latitude",
    "longitude",
    "locationPrecision",
    "videoUrl",
    "tourUrl",
    "planUrl",
)


class BodyTooLarge(HTTPException):
    def __init__(self):
        super().__init__(413, "La solicitud supera el tamaño permitido.")


class RequestLimitsMiddleware:
    """Limit the actual ASGI stream before multipart/JSON parsing, including chunked bodies."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in ("POST", "PUT", "PATCH"):
            return await self.app(scope, receive, send)
        path = scope["path"]
        limit = 4 * 1024 * 1024 + 64 * 1024 if path == "/api/admin/images" else 1024 * 1024
        if path in ("/api/auth/login", "/api/events"):
            limit = 4096
        elif path == "/api/inquiries":
            limit = 16384
        headers = dict(scope["headers"])
        try:
            length = int(headers.get(b"content-length", b"0"))
        except ValueError:
            length = limit + 1
        total = 0
        started = False

        async def bounded_receive():
            nonlocal total
            message = await receive()
            total += len(message.get("body", b""))
            if total > limit:
                raise BodyTooLarge()
            return message

        async def observed_send(message):
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
            await send(message)

        try:
            if length > limit:
                raise BodyTooLarge()
            await self.app(scope, bounded_receive, observed_send)
        except BodyTooLarge:
            if not started:
                await JSONResponse(
                    {"detail": "La solicitud supera el tamaño permitido."},
                    status_code=413,
                    headers={"Cache-Control": "no-store"},
                )(scope, receive, send)


def insertion(session, model):
    return (pg_insert if session.bind.dialect.name == "postgresql" else sqlite_insert)(model)


def enforce_limit(session, request, scope, maximum, seconds):
    """Atomic counters shared by workers. IPs are HMAC'd and never stored as plain text."""
    address = request.client.host if request.client else "unknown"
    # Vercel overwrites this platform header. Never trust arbitrary forwarding headers locally.
    if os.getenv("VERCEL"):
        candidate = request.headers.get("x-vercel-forwarded-for", "").split(",")[0].strip()
        try:
            address = str(ipaddress.ip_address(candidate))
        except ValueError:
            pass
    secret = os.getenv("RATE_LIMIT_SECRET") or os.getenv("ADMIN_TOKEN", "")
    if len(secret) < 32 and os.getenv("VERCEL"):
        raise HTTPException(503, "Protección de solicitudes no configurada")
    # Local/test-only fallback; production must use a server secret shared by all workers.
    digest = hmac.new(
        (secret or "local-only").encode(), address.encode(), hashlib.sha256
    ).hexdigest()
    now = time.time()
    bucket = int(now // seconds)
    statement = insertion(session, RequestLimit).values(
        key=f"{scope}:{digest}:{bucket}",
        hits=1,
        expires_at=datetime.fromtimestamp((bucket + 1) * seconds, UTC),
    )
    statement = statement.on_conflict_do_update(
        index_elements=[RequestLimit.key],
        set_={"hits": RequestLimit.hits + 1},
        where=RequestLimit.hits < maximum,
    ).returning(RequestLimit.hits)
    accepted = session.scalar(statement)
    session.execute(delete(RequestLimit).where(RequestLimit.expires_at < datetime.now(UTC)))
    session.commit()
    if accepted is None:
        raise HTTPException(
            429,
            "Demasiadas solicitudes. Intentá nuevamente en unos minutos.",
            headers={"Retry-After": str(max(1, math.ceil((bucket + 1) * seconds - now)))},
        )


def validate_property_extensions(payload):
    if (payload.latitude is None) != (payload.longitude is None):
        raise HTTPException(422, "Completá latitud y longitud juntas, o dejá ambas vacías.")
    if payload.verifiedAt:
        try:
            date = datetime.strptime(payload.verifiedAt, "%Y-%m-%d").date()
            if date > datetime.now(UTC).date():
                raise ValueError()
        except ValueError:
            raise HTTPException(422, "La fecha de verificación no es válida.") from None
    for value, allowed in (
        (
            payload.videoUrl,
            {"youtube.com", "www.youtube.com", "youtu.be", "vimeo.com", "www.vimeo.com"},
        ),
        (payload.tourUrl, {"my.matterport.com"}),
    ):
        if value:
            url = urlsplit(value)
            if url.scheme != "https" or url.hostname not in allowed or url.username or url.password:
                raise HTTPException(
                    422, "Usá un enlace HTTPS de YouTube, Vimeo o Matterport según el campo."
                )
    if payload.planUrl:
        url = urlsplit(payload.planUrl)
        if url.scheme != "https" or not url.hostname or url.username or url.password:
            raise HTTPException(422, "El plano debe ser un enlace HTTPS válido.")
    for value in (payload.sourceUrl, payload.sourceDetailUrl):
        if value:
            url = urlsplit(value)
            if (
                url.scheme not in ("http", "https")
                or not url.hostname
                or url.username
                or url.password
            ):
                raise HTTPException(422, "El enlace de procedencia no es válido.")


def public_query():
    return select(Property).where(
        Property.published.is_(True), Property.availability.in_(PUBLIC_STATES)
    )


def published_reference(session, reference):
    if not re.fullmatch(r"[\w-]{1,64}", reference, flags=re.ASCII):
        raise HTTPException(404, "Propiedad no encontrada")
    item = session.scalar(
        public_query()
        .where(or_(Property.id == reference, Property.reference == reference))
        .options(selectinload(Property.photos))
    )
    if not item:
        raise HTTPException(404, "Esta propiedad no está disponible.")
    return item


def public_dict(item, detail=False):
    result = {key: getattr(item, key) for key in PUBLIC_FIELDS}
    if item.locationPrecision != "exact":
        for field in ("latitude", "longitude"):
            if result[field] is not None:
                result[field] = round(result[field], 2)
    result.update(published=True, images=item.images)
    if detail:
        result.update(
            description=item.description, sourceDetails=item.sourceDetails, sourceUrl=item.sourceUrl
        )
    return result


class InquiryInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    id: UUID
    name: str = Field(min_length=2, max_length=100)
    contactKind: Literal["email", "phone"]
    contact: str = Field(min_length=5, max_length=160)
    intent: Literal["buyer", "owner", "visit"]
    reference: str | None = Field(default=None, pattern=r"^[A-Za-z0-9_-]{1,64}$")
    message: str = Field(default="", max_length=2000)
    preference: str = Field(default="", max_length=160)
    consent: Literal[True]
    website: str = Field(default="", max_length=100)

    @field_validator("contact")
    @classmethod
    def contact_format(cls, value, info):
        if any(ord(c) < 32 for c in value):
            raise ValueError("Contacto inválido")
        if info.data.get("contactKind") == "email" and not re.fullmatch(
            r"[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+", value
        ):
            raise ValueError("Email inválido")
        if info.data.get("contactKind") == "phone" and (
            not re.fullmatch(r"[+0-9() .-]+", value) or not 7 <= len(re.sub(r"\D", "", value)) <= 15
        ):
            raise ValueError("Teléfono inválido")
        return value

    @model_validator(mode="after")
    def validate_contact(self):
        if self.website or any(ord(c) < 32 for c in self.name + self.contact):
            raise ValueError("Datos inválidos")
        if self.contactKind == "email" and not re.fullmatch(
            r"[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+", self.contact
        ):
            raise ValueError("Email inválido")
        if self.contactKind == "phone":
            if (
                not re.fullmatch(r"[+0-9() .-]+", self.contact)
                or not 7 <= len(re.sub(r"\D", "", self.contact)) <= 15
            ):
                raise ValueError("Teléfono inválido")
        if self.intent == "visit" and not self.reference:
            raise ValueError("La visita requiere una propiedad")
        return self


class InquiryUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Literal[
        "Nueva", "Contactada", "Calificada", "Visita confirmada", "Visita realizada", "Cerrada"
    ]


class NotificationUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    enabled: bool


class EventInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: UUID
    event: Literal[
        "search_submit",
        "filter_change",
        "search_empty",
        "property_view",
        "whatsapp_click",
        "visit_request",
        "owner_lead_submit",
        "web_vital",
    ]
    reference: str | None = Field(default=None, pattern=r"^[A-Za-z0-9_-]{1,64}$")
    page: Literal["home", "property", "owners", "zone", "favorites"] = "home"
    device: Literal["mobile", "desktop"] = "desktop"
    metric: Literal["LCP", "INP", "CLS"] | None = None
    value: float | None = Field(default=None, ge=0, le=120000, allow_inf_nan=False)


def count_event(session, event, reference="", dimension=""):
    day = datetime.now(ZoneInfo("America/Montevideo")).strftime("%Y-%m-%d")
    statement = insertion(session, MetricCounter).values(
        key=f"{day}:{event}:{reference}:{dimension}",
        day=day,
        event=event,
        reference=reference,
        dimension=dimension,
        count=1,
    )
    session.execute(
        statement.on_conflict_do_update(
            index_elements=[MetricCounter.key], set_={"count": MetricCounter.count + 1}
        )
    )


def site_config():
    # Activation on hosting is deliberate: receipt must have an assigned owner and retention policy.
    enabled = (
        os.getenv("LEADS_ENABLED", "false" if os.getenv("VERCEL") else "true").lower() == "true"
    )
    retention = min(365, max(1, int(os.getenv("LEAD_RETENTION_DAYS", "90"))))
    return {"leadsEnabled": enabled, "retentionDays": retention, "privacyVersion": "2026-11"}


def install_commerce(app, db, admin, storage, property_output):
    @app.get("/api/site-config")
    def configuration():
        return site_config()

    @app.get("/api/catalog")
    def catalog(session: Session = Depends(db)):
        columns = [getattr(Property, field) for field in PUBLIC_FIELDS]
        items = session.scalars(
            public_query()
            .options(load_only(*columns), selectinload(Property.photos))
            .order_by(Property.display_order, Property.id)
            .limit(200)
        ).all()
        return [public_dict(item) for item in items]

    @app.get("/api/properties/{reference}")
    def public_property(reference: str, session: Session = Depends(db)):
        return public_dict(published_reference(session, reference), detail=True)

    @app.post("/api/inquiries", status_code=201)
    def receive_inquiry(payload: InquiryInput, request: Request, session: Session = Depends(db)):
        config = site_config()
        if not config["leadsEnabled"]:
            raise HTTPException(503, "Por ahora podés contactarnos por WhatsApp o teléfono.")
        values = dict(
            name=payload.name,
            contact_kind=payload.contactKind,
            contact=payload.contact,
            intent=payload.intent,
            reference=payload.reference,
            message=payload.message,
            preference=payload.preference,
        )
        existing = session.get(Inquiry, str(payload.id))
        if existing:
            if any(getattr(existing, key) != value for key, value in values.items()):
                raise HTTPException(
                    409, "Reiniciá el formulario para enviar una consulta diferente."
                )
            return {"id": existing.id, "received": True}
        enforce_limit(session, request, "inquiry", 5, 900)
        if payload.reference:
            published_reference(session, payload.reference)
        now = datetime.now(UTC)
        statement = (
            insertion(session, Inquiry)
            .values(
                id=str(payload.id),
                **values,
                created_at=now,
                expires_at=now + timedelta(days=config["retentionDays"]),
                status="Nueva",
                privacy_version=config["privacyVersion"],
            )
            .on_conflict_do_nothing(index_elements=[Inquiry.id])
            .returning(Inquiry.id)
        )
        created = session.scalar(statement)
        if created:
            count_event(session, "lead_received", payload.reference or "", payload.intent)
        settings = session.get(NotificationSettings, "inquiries") if created else None
        should_notify = bool(settings and settings.email_enabled)
        session.commit()
        if should_notify:
            notifications.send_inquiry(payload)
        return {"id": str(payload.id), "received": True}

    @app.get("/api/admin/notification-settings", dependencies=[Depends(admin)])
    def get_notification_settings(session: Session = Depends(db)):
        settings = session.get(NotificationSettings, "inquiries")
        return {
            "enabled": bool(settings and settings.email_enabled),
            "configured": notifications.configured(),
        }

    @app.put("/api/admin/notification-settings", dependencies=[Depends(admin)])
    def update_notification_settings(payload: NotificationUpdate, session: Session = Depends(db)):
        if payload.enabled and not notifications.configured():
            raise HTTPException(409, "El correo todavía no está configurado en el servidor.")
        statement = insertion(session, NotificationSettings).values(
            id="inquiries", email_enabled=payload.enabled
        )
        session.execute(
            statement.on_conflict_do_update(
                index_elements=[NotificationSettings.id], set_={"email_enabled": payload.enabled}
            )
        )
        session.commit()
        return {"enabled": payload.enabled, "configured": notifications.configured()}

    @app.get("/api/admin/inquiries", dependencies=[Depends(admin)])
    def inquiries(session: Session = Depends(db)):
        records = session.scalars(
            select(Inquiry)
            .where(Inquiry.expires_at > datetime.now(UTC))
            .order_by(Inquiry.created_at.desc())
            .limit(200)
        ).all()
        return [
            {
                field: getattr(record, field)
                for field in (
                    "id",
                    "name",
                    "contact_kind",
                    "contact",
                    "intent",
                    "reference",
                    "message",
                    "preference",
                    "status",
                    "created_at",
                    "expires_at",
                    "first_response_at",
                )
            }
            for record in records
        ]

    @app.put("/api/admin/inquiries/{inquiry_id}")
    def update_inquiry(
        inquiry_id: str,
        payload: InquiryUpdate,
        actor: str = Depends(admin),
        session: Session = Depends(db),
    ):
        item = session.get(Inquiry, inquiry_id)
        if not item or item.expires_at.replace(tzinfo=UTC) <= datetime.now(UTC):
            raise HTTPException(404, "Consulta no encontrada")
        item.status = payload.status
        if (
            payload.status in ("Contactada", "Calificada", "Visita confirmada", "Visita realizada")
            and not item.first_response_at
        ):
            item.first_response_at = datetime.now(UTC)
        session.add(
            AuditEvent(
                actor=actor, action="inquiry_status", reference=item.id, fields=[payload.status]
            )
        )
        session.commit()
        return {"id": item.id, "status": item.status}

    @app.delete("/api/admin/inquiries/{inquiry_id}", status_code=204)
    def delete_inquiry(
        inquiry_id: str, actor: str = Depends(admin), session: Session = Depends(db)
    ):
        item = session.get(Inquiry, inquiry_id)
        if not item:
            raise HTTPException(404, "Consulta no encontrada")
        session.add(AuditEvent(actor=actor, action="inquiry_deleted", reference=item.id, fields=[]))
        session.delete(item)
        session.commit()
        return Response(status_code=204)

    @app.post("/api/events", status_code=204)
    def record_event(payload: EventInput, request: Request, session: Session = Depends(db)):
        enforce_limit(session, request, "events", 120, 60)
        if payload.reference:
            published_reference(session, payload.reference)
        dimension = f"{payload.page}/{payload.device}"
        if payload.event == "web_vital":
            if (
                payload.metric is None
                or payload.value is None
                or (payload.metric == "CLS" and payload.value > 100)
            ):
                raise HTTPException(422, "Medición inválida")
            limits = {"LCP": (2500, 4000), "INP": (200, 500), "CLS": (0.1, 0.25)}[payload.metric]
            rating = (
                "good"
                if payload.value <= limits[0]
                else "needs-improvement"
                if payload.value <= limits[1]
                else "poor"
            )
            dimension += f"/{payload.metric}/{rating}"
        elif payload.metric is not None or payload.value is not None:
            raise HTTPException(422, "Medición inválida")
        receipt = (
            insertion(session, MetricReceipt)
            .values(id=str(payload.id), expires_at=datetime.now(UTC) + timedelta(days=2))
            .on_conflict_do_nothing(index_elements=[MetricReceipt.id])
            .returning(MetricReceipt.id)
        )
        if session.scalar(receipt):
            count_event(session, payload.event, payload.reference or "", dimension)
        session.execute(delete(MetricReceipt).where(MetricReceipt.expires_at < datetime.now(UTC)))
        session.commit()
        return Response(status_code=204)

    @app.get("/api/admin/metrics", dependencies=[Depends(admin)])
    def metrics(days: int = Query(ge=1, le=90, default=28), session: Session = Depends(db)):
        today = datetime.now(ZoneInfo("America/Montevideo"))
        start = (
            (today - timedelta(days=days - 1))
            .replace(hour=0, minute=0, second=0, microsecond=0)
            .astimezone(UTC)
        )
        since = start.astimezone(ZoneInfo("America/Montevideo")).strftime("%Y-%m-%d")
        counters = session.scalars(
            select(MetricCounter).where(MetricCounter.day >= since).order_by(MetricCounter.day)
        ).all()
        retained = [Inquiry.created_at >= start, Inquiry.expires_at > datetime.now(UTC)]
        outcomes = session.execute(
            select(Inquiry.status, func.count()).where(*retained).group_by(Inquiry.status)
        ).all()
        minutes = (
            func.extract("epoch", Inquiry.first_response_at - Inquiry.created_at) / 60
            if session.bind.dialect.name == "postgresql"
            else (func.julianday(Inquiry.first_response_at) - func.julianday(Inquiry.created_at))
            * 1440
        )
        response_minutes = session.scalar(
            select(func.avg(minutes)).where(*retained, Inquiry.first_response_at.is_not(None))
        )
        return {
            "days": days,
            "since": since,
            "timeZone": "America/Montevideo",
            "outcomes": {status: count for status, count in outcomes},
            "averageResponseMinutes": round(max(0, response_minutes), 1)
            if response_minutes is not None
            else None,
            "counters": [
                {
                    "day": item.day,
                    "event": item.event,
                    "reference": item.reference,
                    "dimension": item.dimension,
                    "count": item.count,
                }
                for item in counters
            ],
        }

    @app.get("/api/admin/audit", dependencies=[Depends(admin)])
    def audit(session: Session = Depends(db)):
        return [
            {
                "id": item.id,
                "created_at": item.created_at,
                "actor": item.actor,
                "action": item.action,
                "reference": item.reference,
                "fields": item.fields,
            }
            for item in session.scalars(
                select(AuditEvent).order_by(AuditEvent.created_at.desc()).limit(100)
            ).all()
        ]

    @app.get("/api/admin/preview/{property_id}", dependencies=[Depends(admin)])
    def preview(property_id: str, session: Session = Depends(db)):
        item = session.get(Property, property_id)
        if not item:
            raise HTTPException(404, "Propiedad no encontrada")
        return property_output.model_validate(item)

    @app.get("/api/images/{key}")
    def image(
        key: str,
        w: int = 0,
        format: Literal["jpeg", "webp"] = "jpeg",
        credentials=Depends(HTTPBearer(auto_error=False)),
        session: Session = Depends(db),
    ):
        try:
            if (
                not key.endswith(".jpg")
                or str(UUID(key[:-4])) != key[:-4]
                or w not in (0, 160, 480, 960, 1600)
            ):
                raise ValueError()
        except ValueError:
            raise HTTPException(404, "Imagen no encontrada") from None
        visible = session.scalar(
            public_query()
            .outerjoin(PropertyImage)
            .where(or_(PropertyImage.storage_key == key, Property.image == f"/api/images/{key}"))
            .limit(1)
        )
        private = not visible
        if private:
            try:
                admin(credentials=credentials, session=session)
            except HTTPException:
                raise HTTPException(404, "Imagen no encontrada") from None
        bucket = os.getenv("S3_BUCKET", "uploads")
        client = storage()
        try:
            result = client.get_object(Bucket=bucket, Key=key)
            content = result["Body"].read()
        except (BotoCoreError, ClientError, KeyError, OSError):
            raise HTTPException(404, "Imagen no encontrada") from None
        if w or format == "webp":
            try:
                with Image.open(BytesIO(content), formats=["JPEG"]) as picture:
                    if w:
                        picture.thumbnail((w, w))
                    output = BytesIO()
                    picture.save(output, format="WEBP" if format == "webp" else "JPEG", quality=82)
                    content = output.getvalue()
            except (OSError, ValueError):
                raise HTTPException(404, "Imagen no encontrada") from None
        return Response(
            content,
            media_type="image/webp" if format == "webp" else "image/jpeg",
            headers={"Cache-Control": "no-store" if private else "public, max-age=60, s-maxage=60"},
        )

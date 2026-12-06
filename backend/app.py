import hmac
import os
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from io import BytesIO
from pathlib import Path
from secrets import token_urlsafe
from typing import Literal
from uuid import uuid4

import boto3
import jwt
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, HTTPException, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from PIL import Image, UnidentifiedImageError
from pwdlib import PasswordHash
from pydantic import BaseModel, ConfigDict, Field, HttpUrl, SecretStr
from sqlalchemy import (
    create_engine,
    select,
)
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import (
    Session,
    selectinload,
)
from sqlalchemy.pool import NullPool

if __package__:
    from .commerce import (
        PUBLIC_STATES,
        RequestLimitsMiddleware,
        enforce_limit,
        install_commerce,
        public_dict,
        validate_property_extensions,
    )
    from .models import AdminUser, AuditEvent, Neighborhood, Property, PropertyImage
    from .models import Base as Base
else:
    # Vercel imports app.py directly from the configured backend root.
    from commerce import (
        PUBLIC_STATES,
        RequestLimitsMiddleware,
        enforce_limit,
        install_commerce,
        public_dict,
        validate_property_extensions,
    )
    from models import AdminUser, AuditEvent, Neighborhood, Property, PropertyImage
    from models import Base as Base

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env.local")
load_dotenv(ROOT / ".env")
load_dotenv(ROOT / "backend" / ".env")
database_url = os.getenv("DATABASE_URL", "sqlite:///./backend/local.db")
if os.getenv("VERCEL") and not database_url.startswith(
    ("postgres://", "postgresql://", "postgresql+psycopg://")
):
    raise RuntimeError("DATABASE_URL de PostgreSQL es obligatoria en producción")
if database_url.startswith(("postgres://", "postgresql://")):
    database_url = "postgresql+psycopg://" + database_url.split("://", 1)[1]
engine = create_engine(
    database_url,
    poolclass=NullPool,
    **({"connect_args": {"check_same_thread": False}} if database_url.startswith("sqlite") else {}),
)


password_hasher = PasswordHash.recommended()
dummy_password_hash = password_hasher.hash(token_urlsafe(32))
SESSION_SECONDS = 3600


class LoginInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    username: str = Field(min_length=3, max_length=64, pattern=r"^[A-Za-z0-9_.-]+$")
    password: SecretStr = Field(min_length=1, max_length=256)


class PropertyInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    title: str = Field(min_length=3, max_length=160)
    location: str = Field(min_length=3, max_length=160)
    operation: Literal["Venta", "Alquiler", "En pozo"]
    kind: Literal["Apartamento", "Casa", "Terreno", "Local"]
    price: Decimal = Field(gt=0, le=99999999999, decimal_places=2)
    currency: Literal["USD", "UYU"] = "USD"
    bedrooms: int = Field(ge=0, le=100)
    bathrooms: int | None = Field(ge=0, le=100)
    area: int = Field(gt=0, le=10000000)
    description: str = Field(min_length=10, max_length=10000)
    image: str = Field(max_length=2048)
    published: bool = False
    reference: str | None = Field(default=None, max_length=64)
    landArea: int | None = Field(default=None, ge=0, le=1000000000)
    areaLabel: str | None = Field(default=None, max_length=80)
    images: list[str] = Field(default_factory=list, max_length=100)
    sourceUrl: str | None = Field(default=None, max_length=2048)
    sourceDetailUrl: str | None = Field(default=None, max_length=2048)
    importedAt: str | None = Field(default=None, max_length=40)
    sourceDetails: list[dict[str, str]] = Field(default_factory=list, max_length=300)
    sourceImageUrls: list[str] = Field(default_factory=list, max_length=100)
    sourceText: str | None = Field(default=None, max_length=50000)
    department: str | None = Field(default=None, max_length=80)
    city: str | None = Field(default=None, max_length=80)
    neighborhood: str | None = Field(default=None, max_length=100)
    showDepartment: bool | None = None
    showCity: bool | None = None
    showNeighborhood: bool | None = None
    garage: int | None = Field(default=None, ge=0, le=100)
    commonExpenses: Decimal | None = Field(default=None, ge=0, le=999999999, decimal_places=2)
    expensesCurrency: Literal["USD", "UYU"] = "UYU"
    availability: Literal["A confirmar", "Disponible", "Reservada", "Vendida", "Alquilada"] = (
        "A confirmar"
    )
    verifiedAt: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    latitude: Decimal | None = Field(default=None, ge=-90, le=90, decimal_places=6)
    longitude: Decimal | None = Field(default=None, ge=-180, le=180, decimal_places=6)
    locationPrecision: Literal["approximate", "exact"] = "approximate"
    videoUrl: str | None = Field(default=None, max_length=2048)
    tourUrl: str | None = Field(default=None, max_length=2048)
    planUrl: str | None = Field(default=None, max_length=2048)


class NeighborhoodInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    department: str = Field(min_length=1, max_length=80)
    city: str = Field(min_length=1, max_length=80)
    name: str = Field(min_length=1, max_length=100)


class NeighborhoodOutput(NeighborhoodInput):
    model_config = ConfigDict(from_attributes=True)
    id: str


class PropertyOutput(PropertyInput):
    model_config = ConfigDict(from_attributes=True)
    id: str


class PropertyOrderInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    ids: list[str] = Field(max_length=500)


app = FastAPI(
    title="Gonzalo Martínez Propiedades",
    docs_url=None if os.getenv("VERCEL") else "/docs",
    redoc_url=None,
    openapi_url=None if os.getenv("VERCEL") else "/openapi.json",
)
app.add_middleware(RequestLimitsMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        *os.getenv(
            "ALLOWED_ORIGINS",
            "http://localhost:5175,http://127.0.0.1:5175,http://localhost:5176,http://127.0.0.1:5176",
        ).split(","),
        "https://www.gmp.uy",
        "https://admin.gmp.uy",
        "https://gmp-frontend-admin.vercel.app",
        "http://localhost:5176",
        "http://127.0.0.1:5176",
    ],
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
bearer = HTTPBearer(auto_error=False)


def db():
    with Session(engine) as session:
        yield session


def admin(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    session: Session = Depends(db),
):
    token = os.getenv("JWT_SECRET") or os.getenv("ADMIN_TOKEN", "")
    if len(token) < 32:
        raise HTTPException(503, "Administración no configurada")
    if credentials:
        integration = os.getenv("ADMIN_INTEGRATION_TOKEN", "")
        legacy_enabled = (
            os.getenv(
                "ALLOW_LEGACY_ADMIN_TOKEN", "false" if os.getenv("VERCEL") else "true"
            ).lower()
            == "true"
        )
        if (
            len(integration) >= 32
            and hmac.compare_digest(credentials.credentials.encode(), integration.encode())
        ) or (
            legacy_enabled
            and hmac.compare_digest(
                credentials.credentials.encode(), os.getenv("ADMIN_TOKEN", "").encode()
            )
        ):
            return "integración"
        try:
            payload = jwt.decode(
                credentials.credentials,
                token,
                algorithms=["HS256"],
                audience="gmp-admin",
                issuer="gmp-api",
                options={"require": ["exp", "iat", "sub", "ver"]},
            )
            user = session.get(AdminUser, payload["sub"])
            if user and user.active and payload["ver"] == user.token_version:
                return user.username
        except jwt.InvalidTokenError:
            pass
    raise HTTPException(401, "Credenciales inválidas", headers={"WWW-Authenticate": "Bearer"})


@app.exception_handler(RequestValidationError)
async def validation_error(_request, exc):
    # Validation responses never echo supplied passwords, tokens, or request bodies.
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Revisa los datos ingresados.",
            "errors": [
                {"loc": list(error["loc"]), "type": error["type"]} for error in exc.errors()
            ],
        },
    )


@app.post("/api/auth/login")
def login(payload: LoginInput, request: Request, session: Session = Depends(db)):
    secret = os.getenv("JWT_SECRET") or os.getenv("ADMIN_TOKEN", "")
    if len(secret) < 32:
        raise HTTPException(503, "Administración no configurada")
    enforce_limit(session, request, "login", 20, 900)
    now = datetime.now(UTC)
    user = session.scalar(
        select(AdminUser).where(AdminUser.username == payload.username.lower()).with_for_update()
    )
    if user and user.locked_until and user.locked_until.replace(tzinfo=UTC) > now:
        raise HTTPException(
            429,
            "Demasiados intentos. Intenta de nuevo en 15 minutos.",
            headers={"Retry-After": "900"},
        )
    valid = password_hasher.verify(
        payload.password.get_secret_value(), user.password_hash if user else dummy_password_hash
    )
    if not user or not valid or not user.active:
        if user and user.active:
            user.failed_attempts += 1
            if user.failed_attempts >= 5:
                user.locked_until = now + timedelta(minutes=15)
                user.failed_attempts = 0
            session.commit()
        raise HTTPException(401, "Usuario o contraseña incorrectos")
    user.failed_attempts = 0
    user.locked_until = None
    session.commit()
    token = jwt.encode(
        {
            "sub": user.id,
            "iat": now,
            "exp": now + timedelta(seconds=SESSION_SECONDS),
            "iss": "gmp-api",
            "aud": "gmp-admin",
            "ver": user.token_version,
        },
        secret,
        algorithm="HS256",
    )
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in": SESSION_SECONDS,
        "username": user.username,
    }


@app.middleware("http")
async def headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    if request.url.path.startswith(
        (
            "/api/admin",
            "/api/auth",
            "/api/inquiries",
            "/api/events",
            "/api/catalog",
            "/api/properties",
            "/api/site-config",
        )
    ):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/properties", response_model=list[PropertyOutput])
def properties(session: Session = Depends(db)):
    rows = session.scalars(
        select(Property)
        .options(selectinload(Property.photos))
        .where(Property.published.is_(True), Property.availability.in_(PUBLIC_STATES))
        .order_by(Property.display_order, Property.id)
        .limit(200)
    ).all()
    return [
        PropertyOutput.model_validate(row).model_copy(
            update={
                key: value
                for key, value in public_dict(row).items()
                if key in ("latitude", "longitude")
            }
        )
        for row in rows
    ]


@app.get(
    "/api/admin/properties", dependencies=[Depends(admin)], response_model=list[PropertyOutput]
)
def admin_properties(session: Session = Depends(db)):
    return session.scalars(
        select(Property)
        .options(selectinload(Property.photos))
        .order_by(Property.display_order, Property.id)
        .limit(500)
    ).all()


@app.put("/api/admin/property-order", dependencies=[Depends(admin)])
def reorder_properties(
    payload: PropertyOrderInput, session: Session = Depends(db), actor: str = Depends(admin)
):
    rows = session.scalars(select(Property).order_by(Property.id).with_for_update()).all()
    by_id = {row.id: row for row in rows}
    if len(payload.ids) != len(by_id) or set(payload.ids) != set(by_id):
        raise HTTPException(409, "La lista cambió. Actualizá la página e intentá nuevamente.")
    for position, property_id in enumerate(payload.ids):
        by_id[property_id].display_order = position
    session.add(
        AuditEvent(
            actor=actor,
            action="property_order_updated",
            reference="catalog",
            fields=["display_order"],
        )
    )
    session.commit()
    return {"status": "ok"}


@app.get(
    "/api/admin/neighborhoods",
    dependencies=[Depends(admin)],
    response_model=list[NeighborhoodOutput],
)
def list_neighborhoods(session: Session = Depends(db)):
    return session.scalars(
        select(Neighborhood).order_by(Neighborhood.department, Neighborhood.city, Neighborhood.name)
    ).all()


def save_neighborhood(session, item, payload, actor, action):
    for key, value in payload.model_dump().items():
        setattr(item, key, value)
    session.add(item)
    try:
        session.flush()
        session.add(
            AuditEvent(
                actor=actor, action=action, reference=item.id, fields=["department", "city", "name"]
            )
        )
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(409, "Ya existe ese barrio en la ciudad y departamento indicados")
    session.refresh(item)
    return item


@app.post(
    "/api/admin/neighborhoods",
    dependencies=[Depends(admin)],
    response_model=NeighborhoodOutput,
    status_code=201,
)
def create_neighborhood(
    payload: NeighborhoodInput, session: Session = Depends(db), actor: str = Depends(admin)
):
    return save_neighborhood(session, Neighborhood(), payload, actor, "neighborhood_created")


@app.put(
    "/api/admin/neighborhoods/{item_id}",
    dependencies=[Depends(admin)],
    response_model=NeighborhoodOutput,
)
def update_neighborhood(
    item_id: str,
    payload: NeighborhoodInput,
    session: Session = Depends(db),
    actor: str = Depends(admin),
):
    item = session.get(Neighborhood, item_id)
    if not item:
        raise HTTPException(404, "Barrio no encontrado")
    return save_neighborhood(session, item, payload, actor, "neighborhood_updated")


@app.delete("/api/admin/neighborhoods/{item_id}", dependencies=[Depends(admin)], status_code=204)
def delete_neighborhood(item_id: str, session: Session = Depends(db), actor: str = Depends(admin)):
    item = session.get(Neighborhood, item_id)
    if not item:
        raise HTTPException(404, "Barrio no encontrado")
    session.add(
        AuditEvent(actor=actor, action="neighborhood_deleted", reference=item.id, fields=[])
    )
    session.delete(item)
    session.commit()
    return Response(status_code=204)


def valid_image(value):
    if value.startswith("/api/images/"):
        from uuid import UUID

        key = value.removeprefix("/api/images/")
        try:
            if not key.endswith(".jpg") or str(UUID(key[:-4])) != key[:-4]:
                raise ValueError()
            return
        except ValueError:
            raise HTTPException(422, "Referencia de imagen inválida")
    try:
        url = HttpUrl(value)
        if url.scheme != "https":
            raise ValueError()
    except ValueError:
        raise HTTPException(422, "La imagen debe ser una URL HTTPS o una foto subida")


def apply_property(item, payload):
    validate_property_extensions(payload)
    flags = (payload.showCity, payload.showNeighborhood, payload.showDepartment)
    if any(flag is not None for flag in flags):
        parts = [
            value.strip()
            for enabled, value in zip(
                flags, (payload.city, payload.neighborhood, payload.department), strict=True
            )
            if enabled and value and value.strip()
        ]
        location = ", ".join(dict.fromkeys(parts))
        if len(location) < 3 or len(location) > 160:
            raise HTTPException(
                422, "Eleg? al menos una ubicaci?n visible de hasta 160 caracteres."
            )
        payload = payload.model_copy(update={"location": location})
    urls = list(dict.fromkeys([payload.image, *payload.images]))
    if len(urls) > 100:
        raise HTTPException(422, "Máximo 100 fotos por propiedad")
    for url in urls:
        valid_image(url)
    for key, value in payload.model_dump(exclude={"images"}).items():
        setattr(item, key, value)
    item.photos = [
        PropertyImage(
            position=index,
            storage_key=url.removeprefix("/api/images/")
            if url.startswith("/api/images/")
            else None,
            external_url=None if url.startswith("/api/images/") else url,
        )
        for index, url in enumerate(urls)
    ]


@app.post(
    "/api/admin/properties",
    dependencies=[Depends(admin)],
    response_model=PropertyOutput,
    status_code=201,
)
def create(payload: PropertyInput, session: Session = Depends(db), actor: str = Depends(admin)):
    item = Property()
    apply_property(item, payload)
    existing_order = session.scalars(select(Property.display_order)).all()
    item.display_order = max(existing_order, default=-1) + 1
    session.add(item)
    session.flush()
    session.add(
        AuditEvent(
            actor=actor,
            action="property_created",
            reference=item.reference or item.id,
            fields=list(payload.model_fields_set),
        )
    )
    session.commit()
    session.refresh(item)
    return item


@app.put(
    "/api/admin/properties/{property_id}",
    dependencies=[Depends(admin)],
    response_model=PropertyOutput,
)
def update(
    property_id: str,
    payload: PropertyInput,
    session: Session = Depends(db),
    actor: str = Depends(admin),
):
    item = session.get(Property, property_id)
    if not item:
        raise HTTPException(404, "Propiedad no encontrada")
    changed = [
        key
        for key, value in payload.model_dump().items()
        if key != "images" and getattr(item, key, None) != value
    ]
    if item.images != payload.images:
        changed.append("images")
    apply_property(item, payload)
    session.add(
        AuditEvent(
            actor=actor,
            action="property_updated",
            reference=item.reference or item.id,
            fields=changed,
        )
    )
    session.commit()
    session.refresh(item)
    return item


@app.delete(
    "/api/admin/properties/{property_id}",
    dependencies=[Depends(admin)],
    status_code=204,
)
def delete_property(property_id: str, session: Session = Depends(db), actor: str = Depends(admin)):
    item = session.get(Property, property_id)
    if not item:
        raise HTTPException(404, "Propiedad no encontrada")
    session.add(
        AuditEvent(
            actor=actor, action="property_deleted", reference=item.reference or item.id, fields=[]
        )
    )
    session.delete(item)
    session.commit()
    return Response(status_code=204)


def storage():
    endpoint = os.getenv("AWS_ENDPOINT_URL_S3") or os.getenv("S3_ENDPOINT_URL")
    if not endpoint or not all(
        os.getenv(k) for k in ["AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY"]
    ):
        raise HTTPException(503, "Almacenamiento no configurado")
    return boto3.client(
        "s3",
        endpoint_url=endpoint,
        region_name=os.getenv("AWS_REGION", "us-east-2"),
        config=Config(
            s3={"addressing_style": "path"},
            retries={"max_attempts": 2},
            connect_timeout=10,
            read_timeout=20,
        ),
    )


@app.post("/api/admin/images", dependencies=[Depends(admin)])
async def upload(request: Request, file: UploadFile = File(...), session: Session = Depends(db)):
    if os.getenv("GMP_LOCAL_BRANCH") == "1":
        raise HTTPException(503, "La carga de fotos est? deshabilitada en la rama de prueba local.")
    enforce_limit(session, request, "upload", 100, 3600)
    content = await file.read(4 * 1024 * 1024 + 1)
    if len(content) > 4 * 1024 * 1024:
        raise HTTPException(413, "Máximo 4 MB")
    try:
        # Restrict decoders and reject excessive dimensions before allocating pixels.
        with Image.open(BytesIO(content), formats=["JPEG", "PNG", "WEBP"]) as picture:
            if picture.width * picture.height > 20000000:
                raise HTTPException(422, "La imagen supera el máximo de 20 megapíxeles")
            picture.thumbnail((2000, 2000))
            output = BytesIO()
            picture.convert("RGB").save(output, format="JPEG", quality=85)
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError, ValueError):
        raise HTTPException(422, "Imagen inválida")
    key = f"{uuid4()}.jpg"
    try:
        storage().put_object(
            Bucket=os.getenv("S3_BUCKET", "uploads"),
            Key=key,
            Body=output.getvalue(),
            ContentType="image/jpeg",
        )
    except (BotoCoreError, ClientError):
        raise HTTPException(503, "No se pudo subir la foto. Intenta de nuevo.")
    return {"url": f"/api/images/{key}"}


install_commerce(app, db, admin, lambda: storage(), PropertyOutput)

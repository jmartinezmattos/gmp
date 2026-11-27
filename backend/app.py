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
from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from PIL import Image, UnidentifiedImageError
from pwdlib import PasswordHash
from pydantic import BaseModel, ConfigDict, Field, HttpUrl, SecretStr
from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    create_engine,
    select,
)
from sqlalchemy.orm import (
    DeclarativeBase,
    Mapped,
    Session,
    mapped_column,
    relationship,
    selectinload,
)
from sqlalchemy.pool import NullPool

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


class Base(DeclarativeBase):
    pass


class AdminUser(Base):
    __tablename__ = "admin_users"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    username: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    failed_attempts: Mapped[int] = mapped_column(Integer, default=0)
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    token_version: Mapped[int] = mapped_column(Integer, default=0)


password_hasher = PasswordHash.recommended()
dummy_password_hash = password_hasher.hash(token_urlsafe(32))
SESSION_SECONDS = 3600


class LoginInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    username: str = Field(min_length=3, max_length=64, pattern=r"^[A-Za-z0-9_.-]+$")
    password: SecretStr = Field(min_length=1, max_length=256)


class Property(Base):
    __tablename__ = "properties"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    title: Mapped[str] = mapped_column(String(160))
    location: Mapped[str] = mapped_column(String(160))
    operation: Mapped[str] = mapped_column(String(20))
    kind: Mapped[str] = mapped_column(String(30))
    price: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    currency: Mapped[str] = mapped_column(String(3), default="USD")
    bedrooms: Mapped[int] = mapped_column(Integer)
    bathrooms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    area: Mapped[int] = mapped_column(Integer)
    description: Mapped[str] = mapped_column(Text)
    image: Mapped[str] = mapped_column(String(2048))
    published: Mapped[bool] = mapped_column(Boolean, default=True)
    reference: Mapped[str | None] = mapped_column(String(64), unique=True, nullable=True)
    landArea: Mapped[int | None] = mapped_column(Integer, nullable=True)
    areaLabel: Mapped[str | None] = mapped_column(String(80), nullable=True)
    sourceUrl: Mapped[str | None] = mapped_column(Text, nullable=True)
    sourceDetailUrl: Mapped[str | None] = mapped_column(Text, nullable=True)
    importedAt: Mapped[str | None] = mapped_column(String(40), nullable=True)
    sourceDetails: Mapped[list] = mapped_column(JSON, default=list)
    sourceImageUrls: Mapped[list] = mapped_column(JSON, default=list)
    sourceText: Mapped[str | None] = mapped_column(Text, nullable=True)
    photos: Mapped[list["PropertyImage"]] = relationship(
        cascade="all, delete-orphan", order_by="PropertyImage.position"
    )

    @property
    def images(self):
        return [photo.url for photo in self.photos]


class PropertyImage(Base):
    __tablename__ = "property_images"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    property_id: Mapped[str] = mapped_column(ForeignKey("properties.id"), index=True)
    position: Mapped[int] = mapped_column(Integer)
    storage_key: Mapped[str | None] = mapped_column(String(100), nullable=True)
    external_url: Mapped[str | None] = mapped_column(String(2048), nullable=True)

    @property
    def url(self):
        return f"/api/images/{self.storage_key}" if self.storage_key else self.external_url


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
    published: bool = True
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


class PropertyOutput(PropertyInput):
    model_config = ConfigDict(from_attributes=True)
    id: str


app = FastAPI(
    title="Gonzalo Martínez Propiedades",
    docs_url=None if os.getenv("VERCEL") else "/docs",
    redoc_url=None,
    openapi_url=None if os.getenv("VERCEL") else "/openapi.json",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("ALLOWED_ORIGINS", "http://localhost:5175,http://127.0.0.1:5175").split(
        ","
    ),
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
    token = os.getenv("ADMIN_TOKEN", "")
    if len(token) < 32:
        raise HTTPException(503, "Administración no configurada")
    if credentials:
        # The server-only bootstrap token remains available for integration tooling.
        if hmac.compare_digest(credentials.credentials.encode(), token.encode()):
            return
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
                return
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
def login(payload: LoginInput, session: Session = Depends(db)):
    secret = os.getenv("ADMIN_TOKEN", "")
    if len(secret) < 32:
        raise HTTPException(503, "Administración no configurada")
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
    if request.url.path.startswith(("/api/admin", "/api/auth")):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/properties", response_model=list[PropertyOutput])
def properties(session: Session = Depends(db)):
    return session.scalars(
        select(Property)
        .options(selectinload(Property.photos))
        .where(Property.published.is_(True))
        .order_by(Property.id)
        .limit(200)
    ).all()


@app.get(
    "/api/admin/properties", dependencies=[Depends(admin)], response_model=list[PropertyOutput]
)
def admin_properties(session: Session = Depends(db)):
    return session.scalars(
        select(Property).options(selectinload(Property.photos)).order_by(Property.id).limit(500)
    ).all()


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
def create(payload: PropertyInput, session: Session = Depends(db)):
    item = Property()
    apply_property(item, payload)
    session.add(item)
    session.commit()
    session.refresh(item)
    return item


@app.put(
    "/api/admin/properties/{property_id}",
    dependencies=[Depends(admin)],
    response_model=PropertyOutput,
)
def update(property_id: str, payload: PropertyInput, session: Session = Depends(db)):
    item = session.get(Property, property_id)
    if not item:
        raise HTTPException(404, "Propiedad no encontrada")
    apply_property(item, payload)
    session.commit()
    session.refresh(item)
    return item


@app.delete(
    "/api/admin/properties/{property_id}",
    dependencies=[Depends(admin)],
    status_code=204,
)
def delete_property(property_id: str, session: Session = Depends(db)):
    item = session.get(Property, property_id)
    if not item:
        raise HTTPException(404, "Propiedad no encontrada")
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
async def upload(file: UploadFile = File(...)):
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


@app.get("/api/images/{key}")
def image(key: str):
    from uuid import UUID

    try:
        UUID(key.removesuffix(".jpg"))
        if not key.endswith(".jpg"):
            raise ValueError()
    except ValueError:
        raise HTTPException(404)
    try:
        result = storage().get_object(Bucket=os.getenv("S3_BUCKET", "uploads"), Key=key)
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(404, "Imagen no encontrada")
    return Response(
        result["Body"].read(),
        media_type="image/jpeg",
        headers={"Cache-Control": "public, max-age=86400"},
    )

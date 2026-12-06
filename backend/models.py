"""Persistencia de catálogo y operación comercial; sin conexiones al importar."""

from datetime import UTC, datetime
from decimal import Decimal
from uuid import uuid4

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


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


class Neighborhood(Base):
    __tablename__ = "neighborhoods"
    __table_args__ = (UniqueConstraint("department", "city", "name", name="uq_neighborhood_place"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    department: Mapped[str] = mapped_column(String(80))
    city: Mapped[str] = mapped_column(String(80))
    name: Mapped[str] = mapped_column(String(100))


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
    published: Mapped[bool] = mapped_column(Boolean, default=False)
    display_order: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    reference: Mapped[str | None] = mapped_column(String(64), unique=True, nullable=True)
    landArea: Mapped[int | None] = mapped_column(Integer, nullable=True)
    areaLabel: Mapped[str | None] = mapped_column(String(80), nullable=True)
    sourceUrl: Mapped[str | None] = mapped_column(Text, nullable=True)
    sourceDetailUrl: Mapped[str | None] = mapped_column(Text, nullable=True)
    importedAt: Mapped[str | None] = mapped_column(String(40), nullable=True)
    sourceDetails: Mapped[list] = mapped_column(JSON, default=list)
    sourceImageUrls: Mapped[list] = mapped_column(JSON, default=list)
    sourceText: Mapped[str | None] = mapped_column(Text, nullable=True)
    department: Mapped[str | None] = mapped_column(String(80), nullable=True)
    city: Mapped[str | None] = mapped_column(String(80), nullable=True)
    neighborhood: Mapped[str | None] = mapped_column(String(100), nullable=True)
    showDepartment: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    showCity: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    showNeighborhood: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    garage: Mapped[int | None] = mapped_column(Integer, nullable=True)
    commonExpenses: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    expensesCurrency: Mapped[str] = mapped_column(String(3), default="UYU")
    availability: Mapped[str] = mapped_column(String(20), default="A confirmar")
    verifiedAt: Mapped[str | None] = mapped_column(String(10), nullable=True)
    latitude: Mapped[Decimal | None] = mapped_column(Numeric(9, 6), nullable=True)
    longitude: Mapped[Decimal | None] = mapped_column(Numeric(9, 6), nullable=True)
    locationPrecision: Mapped[str] = mapped_column(String(20), default="approximate")
    videoUrl: Mapped[str | None] = mapped_column(String(2048), nullable=True)
    tourUrl: Mapped[str | None] = mapped_column(String(2048), nullable=True)
    planUrl: Mapped[str | None] = mapped_column(String(2048), nullable=True)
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


class RequestLimit(Base):
    __tablename__ = "request_limits"
    key: Mapped[str] = mapped_column(String(160), primary_key=True)
    hits: Mapped[int] = mapped_column(Integer, default=1)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)


class NotificationSettings(Base):
    __tablename__ = "notification_settings"
    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    email_enabled: Mapped[bool] = mapped_column(Boolean, default=False)


class Inquiry(Base):
    __tablename__ = "inquiries"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC)
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    name: Mapped[str] = mapped_column(String(100))
    contact_kind: Mapped[str] = mapped_column(String(10))
    contact: Mapped[str] = mapped_column(String(160))
    intent: Mapped[str] = mapped_column(String(20))
    reference: Mapped[str | None] = mapped_column(String(64), nullable=True)
    message: Mapped[str] = mapped_column(Text, default="")
    preference: Mapped[str] = mapped_column(String(160), default="")
    status: Mapped[str] = mapped_column(String(30), default="Nueva")
    privacy_version: Mapped[str] = mapped_column(String(20), default="2026-11")
    first_response_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


class AuditEvent(Base):
    __tablename__ = "audit_events"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC)
    )
    actor: Mapped[str] = mapped_column(String(64))
    action: Mapped[str] = mapped_column(String(40))
    reference: Mapped[str] = mapped_column(String(64))
    fields: Mapped[list] = mapped_column(JSON, default=list)


class MetricCounter(Base):
    __tablename__ = "metric_counters"
    key: Mapped[str] = mapped_column(String(240), primary_key=True)
    day: Mapped[str] = mapped_column(String(10), index=True)
    event: Mapped[str] = mapped_column(String(40))
    reference: Mapped[str] = mapped_column(String(64), default="")
    dimension: Mapped[str] = mapped_column(String(100), default="")
    count: Mapped[int] = mapped_column(Integer, default=1)


class MetricReceipt(Base):
    __tablename__ = "metric_receipts"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)

ALTER TABLE properties ALTER COLUMN published SET DEFAULT false;
ALTER TABLE properties ADD COLUMN department VARCHAR(80);
ALTER TABLE properties ADD COLUMN city VARCHAR(80);
ALTER TABLE properties ADD COLUMN neighborhood VARCHAR(100);
ALTER TABLE properties ADD COLUMN garage INTEGER;
ALTER TABLE properties ADD COLUMN "commonExpenses" NUMERIC(14, 2);
ALTER TABLE properties ADD COLUMN "expensesCurrency" VARCHAR(3) NOT NULL DEFAULT 'UYU';
ALTER TABLE properties ADD COLUMN availability VARCHAR(20) NOT NULL DEFAULT 'A confirmar';
ALTER TABLE properties ADD COLUMN "verifiedAt" VARCHAR(10);
ALTER TABLE properties ADD COLUMN latitude NUMERIC(9, 6);
ALTER TABLE properties ADD COLUMN longitude NUMERIC(9, 6);
ALTER TABLE properties ADD COLUMN "locationPrecision" VARCHAR(20) NOT NULL DEFAULT 'approximate';
ALTER TABLE properties ADD COLUMN "videoUrl" VARCHAR(2048);
ALTER TABLE properties ADD COLUMN "tourUrl" VARCHAR(2048);
ALTER TABLE properties ADD COLUMN "planUrl" VARCHAR(2048);
ALTER TABLE properties ADD CONSTRAINT property_coordinates_pair CHECK ((latitude IS NULL) = (longitude IS NULL));
ALTER TABLE properties ADD CONSTRAINT property_latitude_range CHECK (latitude BETWEEN -90 AND 90);
ALTER TABLE properties ADD CONSTRAINT property_longitude_range CHECK (longitude BETWEEN -180 AND 180);
ALTER TABLE properties ADD CONSTRAINT property_availability CHECK (availability IN ('A confirmar','Disponible','Reservada','Vendida','Alquilada'));
ALTER TABLE properties ADD CONSTRAINT property_garage CHECK (garage IS NULL OR garage >= 0);

CREATE TABLE request_limits (
    key VARCHAR(160) PRIMARY KEY,
    hits INTEGER NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX ix_request_limits_expires_at ON request_limits(expires_at);
CREATE TABLE inquiries (
    id VARCHAR(36) PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    name VARCHAR(100) NOT NULL,
    contact_kind VARCHAR(10) NOT NULL,
    contact VARCHAR(160) NOT NULL,
    intent VARCHAR(20) NOT NULL,
    reference VARCHAR(64),
    message TEXT NOT NULL,
    preference VARCHAR(160) NOT NULL,
    status VARCHAR(30) NOT NULL,
    privacy_version VARCHAR(20) NOT NULL,
    first_response_at TIMESTAMPTZ
);
CREATE INDEX ix_inquiries_expires_at ON inquiries(expires_at);
CREATE TABLE audit_events (
    id VARCHAR(36) PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL,
    actor VARCHAR(64) NOT NULL,
    action VARCHAR(40) NOT NULL,
    reference VARCHAR(64) NOT NULL,
    fields JSON NOT NULL
);
CREATE TABLE metric_counters (
    key VARCHAR(240) PRIMARY KEY,
    day VARCHAR(10) NOT NULL,
    event VARCHAR(40) NOT NULL,
    reference VARCHAR(64) NOT NULL,
    dimension VARCHAR(100) NOT NULL,
    count INTEGER NOT NULL
);
CREATE INDEX ix_metric_counters_day ON metric_counters(day);
CREATE TABLE metric_receipts (
    id VARCHAR(36) PRIMARY KEY,
    expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX ix_metric_receipts_expires_at ON metric_receipts(expires_at);

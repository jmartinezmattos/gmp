CREATE TABLE admin_users (
    id VARCHAR(36) PRIMARY KEY,
    username VARCHAR(64) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    active BOOLEAN NOT NULL,
    failed_attempts INTEGER NOT NULL,
    locked_until TIMESTAMPTZ,
    token_version INTEGER NOT NULL
);
CREATE UNIQUE INDEX ix_admin_users_username ON admin_users (username);

CREATE TABLE properties (
    id VARCHAR(36) PRIMARY KEY,
    title VARCHAR(160) NOT NULL,
    location VARCHAR(160) NOT NULL,
    operation VARCHAR(20) NOT NULL,
    kind VARCHAR(30) NOT NULL,
    price NUMERIC(14, 2) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    bedrooms INTEGER NOT NULL,
    bathrooms INTEGER,
    area INTEGER NOT NULL,
    description TEXT NOT NULL,
    image VARCHAR(2048) NOT NULL,
    published BOOLEAN NOT NULL,
    reference VARCHAR(64) UNIQUE,
    "landArea" INTEGER,
    "areaLabel" VARCHAR(80),
    "sourceUrl" TEXT,
    "sourceDetailUrl" TEXT,
    "importedAt" VARCHAR(40),
    "sourceDetails" JSON NOT NULL,
    "sourceImageUrls" JSON NOT NULL,
    "sourceText" TEXT
);

CREATE TABLE property_images (
    id VARCHAR(36) PRIMARY KEY,
    property_id VARCHAR(36) NOT NULL REFERENCES properties(id),
    position INTEGER NOT NULL,
    storage_key VARCHAR(100),
    external_url VARCHAR(2048)
);
CREATE INDEX ix_property_images_property_id ON property_images (property_id);

CREATE TABLE notification_settings (
    id VARCHAR(32) PRIMARY KEY,
    email_enabled BOOLEAN NOT NULL DEFAULT FALSE
);

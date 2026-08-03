-- RateRadar local PostgreSQL initialization
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- quotes table with PostGIS geography columns
CREATE TABLE IF NOT EXISTS quotes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    origin_address       TEXT NOT NULL,
    destination_address TEXT NOT NULL,
    origin              GEOGRAPHY(POINT, 4326) NOT NULL,
    destination         GEOGRAPHY(POINT, 4326) NOT NULL,
    vehicle_type        VARCHAR(20) NOT NULL CHECK (vehicle_type IN ('motorcycle', 'light_truck', 'heavy_truck')),
    distance_km         DECIMAL(10, 2) NOT NULL,
    duration_minutes    INT NOT NULL,
    predicted_price     DECIMAL(12, 2),
    eta_minutes         INT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quotes_created_at   ON quotes(created_at);
CREATE INDEX IF NOT EXISTS idx_quotes_origin       ON quotes USING GIST(origin);
CREATE INDEX IF NOT EXISTS idx_quotes_destination ON quotes USING GIST(destination);
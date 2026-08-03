import { ValueTransformer } from 'typeorm';

/**
 * Geographic point used across the Quote entity and service layer.
 * Stored as `{ lng, lat }` in TypeScript; persisted as PostGIS
 * `GEOGRAPHY(POINT, 4326)`.
 */
export type GeoPoint = { lng: number; lat: number };

const POINT_RE = /^SRID=\d+;POINT\(([-\d.]+)\s+([-\d.]+)\)$/i;
const POINT_BARE_RE = /^POINT\(([-\d.]+)\s+([-\d.]+)\)$/i;

function parsePoint(value: unknown): GeoPoint | null {
  if (value == null) return null;
  if (typeof value === 'object' && value !== null) {
    // Possible GeoJSON Point { type:'Point', coordinates:[lng,lat] }
    const v = value as { type?: string; coordinates?: unknown };
    if (Array.isArray(v.coordinates) && v.coordinates.length === 2) {
      const lng = Number(v.coordinates[0]);
      const lat = Number(v.coordinates[1]);
      if (Number.isFinite(lng) && Number.isFinite(lat)) return { lng, lat };
    }
  }
  if (typeof value !== 'string') return null;

  const ewkt = POINT_RE.exec(value) || POINT_BARE_RE.exec(value);
  if (ewkt) {
    const lng = Number(ewkt[1]);
    const lat = Number(ewkt[2]);
    if (Number.isFinite(lng) && Number.isFinite(lat)) return { lng, lat };
  }
  // WKB hex is left untouched here; persistence path in PR1 deliberately uses
  // explicit ST_AsText/EWKT selects so we never need raw WKB parsing.
  return null;
}

/**
 * Transformer between `GeoPoint` (TS) and PostGIS EWKT (database).
 *
 * The entity is read through `ST_AsText(...)`-shaped exports; inserts are
 * performed via raw `ST_GeogFromText(...)` calls (see QuotesService), so
 * `to()` only needs a WKT string form for completeness.
 */
export const geoPointTransformer: ValueTransformer = {
  to(value: GeoPoint | null): string | null {
    if (!value) return null;
    return `SRID=4326;POINT(${value.lng} ${value.lat})`;
  },
  from(value: unknown): GeoPoint | null {
    return parsePoint(value);
  },
};
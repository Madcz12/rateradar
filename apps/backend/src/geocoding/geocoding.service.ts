import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { AxiosError } from 'axios';
import { TtlCache } from '../common/ttl-cache';
import { GeoPoint } from '../quotes/entities/geo-point.transformer';

/** Thrown when an address cannot be resolved to coordinates. */
export class GeocodingError extends Error {
  constructor(address: string, reason: string) {
    super(`Unable to geocode address "${address}": ${reason}`);
    this.name = 'GeocodingError';
  }
}

interface NominatimResult {
  lat: string;
  lon: string;
}

/**
 * GeocodingService — resolves free-text addresses to geographic coordinates
 * using the public Nominatim (OpenStreetMap) HTTP API.
 *
 * Design decisions:
 *  - Free, no API key required (vs Mapbox/Google).
 *  - Results cached in-memory keyed by the address string with a 1-hour TTL
 *    (cache aligns with typical address stability; avoids rate-limit hits).
 *  - Nominatim's usage policy requires a descriptive `User-Agent`.
 *  - Per-request timeout of 5s (scope: all external calls must have timeouts).
 */
@Injectable()
export class GeocodingService {
  private readonly logger = new Logger(GeocodingService.name);
  private readonly cache: TtlCache<GeoPoint>;
  private readonly baseUrl: string;
  private readonly userAgent: string;

  constructor(private readonly http: HttpService) {
    this.cache = new TtlCache<GeoPoint>(60 * 60 * 1000); // 1h TTL
    this.baseUrl =
      process.env.NOMINATIM_BASE_URL ?? 'https://nominatim.openstreetmap.org';
    this.userAgent =
      process.env.NOMINATIM_USER_AGENT ?? 'RateRadar/1.0 (rateradar.app)';
  }

  /**
   * Geocode an address to `{ lng, lat }`.
   * @throws GeocodingError when the address resolves to no coordinates or
   *   the upstream HTTP call fails.
   */
  async geocode(address: string): Promise<GeoPoint> {
    const cached = this.cache.get(address);
    if (cached) return cached;

    try {
      const { data } = await firstValueFrom(
        this.http.get<NominatimResult[]>(`${this.baseUrl}/search`, {
          params: { q: address, format: 'json', limit: 1, addressdetails: 0 },
          headers: { 'User-Agent': this.userAgent },
          timeout: 5000,
        }),
      );

      const first = Array.isArray(data) ? data[0] : undefined;
      if (!first || first.lat == null || first.lon == null) {
        throw new GeocodingError(address, 'no matching location found');
      }

      const point: GeoPoint = { lng: Number(first.lon), lat: Number(first.lat) };
      if (!Number.isFinite(point.lng) || !Number.isFinite(point.lat)) {
        throw new GeocodingError(address, 'invalid coordinates returned');
      }

      this.cache.set(address, point);
      return point;
    } catch (err) {
      if (err instanceof GeocodingError) throw err;
      const reason =
        err instanceof AxiosError
          ? `upstream error ${err.response?.status ?? 'n/a'}`
          : (err as Error).message;
      this.logger.warn(`Geocoding HTTP failure for "${address}": ${reason}`);
      throw new GeocodingError(address, reason);
    }
  }
}
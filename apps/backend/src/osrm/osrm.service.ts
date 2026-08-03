import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { AxiosError } from 'axios';
import { TtlCache } from '../common/ttl-cache';
import { GeoPoint } from '../quotes/entities/geo-point.transformer';

/** Result of an OSRM route calculation. */
export interface OsrmRouteResult {
  /** Driving distance in kilometers. */
  distanceKm: number;
  /** Driving duration in minutes. */
  durationMinutes: number;
}

interface OsrmResponse {
  code: string;
  routes?: Array<{ distance?: number; duration?: number }>;
}

/**
 * OSRMService — calls the OSRM routing API to compute driving distance and
 * duration between two coordinates.
 *
 * Design decisions:
 *  - Results cached in-memory keyed by `"lng1,lat1|lng2,lat2"` with a 1h TTL
 *    (OSRM route distance/duration is stable for a coordinate pair).
 *  - The demo OSRM server throttles to ~1 req/s; on HTTP 429 the client
 *    retries with exponential backoff (200ms, 400ms, ...) up to 4 attempts
 *    before giving up.
 *  - Per-request timeout of 5s. A timeout is surfaced as a recognizable error
 *    so the orchestrator can map it to HTTP 504 (per spec error handling).
 */
@Injectable()
export class OsrmService {
  private readonly logger = new Logger(OsrmService.name);
  private readonly cache: TtlCache<OsrmRouteResult>;
  private readonly baseUrl: string;
  private readonly maxAttempts: number;

  constructor(private readonly http: HttpService) {
    this.cache = new TtlCache<OsrmRouteResult>(60 * 60 * 1000); // 1h TTL
    this.baseUrl = process.env.OSRM_BASE_URL ?? 'https://router.project-osrm.org';
    this.maxAttempts = 4;
  }

  /**
   * Compute the driving route between two points.
   *
   * @throws OsrmTimeoutError on request timeout (mapped to HTTP 504).
   * @throws OsrmRateLimitedError when 429 persists after backoff (HTTP 503).
   * @throws OsrmError on other upstream failures (HTTP 503 fallback).
   */
  async route(from: GeoPoint, to: GeoPoint): Promise<OsrmRouteResult> {
    const key = `${from.lng},${from.lat}|${to.lng},${to.lat}`;
    const cached = this.cache.get(key);
    if (cached) return cached;

    const url = `${this.baseUrl}/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}`;

    let lastError: unknown;
    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      try {
        const { data } = await firstValueFrom(
          this.http.get<OsrmResponse>(url, {
            params: { overview: 'false' },
            timeout: 5000,
          }),
        );

        const route = data?.routes?.[0];
        if (!route || route.distance == null || route.duration == null) {
          throw new OsrmError(`no route returned for ${key}`);
        }

        const result: OsrmRouteResult = {
          distanceKm: Number((route.distance / 1000).toFixed(2)),
          durationMinutes: Math.round(route.duration / 60),
        };
        this.cache.set(key, result);
        return result;
      } catch (err) {
        lastError = err;
        if (this.isTimeout(err)) {
          // Timeouts are not retryable here; surface immediately as 504.
          throw new OsrmTimeoutError(key);
        }
        if (this.isRateLimited(err) && attempt < this.maxAttempts) {
          const delayMs = 200 * Math.pow(2, attempt - 1); // 200, 400, 800, ...
          this.logger.warn(`OSRM 429 for ${key}; retry ${attempt} after ${delayMs}ms`);
          await this.sleep(delayMs);
          continue;
        }
        if (this.isRateLimited(err)) {
          throw new OsrmRateLimitedError(key);
        }
      }
    }
    throw lastError instanceof Error
      ? new OsrmError(`${key}: ${(lastError as Error).message}`)
      : new OsrmError(`${key}: unknown failure`);
  }

  private isTimeout(err: unknown): boolean {
    return (
      err instanceof AxiosError &&
      (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT')
    );
  }

  private isRateLimited(err: unknown): boolean {
    return err instanceof AxiosError && err.response?.status === 429;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

/** OSRM upstream timeout — orchestrator maps to HTTP 504. */
export class OsrmTimeoutError extends Error {
  constructor(key: string) {
    super(`OSRM request timed out for ${key}`);
    this.name = 'OsrmTimeoutError';
  }
}

/** OSRM rate-limited after backoff exhausted — orchestrator maps to HTTP 503. */
export class OsrmRateLimitedError extends Error {
  constructor(key: string) {
    super(`OSRM rate limit (429) exhausted for ${key}`);
    this.name = 'OsrmRateLimitedError';
  }
}

/** Other OSRM failures — orchestrator maps to HTTP 503 fallback. */
export class OsrmError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OsrmError';
  }
}
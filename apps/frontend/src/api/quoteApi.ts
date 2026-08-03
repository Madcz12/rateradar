import axios, { AxiosInstance, AxiosError } from 'axios';

/**
 * Frontend API contract for the RF-01 Route Quoter.
 *
 * Mirrors the NestJS backend DTOs from `apps/backend/src/quotes/dto`.
 *
 * IMPORTANT: the backend uses **camelCase** JSON keys
 * (`vehicleType`, `distanceKm`, `estimatedTariff`, `estimatedEtaMinutes`)
 * — class-validator `@IsEnum(VehicleType)` validates the `vehicleType` field,
 * so the request MUST send `vehicleType`, not `vehicle_type`. The SDD task
 * brief described the types in snake_case; this implementation matches the
 * actual backend contract instead, because that is the stated intent
 * ("QuoteResponse matches the backend DTO").
 */

/** The three vehicle types supported by the quote engine. */
export type VehicleType = 'motorcycle' | 'light_truck' | 'heavy_truck';

/** Request body for `POST /quotes` (mirrors `CreateQuoteDto`). */
export interface CreateQuoteRequest {
  origin: string;
  destination: string;
  vehicleType: VehicleType;
}

/**
 * Response body for `POST /quotes` (mirrors `QuoteResponseDto`).
 *
 * `estimatedTariff` and `estimatedEtaMinutes` are nullable to satisfy the
 * degraded-response scenario (ML service down → backend returns HTTP 200 with
 * tariff/eta null, distance kept).
 */
export interface QuoteResponse {
  id: string;
  origin: string;
  destination: string;
  vehicleType: VehicleType;
  distanceKm: number;
  estimatedTariff: number | null;
  estimatedEtaMinutes: number | null;
  /** ISO-8601 timestamp string returned by the backend. */
  timestamp: string;
}

/** Shape of a NestJS validation error response (class-validator). */
export interface QuoteApiError {
  message: string | string[];
  statusCode: number;
  error?: string;
}

/**
 * Base URL of the NestJS backend. Override via `VITE_API_BASE_URL` for
 * non-local environments; defaults to the local dev server on port 3001.
 */
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3001';

/**
 * Pre-configured axios instance targeting the backend `/quotes` endpoints.
 *
 * The base URL is configurable so the same client works against a deployed
 * backend without changing component code.
 */
export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

/**
 * Extract a human-readable message from an axios error, preferring the
 * backend's structured error body (NestJS validation / mapped HTTP errors)
 * and falling back to axios defaults.
 */
export function toApiError(err: unknown): QuoteApiError {
  if (err instanceof AxiosError && err.response) {
    const { status, data } = err.response;
    const message =
      Array.isArray(data?.message)
        ? (data.message as string[]).join(', ')
        : (data?.message as string | undefined) ?? err.message;
    return {
      statusCode: status,
      message,
      error: data?.error,
    };
  }
  if (err instanceof AxiosError) {
    return { statusCode: 0, message: err.message };
  }
  return { statusCode: 0, message: 'Unexpected error' };
}

/**
 * Submit a new quote request to `POST /quotes`.
 *
 * @returns the full {@link QuoteResponse} (full or degraded — tariff/eta may
 *   be null when the ML service is unavailable).
 * @throws {QuoteApiError} normalized error on any non-2xx response or network
 *   failure. Callers should wrap in try/catch.
 */
export async function createQuote(
  data: CreateQuoteRequest,
): Promise<QuoteResponse> {
  const response = await apiClient.post<QuoteResponse>('/quotes', data);
  return response.data;
}
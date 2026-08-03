import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import axios, { AxiosError } from 'axios';
import {
  createQuote,
  toApiError,
  type CreateQuoteRequest,
  type QuoteResponse,
} from './quoteApi';

// vi.mock is hoisted above imports, so the factory cannot close over
// module-level `const`/`let` bindings.  Use vi.hoisted to pre-declare
// the spy in the hoisted scope.
const { post } = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock('axios', () => {
  return {
    default: {
      create: () => ({ post }),
    },
    AxiosError: class AxiosError extends Error {
      response?: { status: number; data?: unknown };
      constructor(
        message: string,
        code?: string,
        config?: unknown,
        response?: { status: number; data?: unknown },
      ) {
        super(message);
        this.name = 'AxiosError';
        this.response = response;
      }
    },
  };
});

const validRequest: CreateQuoteRequest = {
  origin: 'Av. Paulista 1000, Sao Paulo',
  destination: 'Rua Oscar Freire 200, Sao Paulo',
  vehicleType: 'motorcycle',
};

const validResponse: QuoteResponse = {
  id: '123e4567-e89b-12d3-a456-426614174000',
  origin: validRequest.origin,
  destination: validRequest.destination,
  vehicleType: 'motorcycle',
  distanceKm: 4.2,
  estimatedTariff: 4933.48,
  estimatedEtaMinutes: 8,
  timestamp: '2026-07-30T12:00:00.000Z',
};

const degradedResponse: QuoteResponse = {
  ...validResponse,
  estimatedTariff: null,
  estimatedEtaMinutes: null,
};

describe('createQuote', () => {
  beforeEach(() => post.mockReset());
  afterEach(() => post.mockClear());

  it('posts to /quotes with the camelCase contract and returns the body', async () => {
    post.mockResolvedValueOnce({ data: validResponse });

    const result = await createQuote(validRequest);

    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith('/quotes', validRequest);
    expect(result).toEqual(validResponse);
  });

  it('passes through degraded responses (tariff/eta null, distance kept)', async () => {
    post.mockResolvedValueOnce({ data: degradedResponse });

    const result = await createQuote(validRequest);

    expect(result.estimatedTariff).toBeNull();
    expect(result.estimatedEtaMinutes).toBeNull();
    expect(result.distanceKm).toBe(4.2);
  });
});

describe('toApiError', () => {
  it('normalizes a NestJS validation error (array message) into a string', () => {
    const err = new AxiosError(
      'Request failed with status code 400',
      undefined,
      undefined,
      {
        status: 400,
        data: {
          statusCode: 400,
          message: ['origin must not be empty', 'destination must not be empty'],
          error: 'Bad Request',
        },
      },
    );

    const normalized = toApiError(err);

    expect(normalized.statusCode).toBe(400);
    expect(normalized.message).toBe(
      'origin must not be empty, destination must not be empty',
    );
    expect(normalized.error).toBe('Bad Request');
  });

  it('prefers a single-string backend message when present', () => {
    const err = new AxiosError(
      'Request failed with status code 503',
      undefined,
      undefined,
      {
        status: 503,
        data: { statusCode: 503, message: 'Routing service unavailable' },
      },
    );

    const normalized = toApiError(err);

    expect(normalized.statusCode).toBe(503);
    expect(normalized.message).toBe('Routing service unavailable');
  });

  it('falls back to the axios message on a network error (no response)', () => {
    const err = new AxiosError('Network Error');

    const normalized = toApiError(err);

    expect(normalized.statusCode).toBe(0);
    expect(normalized.message).toBe('Network Error');
  });
});
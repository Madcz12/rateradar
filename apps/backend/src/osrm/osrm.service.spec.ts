import { Test } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { of, throwError } from 'rxjs';
import { AxiosError } from 'axios';
import {
  OsrmService,
  OsrmTimeoutError,
  OsrmRateLimitedError,
  OsrmError,
} from './osrm.service';

describe('OsrmService', () => {
  let service: OsrmService;
  let http: { get: jest.Mock };

  function mockResponse(data: unknown) {
    return { data, status: 200, statusText: 'OK', headers: {}, config: {} as any };
  }

  beforeEach(async () => {
    http = { get: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      providers: [OsrmService, { provide: HttpService, useValue: http }],
    }).compile();
    service = moduleRef.get(OsrmService);
  });

  it('computes distanceKm + durationMinutes and caches by coordinate pair', async () => {
    http.get.mockReturnValueOnce(
      of(mockResponse({ code: 'Ok', routes: [{ distance: 4200, duration: 1080 }] })),
    );

    const from = { lng: -74.07, lat: 4.59 };
    const to = { lng: -74.08, lat: 4.61 };

    const result = await service.route(from, to);

    expect(result).toEqual({ distanceKm: 4.2, durationMinutes: 18 });
    const [url, config] = http.get.mock.calls[0];
    expect(url).toContain('/route/v1/driving/-74.07,4.59;-74.08,4.61');
    expect(config.timeout).toBe(5000);

    // Cached — no second call for the same pair.
    await service.route(from, to);
    expect(http.get).toHaveBeenCalledTimes(1);
  });

  it('throws OsrmError when OSRM returns no route', async () => {
    http.get.mockReturnValueOnce(of(mockResponse({ code: 'NoRoute', routes: [] })));
    await expect(
      service.route({ lng: 0, lat: 0 }, { lng: 1, lat: 1 }),
    ).rejects.toThrow(OsrmError);
  });

  it('throws OsrmTimeoutError on timeout (not retried)', async () => {
    const timeoutErr = new AxiosError('timeout', 'ECONNABORTED');
    http.get.mockReturnValue(throwError(() => timeoutErr));

    await expect(
      service.route({ lng: 0, lat: 0 }, { lng: 1, lat: 1 }),
    ).rejects.toThrow(OsrmTimeoutError);
    // No retry on timeout.
    expect(http.get).toHaveBeenCalledTimes(1);
  });

  it('retries on 429 with backoff then throws OsrmRateLimitedError when exhausted', async () => {
    const four29 = new AxiosError('rate limited', undefined, undefined, undefined, {
      status: 429,
    } as any);
    http.get.mockReturnValue(throwError(() => four29));

    await expect(
      service.route({ lng: 0, lat: 0 }, { lng: 1, lat: 1 }),
    ).rejects.toThrow(OsrmRateLimitedError);
    // maxAttempts = 4
    expect(http.get).toHaveBeenCalledTimes(4);
  });
});
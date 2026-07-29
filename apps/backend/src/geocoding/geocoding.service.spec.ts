import { Test } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { of, throwError } from 'rxjs';
import { AxiosError } from 'axios';
import { GeocodingService, GeocodingError } from './geocoding.service';

describe('GeocodingService', () => {
  let service: GeocodingService;
  let http: { get: jest.Mock };

  function mockResponse(data: unknown) {
    return { data, status: 200, statusText: 'OK', headers: {}, config: {} as any };
  }

  beforeEach(async () => {
    http = { get: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      providers: [
        GeocodingService,
        { provide: HttpService, useValue: http },
      ],
    }).compile();
    service = moduleRef.get(GeocodingService);
  });

  it('resolves an address to a GeoPoint and caches it', async () => {
    http.get.mockReturnValueOnce(
      of(mockResponse([{ lat: '4.5981', lon: '-74.0758' }])),
    );

    const point = await service.geocode('Calle 13, Bogotá');

    expect(point).toEqual({ lng: -74.0758, lat: 4.5981 });
    // Nominatim endpoint + params + User-Agent
    expect(http.get).toHaveBeenCalledTimes(1);
    const [url, config] = http.get.mock.calls[0];
    expect(url).toContain('/search');
    expect(config.params).toMatchObject({ q: 'Calle 13, Bogotá', format: 'json', limit: 1 });
    expect(config.headers).toHaveProperty('User-Agent');
    expect(config.timeout).toBe(5000);

    // Second call is served from cache — no extra HTTP call.
    await service.geocode('Calle 13, Bogotá');
    expect(http.get).toHaveBeenCalledTimes(1);
  });

  it('throws GeocodingError when no location is found', async () => {
    http.get.mockReturnValueOnce(of(mockResponse([])));

    await expect(service.geocode('nowhere xyz')).rejects.toThrow(GeocodingError);
  });

  it('throws GeocodingError on upstream HTTP failure', async () => {
    const axiosErr = new AxiosError('timeout', undefined, undefined, undefined, {
      status: 500,
    } as any);
    http.get.mockReturnValueOnce(throwError(() => axiosErr));

    await expect(service.geocode('boom')).rejects.toThrow(GeocodingError);
    expect(http.get).toHaveBeenCalledTimes(1);
  });
});
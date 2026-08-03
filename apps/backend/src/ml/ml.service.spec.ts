import { Test } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { of, throwError } from 'rxjs';
import { AxiosError } from 'axios';
import { MlService, MlPredictRequest } from './ml.service';

describe('MlService', () => {
  let service: MlService;
  let http: { post: jest.Mock };

  const request: MlPredictRequest = {
    distance_km: 4.2,
    vehicle_type: 'motorcycle',
    hour_of_day: 14,
    day_of_week: 2,
    month: 7,
  };

  function mockResponse(data: unknown) {
    return { data, status: 200, statusText: 'OK', headers: {}, config: {} as any };
  }

  beforeEach(async () => {
    http = { post: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      providers: [MlService, { provide: HttpService, useValue: http }],
    }).compile();
    service = moduleRef.get(MlService);
  });

  it('returns a normalized prediction on success', async () => {
    http.post.mockReturnValueOnce(
      of(
        mockResponse({
          estimated_tariff: 12500.0,
          estimated_eta_minutes: 18.0,
          confidence: 0.82,
        }),
      ),
    );

    const result = await service.predict(request);

    expect(result).toEqual({
      estimated_tariff: 12500,
      estimated_eta_minutes: 18,
      confidence: 0.82,
    });
    const [url, body, config] = http.post.mock.calls[0];
    expect(url).toContain('/predict');
    expect(body).toEqual(request);
    expect(config.timeout).toBe(3000);
  });

  it('degrades to null after exhausting retries on failure', async () => {
    const four2one = new AxiosError('bad', undefined, undefined, undefined, {
      status: 500,
    } as any);
    http.post.mockReturnValue(throwError(() => four2one));

    const result = await service.predict(request);

    expect(result).toBeNull();
    // 1 initial + 2 retries
    expect(http.post).toHaveBeenCalledTimes(3);
  });

  it('retries then succeeds on a transient failure', async () => {
    const err = new AxiosError('boom');
    http.post
      .mockReturnValueOnce(throwError(() => err))
      .mockReturnValueOnce(
        of(
          mockResponse({
            estimated_tariff: 1000,
            estimated_eta_minutes: 5,
            confidence: 0.5,
          }),
        ),
      );

    const result = await service.predict(request);

    expect(result?.estimated_tariff).toBe(1000);
    expect(http.post).toHaveBeenCalledTimes(2);
  });
});
import { Test } from '@nestjs/testing';
import { BadRequestException, GatewayTimeoutException, ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { QuotesService } from './quotes.service';
import { GeocodingService, GeocodingError } from '../geocoding/geocoding.service';
import { OsrmService, OsrmTimeoutError, OsrmRateLimitedError, OsrmError } from '../osrm/osrm.service';
import { MlService } from '../ml/ml.service';
import { VehicleType } from './vehicle-type.enum';

describe('QuotesService (orchestration)', () => {
  let service: QuotesService;
  let dataSource: { query: jest.Mock };
  let geocoding: { geocode: jest.Mock };
  let osrm: { route: jest.Mock };
  let ml: { predict: jest.Mock };

  const origin = { lng: -74.07, lat: 4.59 };
  const destination = { lng: -74.08, lat: 4.61 };

  function returnedRow(overrides: Record<string, unknown> = {}) {
    return {
      id: 'quote-123',
      origin_address: 'A',
      destination_address: 'B',
      vehicle_type: VehicleType.Motorcycle,
      distance_km: '4.2',
      duration_minutes: 18,
      predicted_price: '12500.00',
      eta_minutes: 18,
      created_at: new Date('2026-07-29T00:00:00Z'),
      ...overrides,
    };
  }

  beforeEach(async () => {
    dataSource = { query: jest.fn() };
    geocoding = { geocode: jest.fn() };
    osrm = { route: jest.fn() };
    ml = { predict: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        QuotesService,
        { provide: DataSource, useValue: dataSource },
        { provide: GeocodingService, useValue: geocoding },
        { provide: OsrmService, useValue: osrm },
        { provide: MlService, useValue: ml },
      ],
    }).compile();
    service = moduleRef.get(QuotesService);
  });

  it('orchestrates geocode -> OSRM -> ML -> persist for a full quote', async () => {
    geocoding.geocode
      .mockResolvedValueOnce(origin)
      .mockResolvedValueOnce(destination);
    osrm.route.mockResolvedValueOnce({ distanceKm: 4.2, durationMinutes: 18 });
    ml.predict.mockResolvedValueOnce({
      estimated_tariff: 12500,
      estimated_eta_minutes: 18,
      confidence: 0.82,
    });
    dataSource.query.mockResolvedValueOnce([returnedRow()]);

    const dto = {
      origin: 'A',
      destination: 'B',
      vehicleType: VehicleType.Motorcycle,
    };
    const { response, degraded } = await service.create(dto);

    // Parallel geocoding of both addresses.
    expect(geocoding.geocode).toHaveBeenNthCalledWith(1, 'A');
    expect(geocoding.geocode).toHaveBeenNthCalledWith(2, 'B');
    expect(osrm.route).toHaveBeenCalledWith(origin, destination);
    // ML receives distance_km + vehicle_type + time fields.
    const mlRequest = ml.predict.mock.calls[0][0];
    expect(mlRequest).toMatchObject({
      distance_km: 4.2,
      vehicle_type: VehicleType.Motorcycle,
    });
    expect(mlRequest).toHaveProperty('hour_of_day');
    expect(mlRequest).toHaveProperty('day_of_week');
    expect(mlRequest).toHaveProperty('month');

    // Persist with real coordinates, distance, duration, price, eta.
    const [sql, params] = dataSource.query.mock.calls[0];
    expect(sql).toContain('ST_GeogFromText');
    expect(sql).toContain('INSERT INTO quotes');
    expect(params).toEqual([
      'A',
      'B',
      'SRID=4326;POINT(-74.07 4.59)',
      'SRID=4326;POINT(-74.08 4.61)',
      VehicleType.Motorcycle,
      4.2,
      18,
      12500,
      18,
    ]);

    expect(degraded).toBe(false);
    expect(response).toEqual({
      id: 'quote-123',
      origin: 'A',
      destination: 'B',
      vehicleType: VehicleType.Motorcycle,
      distanceKm: 4.2,
      estimatedTariff: 12500,
      estimatedEtaMinutes: 18,
      timestamp: returnedRow().created_at,
    });
  });

  it('degrades to 200 (tariff/eta null) when ML fails but keeps distance', async () => {
    geocoding.geocode.mockResolvedValue(origin); // both calls
    osrm.route.mockResolvedValueOnce({ distanceKm: 7.5, durationMinutes: 25 });
    ml.predict.mockResolvedValueOnce(null);
    dataSource.query.mockResolvedValueOnce([
      returnedRow({
        distance_km: '7.5',
        duration_minutes: 25,
        predicted_price: null,
        eta_minutes: null,
      }),
    ]);

    const { response, degraded } = await service.create({
      origin: 'A',
      destination: 'B',
      vehicleType: VehicleType.LightTruck,
    });

    expect(degraded).toBe(true);
    expect(response.estimatedTariff).toBeNull();
    expect(response.estimatedEtaMinutes).toBeNull();
    expect(response.distanceKm).toBe(7.5);
    // Null tariff/eta persisted as null.
    const params = dataSource.query.mock.calls[0][1];
    expect(params[7]).toBeNull();
    expect(params[8]).toBeNull();
  });

  it('throws BadRequestException on geocoding failure', async () => {
    geocoding.geocode.mockRejectedValueOnce(new GeocodingError('A', 'no match'));

    await expect(
      service.create({
        origin: 'A',
        destination: 'B',
        vehicleType: VehicleType.Motorcycle,
      }),
    ).rejects.toThrow(BadRequestException);

    expect(osrm.route).not.toHaveBeenCalled();
    expect(ml.predict).not.toHaveBeenCalled();
    expect(dataSource.query).not.toHaveBeenCalled();
  });

  it('throws GatewayTimeoutException on OSRM timeout', async () => {
    geocoding.geocode.mockResolvedValue(origin);
    osrm.route.mockRejectedValueOnce(new OsrmTimeoutError('k'));

    await expect(
      service.create({
        origin: 'A',
        destination: 'B',
        vehicleType: VehicleType.Motorcycle,
      }),
    ).rejects.toThrow(GatewayTimeoutException);
  });

  it('throws ServiceUnavailableException on OSRM rate-limit exhaustion', async () => {
    geocoding.geocode.mockResolvedValue(origin);
    osrm.route.mockRejectedValueOnce(new OsrmRateLimitedError('k'));

    await expect(
      service.create({
        origin: 'A',
        destination: 'B',
        vehicleType: VehicleType.Motorcycle,
      }),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it('throws ServiceUnavailableException on other OSRM failures', async () => {
    geocoding.geocode.mockResolvedValue(origin);
    osrm.route.mockRejectedValueOnce(new OsrmError('no route'));

    await expect(
      service.create({
        origin: 'A',
        destination: 'B',
        vehicleType: VehicleType.Motorcycle,
      }),
    ).rejects.toThrow(ServiceUnavailableException);
  });
});
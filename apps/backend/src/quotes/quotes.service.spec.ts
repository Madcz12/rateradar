import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { QuotesService } from './quotes.service';
import { VehicleType } from './vehicle-type.enum';

describe('QuotesService (skeleton)', () => {
  let service: QuotesService;
  let dataSource: { query: jest.Mock };

  const returnedRow = {
    id: 'quote-123',
    origin_address: 'A',
    destination_address: 'B',
    vehicle_type: VehicleType.Motorcycle,
    distance_km: '0',
    duration_minutes: 0,
    predicted_price: null,
    eta_minutes: null,
    created_at: new Date('2026-07-29T00:00:00Z'),
  };

  beforeEach(async () => {
    dataSource = { query: jest.fn().mockResolvedValue([returnedRow]) };

    const moduleRef = await Test.createTestingModule({
      providers: [QuotesService, { provide: DataSource, useValue: dataSource }],
    }).compile();

    service = moduleRef.get<QuotesService>(QuotesService);
  });

  it('persists the quote via raw SQL and maps the row to QuoteResponseDto', async () => {
    const dto = {
      origin: 'A',
      destination: 'B',
      vehicleType: VehicleType.Motorcycle,
    };

    const result = await service.create(dto);

    expect(dataSource.query).toHaveBeenCalledTimes(1);
    const [sql, params] = dataSource.query.mock.calls[0];
    expect(sql).toContain('ST_GeogFromText');
    expect(sql).toContain('INSERT INTO quotes');
    // Parameter order: origin, destination, originPoint, destinationPoint,
    //                   vehicleType, distanceKm, durationMinutes,
    //                   predictedPrice, etaMinutes
    expect(params).toEqual([dto.origin, dto.destination, 'POINT(0 0)', 'POINT(0 0)', dto.vehicleType, 0, 0, null, null]);

    expect(result).toEqual({
      id: 'quote-123',
      origin: 'A',
      destination: 'B',
      vehicleType: VehicleType.Motorcycle,
      distanceKm: 0,
      estimatedTariff: null,
      estimatedEtaMinutes: null,
      timestamp: returnedRow.created_at,
    });
  });

  it('returns a numeric tariff when the row provides one', async () => {
    dataSource.query.mockResolvedValueOnce([{ ...returnedRow, predicted_price: '12500.00', eta_minutes: 18 }]);

    const result = await service.create({
      origin: 'A',
      destination: 'B',
      vehicleType: VehicleType.LightTruck,
    });

    expect(result.estimatedTariff).toBe(12500);
    expect(result.estimatedEtaMinutes).toBe(18);
  });
});
import { Test } from '@nestjs/testing';
import { QuotesController } from './quotes.controller';
import { QuotesService } from './quotes.service';
import { VehicleType } from './vehicle-type.enum';

describe('QuotesController', () => {
  let controller: QuotesController;
  let quotesService: { create: jest.Mock };

  beforeEach(async () => {
    quotesService = { create: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      controllers: [QuotesController],
      providers: [{ provide: QuotesService, useValue: quotesService }],
    }).compile();

    controller = moduleRef.get<QuotesController>(QuotesController);
  });

  it('delegates to QuotesService.create and returns its response (HttpCode 201)', async () => {
    const dto = {
      origin: 'Calle 13 #5-12, Bogotá',
      destination: 'Carrera 7 #45-10, Bogotá',
      vehicleType: VehicleType.Motorcycle,
    };
    const serviceResponse = {
      id: 'quote-1',
      origin: dto.origin,
      destination: dto.destination,
      vehicleType: VehicleType.Motorcycle,
      distanceKm: 4.2,
      estimatedTariff: 12500,
      estimatedEtaMinutes: 18,
      timestamp: new Date('2026-07-29T00:00:00Z'),
    };
    quotesService.create.mockResolvedValueOnce(serviceResponse);

    const result = await controller.create(dto);

    expect(quotesService.create).toHaveBeenCalledTimes(1);
    expect(quotesService.create).toHaveBeenCalledWith(dto);
    expect(result).toEqual(serviceResponse);
  });
});
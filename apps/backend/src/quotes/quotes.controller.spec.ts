import { Test } from '@nestjs/testing';
import { HttpStatus } from '@nestjs/common';
import { QuotesController } from './quotes.controller';
import { QuotesService } from './quotes.service';
import { VehicleType } from './vehicle-type.enum';
import { QuoteResponseDto } from './dto/quote-response.dto';

describe('QuotesController', () => {
  let controller: QuotesController;
  let quotesService: { create: jest.Mock };

  function fullResponse(): QuoteResponseDto {
    return {
      id: 'quote-1',
      origin: 'A',
      destination: 'B',
      vehicleType: VehicleType.Motorcycle,
      distanceKm: 4.2,
      estimatedTariff: 12500,
      estimatedEtaMinutes: 18,
      timestamp: new Date('2026-07-29T00:00:00Z'),
    };
  }

  function mockRes() {
    return { status: jest.fn().mockReturnThis() };
  }

  beforeEach(async () => {
    quotesService = { create: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      controllers: [QuotesController],
      providers: [{ provide: QuotesService, useValue: quotesService }],
    }).compile();
    controller = moduleRef.get(QuotesController);
  });

  it('delegates to QuotesService and returns the DTO with 201 for a full quote', async () => {
    const dto = {
      origin: 'Calle 13 #5-12, Bogotá',
      destination: 'Carrera 7 #45-10, Bogotá',
      vehicleType: VehicleType.Motorcycle,
    };
    quotesService.create.mockResolvedValueOnce({
      response: fullResponse(),
      degraded: false,
    });
    const res = mockRes();

    const result = await controller.create(dto, res as any);

    expect(quotesService.create).toHaveBeenCalledTimes(1);
    expect(quotesService.create).toHaveBeenCalledWith(dto);
    expect(result).toEqual(fullResponse());
    expect(res.status).not.toHaveBeenCalledWith(HttpStatus.OK);
  });

  it('sets status 200 for a degraded quote (ML down)', async () => {
    const degraded: QuoteResponseDto = {
      ...fullResponse(),
      estimatedTariff: null,
      estimatedEtaMinutes: null,
    };
    quotesService.create.mockResolvedValueOnce({ response: degraded, degraded: true });
    const res = mockRes();

    const result = await controller.create(
      {
        origin: 'A',
        destination: 'B',
        vehicleType: VehicleType.HeavyTruck,
      },
      res as any,
    );

    expect(result).toEqual(degraded);
    expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
  });
});
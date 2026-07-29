import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateQuoteDto } from './create-quote.dto';
import { VehicleType } from '../vehicle-type.enum';

async function validateDto(payload: Record<string, unknown>) {
  const dto = plainToInstance(CreateQuoteDto, payload);
  const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
  return errors;
}

describe('CreateQuoteDto', () => {
  it('accepts a valid quote request', async () => {
    const errors = await validateDto({
      origin: 'Calle 13 #5-12, Bogotá',
      destination: 'Carrera 7 #45-10, Bogotá',
      vehicleType: VehicleType.Motorcycle,
    });
    expect(errors).toHaveLength(0);
  });

  it('accepts the same origin and destination', async () => {
    const errors = await validateDto({
      origin: 'Av 1',
      destination: 'Av 1',
      vehicleType: VehicleType.LightTruck,
    });
    expect(errors).toHaveLength(0);
  });

  it('rejects an empty origin field', async () => {
    const errors = await validateDto({
      origin: '',
      destination: 'Carrera 7',
      vehicleType: VehicleType.Motorcycle,
    });
    const originError = errors.find((e) => e.property === 'origin');
    expect(originError).toBeDefined();
    expect(originError?.constraints).toHaveProperty('isNotEmpty');
  });

  it('rejects an unsupported vehicle type', async () => {
    const errors = await validateDto({
      origin: 'A',
      destination: 'B',
      vehicleType: 'planesims' as unknown as VehicleType,
    });
    const vtError = errors.find((e) => e.property === 'vehicleType');
    expect(vtError).toBeDefined();
    expect(vtError?.constraints).toHaveProperty('isEnum');
  });

  it('rejects properties that are not declared on the DTO (forbidNonWhitelisted)', async () => {
    const errors = await validateDto({
      origin: 'A',
      destination: 'B',
      vehicleType: VehicleType.Motorcycle,
      malicious: 'remove-me',
    });
    const unknownError = errors.find((e) => e.property === 'malicious');
    expect(unknownError).toBeDefined();
  });
});
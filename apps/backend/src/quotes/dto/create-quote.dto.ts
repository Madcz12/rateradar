import { IsEnum, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { VehicleType } from '../vehicle-type.enum';

/**
 * Request payload for `POST /quotes`.
 *
 * Spec RF-01 / Quote Request:
 * - origin, destination: free-text addresses (non-empty)
 * - vehicleType: one of motorcycle | light_truck | heavy_truck
 *
 * Note: same origin and destination is a valid request and returns zero values
 * gracefully — it is NOT a validation error.
 */
export class CreateQuoteDto {
  @IsString()
  @IsNotEmpty({ message: 'origin must not be empty' })
  @MaxLength(500, { message: 'origin must be at most 500 characters' })
  origin!: string;

  @IsString()
  @IsNotEmpty({ message: 'destination must not be empty' })
  @MaxLength(500, { message: 'destination must be at most 500 characters' })
  destination!: string;

  @IsEnum(VehicleType, {
    message: 'vehicleType must be one of: motorcycle, light_truck, heavy_truck',
  })
  vehicleType!: VehicleType;
}
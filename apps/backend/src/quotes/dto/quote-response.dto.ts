import { VehicleType } from '../vehicle-type.enum';

/**
 * Response shape for a created quote.
 *
 * Mirrors the `POST /quotes` contract from the design:
 * `{ id, origin, destination, vehicleType, distanceKm,
 *    estimatedTariff, estimatedEtaMinutes, timestamp }`.
 *
 * `estimatedTariff` and `estimatedEtaMinutes` are nullable to satisfy the
 * degraded-response scenario (ML service down → price/ETA null, HTTP 200).
 */
export class QuoteResponseDto {
  id!: string;

  /** Origin address text (echoed from request until geocoding is wired in PR2). */
  origin!: string;

  /** Destination address text. */
  destination!: string;

  vehicleType!: VehicleType;

  distanceKm!: number;

  estimatedTariff!: number | null;

  estimatedEtaMinutes!: number | null;

  timestamp!: Date;
}
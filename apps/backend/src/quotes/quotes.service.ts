import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CreateQuoteDto } from './dto/create-quote.dto';
import { QuoteResponseDto } from './dto/quote-response.dto';
import { VehicleType } from './vehicle-type.enum';

/**
 * QuotesService — skeleton implementation (PR1).
 *
 * Responsibilities filled in PR1:
 *  - Persist a {@link Quote} row with PostGIS geography columns.
 *
 * Responsibilities deferred to PR2 (Backend External Integrations):
 *  - Address geocoding (Nominatim) → real coordinates.
 *  - OSRM route calculation → real distance/duration.
 *  - ML prediction → real predictedPrice / etaMinutes.
 *  - Parallel OSRM + ML orchestration and degraded-response handling.
 *
 * Until PR2, the skeleton records zero-valued distance/duration and
 * null price/ETA, using placeholder coordinates at (0, 0). This still
 * satisfies the spec scenario "Same origin and destination returns zero
 * values gracefully" and keeps the persistence path exercisable end-to-end.
 */
@Injectable()
export class QuotesService {
  private readonly logger = new Logger(QuotesService.name);

  constructor(private readonly dataSource: DataSource) {}

  /**
   * Persist a quote and return the response DTO.
   *
   * Inserts the row using raw SQL with `ST_GeogFromText(...)` so PostGIS
   * geography columns receive valid input without relying on TypeORM's
   * spatial column DSL (design decision: PostGIS via TypeORM raw SQL).
   */
  async create(dto: CreateQuoteDto): Promise<QuoteResponseDto> {
    // Placeholder coordinates until geocoding lands in PR2.
    const placeholderOrigin = `POINT(0 0)`;
    const placeholderDestination = `POINT(0 0)`;

    // Skeleton defaults: no routing yet, so distance/duration are zero and
    // price/ETA are null (degraded) until OSRM + ML are wired in PR2.
    const distanceKm = 0;
    const durationMinutes = 0;
    const predictedPrice: number | null = null;
    const etaMinutes: number | null = null;

    const result = await this.dataSource.query(
      `
      INSERT INTO quotes (
        origin_address, destination_address,
        origin, destination,
        vehicle_type, distance_km, duration_minutes,
        predicted_price, eta_minutes
      )
      VALUES (
        $1, $2,
        ST_GeogFromText($3, 4326), ST_GeogFromText($4, 4326),
        $5, $6, $7,
        $8, $9
      )
      RETURNING id, origin_address, destination_address, vehicle_type,
                distance_km, duration_minutes, predicted_price, eta_minutes,
                created_at
      `,
      [
        dto.origin,
        dto.destination,
        placeholderOrigin,
        placeholderDestination,
        dto.vehicleType,
        distanceKm,
        durationMinutes,
        predictedPrice,
        etaMinutes,
      ],
    );

    const row = result[0] as {
      id: string;
      origin_address: string;
      destination_address: string;
      vehicle_type: string;
      distance_km: string;
      duration_minutes: number;
      predicted_price: string | null;
      eta_minutes: number | null;
      created_at: Date;
    };

    this.logger.log(
      `Persisted quote ${row.id} for vehicle=${dto.vehicleType} (skeleton — coordinates/pipeline pending PR2)`,
    );

    return {
      id: row.id,
      origin: row.origin_address,
      destination: row.destination_address,
      vehicleType: row.vehicle_type as VehicleType,
      distanceKm: Number(row.distance_km),
      estimatedTariff: row.predicted_price == null ? null : Number(row.predicted_price),
      estimatedEtaMinutes: row.eta_minutes,
      timestamp: row.created_at,
    };
  }
}
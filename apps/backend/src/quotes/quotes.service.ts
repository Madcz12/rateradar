import {
  BadRequestException,
  GatewayTimeoutException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CreateQuoteDto } from './dto/create-quote.dto';
import { QuoteResponseDto } from './dto/quote-response.dto';
import { VehicleType } from './vehicle-type.enum';
import { GeocodingService, GeocodingError } from '../geocoding/geocoding.service';
import { GeoPoint } from './entities/geo-point.transformer';
import {
  OsrmError,
  OsrmRateLimitedError,
  OsrmRouteResult,
  OsrmService,
  OsrmTimeoutError,
} from '../osrm/osrm.service';
import { MlPrediction, MlPredictRequest, MlService } from '../ml/ml.service';

/**
 * Result of a quote creation, annotated with whether the ML prediction was
 * degraded. The `degraded` flag is consumed by the controller to choose the
 * HTTP status code (201 full / 200 degraded) without polluting the response
 * payload that the client receives.
 */
export interface QuoteResult {
  response: QuoteResponseDto;
  degraded: boolean;
}

/**
 * QuotesService — orchestrates the full quote pipeline.
 *
 * Flow (per the RF-01 design and PR2 task 3.4/3.5):
 *   1. Geocode origin + destination in parallel.
 *   2. Compute the driving route (distance/duration) via OSRM.
 *   3. Request a tariff/ETA prediction from the ML service, passing
 *      distance_km, vehicle_type and the current hour/day/month.
 *   4. Persist the quote with real values (PostGIS `ST_GeogFromText`).
 *   5. Return a {@link QuoteResponseDto}.
 *
 * Error handling (task 3.5):
 *   - Geocoding failure          -> HTTP 400 Bad Request.
 *   - OSRM timeout               -> HTTP 504 Gateway Timeout.
 *   - OSRM rate-limited / other  -> HTTP 503 Service Unavailable.
 *   - ML failure                 -> degraded HTTP 200 (tariff/eta null);
 *                                   distance and duration are still returned
 *                                   and persisted, so the quote is useful.
 *
 * Note on parallelism: the design proposed `Promise.all(OSRM + ML)`, but the
 * ML request requires `distance_km` which is only known after OSRM resolves,
 * so OSRM -> ML is necessarily sequential (confirmed in the PR2 scope).
 */
@Injectable()
export class QuotesService {
  private readonly logger = new Logger(QuotesService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly geocoding: GeocodingService,
    private readonly osrm: OsrmService,
    private readonly ml: MlService,
  ) {}

  async create(dto: CreateQuoteDto): Promise<QuoteResult> {
    // 1. Geocode origin + destination in parallel.
    let originPoint: GeoPoint;
    let destinationPoint: GeoPoint;
    try {
      [originPoint, destinationPoint] = await Promise.all([
        this.geocoding.geocode(dto.origin),
        this.geocoding.geocode(dto.destination),
      ]);
    } catch (err) {
      throw this.mapGeocodingError(err);
    }

    // 2. Driving route from OSRM.
    let route: OsrmRouteResult;
    try {
      route = await this.osrm.route(originPoint, destinationPoint);
    } catch (err) {
      throw this.mapOsrmError(err);
    }

    // 3. ML prediction (degrades to null on failure — never throws up).
    const prediction = await this.requestPrediction(route.distanceKm, dto.vehicleType);
    const degraded = prediction === null;

    // 4. Persist with real values.
    const persisted = await this.persist(
      dto,
      originPoint,
      destinationPoint,
      route,
      prediction,
    );

    if (degraded) {
      this.logger.warn(
        `Persisted degraded quote ${persisted.id} for vehicle=${dto.vehicleType} ` +
          `(ML unavailable — tariff/eta null)`,
      );
    } else {
      this.logger.log(
        `Persisted quote ${persisted.id} for vehicle=${dto.vehicleType} ` +
          `(distance=${route.distanceKm}km)`,
      );
    }

    // 5. Build the response.
    return {
      response: persisted,
      degraded,
    };
  }

  private async requestPrediction(
    distanceKm: number,
    vehicleType: VehicleType,
  ): Promise<MlPrediction | null> {
    const now = new Date();
    const request: MlPredictRequest = {
      distance_km: distanceKm,
      vehicle_type: vehicleType,
      hour_of_day: now.getHours(),
      day_of_week: now.getDay(),
      month: now.getMonth() + 1,
    };
    return this.ml.predict(request);
  }

  private async persist(
    dto: CreateQuoteDto,
    origin: GeoPoint,
    destination: GeoPoint,
    route: OsrmRouteResult,
    prediction: MlPrediction | null,
  ): Promise<QuoteResponseDto> {
    const predictedPrice = prediction?.estimated_tariff ?? null;
    const etaMinutes = prediction?.estimated_eta_minutes ?? null;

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
        ST_GeogFromText($3), ST_GeogFromText($4),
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
        `SRID=4326;POINT(${origin.lng} ${origin.lat})`,
        `SRID=4326;POINT(${destination.lng} ${destination.lat})`,
        dto.vehicleType,
        route.distanceKm,
        route.durationMinutes,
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

  private mapGeocodingError(err: unknown): BadRequestException {
    const message =
      err instanceof GeocodingError
        ? err.message
        : 'Unable to resolve one or more addresses';
    return new BadRequestException(message);
  }

  private mapOsrmError(err: unknown): ServiceUnavailableException | GatewayTimeoutException {
    if (err instanceof OsrmTimeoutError) {
      return new GatewayTimeoutException(
        'Routing service timed out; please try again shortly',
      );
    }
    if (err instanceof OsrmRateLimitedError) {
      return new ServiceUnavailableException(
        'Routing service is currently busy; please try again shortly',
      );
    }
    const reason = err instanceof OsrmError ? err.message : 'routing service unavailable';
    return new ServiceUnavailableException(reason);
  }
}
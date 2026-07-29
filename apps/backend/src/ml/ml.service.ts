import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { AxiosError } from 'axios';

/** Request body for the ML service `POST /predict` endpoint. */
export interface MlPredictRequest {
  distance_km: number;
  vehicle_type: string;
  hour_of_day: number;
  day_of_week: number;
  month: number;
}

/** Prediction returned by the ML service. */
export interface MlPrediction {
  estimated_tariff: number;
  estimated_eta_minutes: number;
  confidence: number;
}

type CircuitState = 'closed' | 'open' | 'half-open';

/**
 * MLService — calls the FastAPI ML service `POST /predict` endpoint to obtain
 * a tariff/ETA prediction.
 *
 * Design decisions:
 *  - Retry up to 2 times with a 500ms delay between attempts, then degrade
 *    gracefully (return `null`) so the orchestrator can still serve a
 *    partial quote (HTTP 200, tariff=null, eta=null). ML failure never
 *    aborts a quote.
 *  - A lightweight circuit breaker avoids hammering a failing ML service:
 *    after `failureThreshold` consecutive failures the circuit opens and
 *    calls short-circuit to `null` until `cooldownMs` elapses, after which
 *    one trial call is allowed (half-open). This implements the
 *    circuit-breaker pattern without a resilience library.
 *  - Per-request timeout of 3s (scope: distinct timeout per integration).
 *  - ML service URL configurable via `ML_SERVICE_URL`
 *    (default http://localhost:3002).
 */
@Injectable()
export class MlService {
  private readonly logger = new Logger(MlService.name);
  private readonly baseUrl: string;
  private readonly maxAttempts: number;
  private readonly retryDelayMs: number;
  private readonly failureThreshold = 5;
  private readonly cooldownMs = 30_000;

  private circuitState: CircuitState = 'closed';
  private consecutiveFailures = 0;
  private openedAt: number | null = null;

  constructor(private readonly http: HttpService) {
    this.baseUrl = process.env.ML_SERVICE_URL ?? 'http://localhost:3002';
    this.maxAttempts = 3; // 1 initial + 2 retries
    this.retryDelayMs = 500;
  }

  /**
   * Request a prediction. Returns `null` (degraded) on any failure, including
   * when the circuit breaker is open — the caller MUST NOT throw on a `null`.
   */
  async predict(request: MlPredictRequest): Promise<MlPrediction | null> {
    if (!this.allowCall()) {
      this.logger.debug('ML circuit open — returning degraded (null) prediction');
      return null;
    }

    let lastError: unknown;
    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      try {
        const { data } = await firstValueFrom(
          this.http.post<MlPrediction>(`${this.baseUrl}/predict`, request, {
            timeout: 3000,
          }),
        );
        this.onSuccess();
        return {
          estimated_tariff: Number(data.estimated_tariff),
          estimated_eta_minutes: Number(data.estimated_eta_minutes),
          confidence: Number(data.confidence),
        };
      } catch (err) {
        lastError = err;
        const reason =
          err instanceof AxiosError
            ? `status ${err.response?.status ?? 'n/a'}`
            : (err as Error).message;
        this.logger.warn(`ML /predict attempt ${attempt} failed: ${reason}`);
        if (attempt < this.maxAttempts) {
          await this.sleep(this.retryDelayMs);
        }
      }
    }

    this.onFailure();
    this.logger.warn(
      `ML prediction degraded to null after ${this.maxAttempts} attempts: ${
        lastError instanceof Error ? lastError.message : 'unknown'
      }`,
    );
    return null;
  }

  private allowCall(): boolean {
    if (this.circuitState === 'closed') return true;
    if (this.circuitState === 'open') {
      if (this.openedAt != null && Date.now() - this.openedAt >= this.cooldownMs) {
        this.circuitState = 'half-open';
        this.logger.log('ML circuit half-open — allowing one trial call');
        return true;
      }
      return false;
    }
    // half-open: already allowing the in-flight trial
    return true;
  }

  private onSuccess(): void {
    this.consecutiveFailures = 0;
    if (this.circuitState !== 'closed') {
      this.logger.log('ML circuit closed again after successful call');
    }
    this.circuitState = 'closed';
    this.openedAt = null;
  }

  private onFailure(): void {
    this.consecutiveFailures += 1;
    if (this.consecutiveFailures >= this.failureThreshold && this.circuitState !== 'open') {
      this.circuitState = 'open';
      this.openedAt = Date.now();
      this.logger.warn(
        `ML circuit opened after ${this.consecutiveFailures} consecutive failures`,
      );
    } else if (this.circuitState === 'half-open') {
      // Trial call failed — reopen the circuit.
      this.circuitState = 'open';
      this.openedAt = Date.now();
      this.logger.warn('ML trial call failed — circuit reopened');
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
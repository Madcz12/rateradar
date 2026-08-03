import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { GeocodingService } from './geocoding.service';

/**
 * GeocodingModule — provides {@link GeocodingService} and the HTTP client it
 * depends on. The bare `HttpModule` class is imported so `HttpService` is
 * available with a default axios instance; per-request timeouts and headers
 * are configured in each call (scope: distinct timeouts per integration).
 */
@Module({
  imports: [HttpModule],
  providers: [GeocodingService],
  exports: [GeocodingService],
})
export class GeocodingModule {}
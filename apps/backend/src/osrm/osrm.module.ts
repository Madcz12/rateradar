import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { OsrmService } from './osrm.service';

/**
 * OSRMModule — provides {@link OsrmService} backed by an injected HTTP client.
 * The bare `HttpModule` class supplies `HttpService` with a default axios
 * instance; OSRM-specific timeout and backoff are handled per request.
 */
@Module({
  imports: [HttpModule],
  providers: [OsrmService],
  exports: [OsrmService],
})
export class OsrmModule {}
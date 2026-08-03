import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { MlService } from './ml.service';

/**
 * MLModule — provides {@link MlService} backed by the injected HTTP client.
 * The bare `HttpModule` class supplies `HttpService` with a default axios
 * instance; ML-specific timeout and retry are handled per request.
 */
@Module({
  imports: [HttpModule],
  providers: [MlService],
  exports: [MlService],
})
export class MlModule {}
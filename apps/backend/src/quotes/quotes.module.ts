import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { QuotesController } from './quotes.controller';
import { QuotesService } from './quotes.service';
import { Quote } from './entities/quote.entity';
import { GeocodingModule } from '../geocoding/geocoding.module';
import { OsrmModule } from '../osrm/osrm.module';
import { MlModule } from '../ml/ml.module';

/**
 * QuotesModule — feature module for the quotes domain.
 *
 * Wires the full quote pipeline: the {@link Quote} entity (TypeORM), the
 * {@link QuotesController}, and the three external-integration modules that
 * {@link QuotesService} orchestrates (geocoding, OSRM, ML). Each integration
 * module brings its own `HttpModule` provider, so no global HTTP registration
 * is required in the app module.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Quote]),
    GeocodingModule,
    OsrmModule,
    MlModule,
  ],
  controllers: [QuotesController],
  providers: [QuotesService],
})
export class QuotesModule {}
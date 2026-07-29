import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { QuotesController } from './quotes.controller';
import { QuotesService } from './quotes.service';
import { Quote } from './entities/quote.entity';

/**
 * QuotesModule — feature module for the quotes domain.
 *
 * Registers the {@link Quote} entity with TypeORM so a repository is available
 * for the domain. The skeleton service persists via raw SQL (`DataSource`)
 * using PostGIS `ST_GeogFromText`; repository wiring stays available for PR2.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Quote])],
  controllers: [QuotesController],
  providers: [QuotesService],
})
export class QuotesModule {}
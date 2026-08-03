import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { QuotesModule } from './quotes/quotes.module';
import { getTypeOrmConfig } from './config/database.config';

@Module({
  imports: [TypeOrmModule.forRoot(getTypeOrmConfig()), QuotesModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
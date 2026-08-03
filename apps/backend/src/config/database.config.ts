import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { CreateQuotesTable1700000000000 } from '../migrations/1700000000000-CreateQuotesTable';

/**
 * TypeORM configuration for the backend.
 *
 * Defaults mirror `docker-compose.yml` (postgis/postgis image, user/db `rateradar`)
 * and `.env.example`. Overridable via `DATABASE_URL` or individual env vars.
 *
 * `synchronize: false` — schema is managed by the Docker `init.sql` (dev) and
 * by TypeORM migrations (prod). `migrationsRun` is off by default so the
 * skeleton does not mutate the dev database at boot; production deploys run
 * `typeorm migration:run` explicitly.
 */
export function getTypeOrmConfig(): TypeOrmModuleOptions {
  const databaseUrl = process.env.DATABASE_URL;

  const base: TypeOrmModuleOptions = {
    type: 'postgres',
    synchronize: false,
    migrationsRun: false,
    entities: [__dirname + '/../**/*.entity{.ts,.js}'],
    migrations: [CreateQuotesTable1700000000000],
  };

  if (databaseUrl) {
    return { ...base, url: databaseUrl };
  }

  return {
    ...base,
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: Number(process.env.DATABASE_PORT ?? 5432),
    username: process.env.DATABASE_USER ?? 'rateradar',
    password: process.env.DATABASE_PASSWORD ?? 'rateradar',
    database: process.env.DATABASE_NAME ?? 'rateradar',
  };
}
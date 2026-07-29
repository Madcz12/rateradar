import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * CreateQuotesTable
 *
 * Creates the `quotes` table with PostGIS GEOGRAPHY(POINT, 4326) columns.
 * Raw SQL is used because TypeORM's column DSL has fragile PostGIS support
 * (design decision: PostGIS via TypeORM raw SQL).
 *
 * The table is created provisionally by `.docker/postgres/init.sql` for the
 * local Docker dev environment; this migration is the version-controlled
 * source of truth for production deployment and `typeorm migration:revert`.
 */
export class CreateQuotesTable1700000000000 implements MigrationInterface {
  name = 'CreateQuotesTable1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS postgis`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto`);

    await queryRunner.query(`
      CREATE TABLE "quotes" (
        "id"                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "origin_address"     TEXT NOT NULL,
        "destination_address" TEXT NOT NULL,
        "origin"             GEOGRAPHY(POINT, 4326) NOT NULL,
        "destination"        GEOGRAPHY(POINT, 4326) NOT NULL,
        "vehicle_type"       VARCHAR(20) NOT NULL CHECK (vehicle_type IN ('motorcycle', 'light_truck', 'heavy_truck')),
        "distance_km"        DECIMAL(10, 2) NOT NULL,
        "duration_minutes"  INT NOT NULL,
        "predicted_price"    DECIMAL(12, 2),
        "eta_minutes"        INT,
        "created_at"         TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`CREATE INDEX "idx_quotes_created_at"   ON "quotes"("created_at")`);
    await queryRunner.query(`CREATE INDEX "idx_quotes_origin"       ON "quotes" USING GIST("origin")`);
    await queryRunner.query(`CREATE INDEX "idx_quotes_destination" ON "quotes" USING GIST("destination")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_quotes_destination"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_quotes_origin"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_quotes_created_at"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "quotes"`);
  }
}
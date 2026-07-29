import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { VehicleType } from '../vehicle-type.enum';
import { geoPointTransformer, GeoPoint } from './geo-point.transformer';

/**
 * TypeORM entity for the `quotes` table.
 *
 * PostGIS `GEOGRAPHY(POINT, 4326)` columns (`origin`, `destination`) are
 * declared with a custom transformer rather than a spatial column type,
 * following the design decision "PostGIS via TypeORM raw SQL": inserts use
 * explicit `ST_GeogFromText(...)` calls and reads use `ST_AsText(...)`, both
 * of which talk EWKT — keeping us off TypeORM's fragile spatial column DSL.
 *
 * Numeric columns mirror the `quotes` DDL in the migration / `init.sql`.
 */
@Entity('quotes')
export class Quote {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'origin_address' })
  originAddress!: string;

  @Column({ name: 'destination_address' })
  destinationAddress!: string;

  @Column({
    name: 'origin',
    type: 'geography',
    transformer: geoPointTransformer,
  })
  origin!: GeoPoint;

  @Column({
    name: 'destination',
    type: 'geography',
    transformer: geoPointTransformer,
  })
  destination!: GeoPoint;

  @Column({ name: 'vehicle_type' })
  vehicleType!: VehicleType;

  @Column('numeric', { name: 'distance_km', precision: 10, scale: 2 })
  distanceKm!: number;

  @Column({ name: 'duration_minutes' })
  durationMinutes!: number;

  @Column('numeric', { name: 'predicted_price', precision: 12, scale: 2, nullable: true })
  predictedPrice!: number | null;

  @Column({ name: 'eta_minutes', type: 'int', nullable: true })
  etaMinutes!: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
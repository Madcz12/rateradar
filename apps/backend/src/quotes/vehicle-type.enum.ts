/**
 * Hardcoded vehicle types supported by the quote engine.
 * Spec RF-01: exactly three vehicle types.
 */
export enum VehicleType {
  Motorcycle = 'motorcycle',
  LightTruck = 'light_truck',
  HeavyTruck = 'heavy_truck',
}

export const VEHICLE_TYPES: readonly VehicleType[] = Object.values(VehicleType);
import type { VehicleType } from '../api/quoteApi';

/**
 * The three vehicle types supported by the quote engine, with human-readable
 * labels. Kept local to the selector so the option list and the union stay in
 * one place.
 */
const VEHICLE_OPTIONS: { value: VehicleType; label: string }[] = [
  { value: 'motorcycle', label: 'Motorcycle' },
  { value: 'light_truck', label: 'Light Truck' },
  { value: 'heavy_truck', label: 'Heavy Truck' },
];

interface VehicleSelectorProps {
  /** Currently selected vehicle type. */
  value: VehicleType;
  /** Called with the new value whenever the user changes the selection. */
  onChange: (value: VehicleType) => void;
  /** Optional — when true the control is disabled (used by QuoteForm while loading). */
  disabled?: boolean;
}

/**
 * Accessible `<select>` for choosing a vehicle type.
 *
 * Three options — Motorcycle, Light Truck, Heavy Truck — matching the values
 * accepted by the backend `VehicleType` enum (`motorcycle`, `light_truck`,
 * `heavy_truck`). The control is labelled via `htmlFor`/`id` so screen readers
 * announce "Vehicle Type" on focus.
 */
export default function VehicleSelector({
  value,
  onChange,
  disabled = false,
}: VehicleSelectorProps) {
  return (
    <div>
      <label
        htmlFor="vehicle-type"
        className="block text-sm font-medium text-gray-700"
      >
        Vehicle Type
      </label>
      <select
        id="vehicle-type"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as VehicleType)}
        className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-rateradar-500 focus:outline-none focus:ring-1 focus:ring-rateradar-500 disabled:cursor-not-allowed disabled:bg-gray-100"
      >
        {VEHICLE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
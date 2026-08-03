import { useState, type FormEvent } from 'react';
import type { CreateQuoteRequest, VehicleType } from '../api/quoteApi';
import VehicleSelector from './VehicleSelector';

interface QuoteFormProps {
  /** Called with the validated request payload on submit. */
  onSubmit: (data: CreateQuoteRequest) => void;
  /** While true every input and the submit button are disabled. */
  loading: boolean;
}

type FieldErrors = { origin?: string; destination?: string };

/**
 * Quote request form: origin, destination, vehicle type, and a submit button.
 *
 * Validation is intentionally client-side and minimal — origin and destination
 * must be non-empty after trimming. The trimmed values are passed to
 * `onSubmit`, so the consumer does not need to re-trim. Vehicle selection is
 * controlled via {@link VehicleSelector}.
 */
export default function QuoteForm({ onSubmit, loading }: QuoteFormProps) {
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('motorcycle');
  const [errors, setErrors] = useState<FieldErrors>({});

  const validate = (): boolean => {
    const next: FieldErrors = {};
    if (!origin.trim()) next.origin = 'Origin is required';
    if (!destination.trim()) next.destination = 'Destination is required';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!validate()) return;
    onSubmit({
      origin: origin.trim(),
      destination: destination.trim(),
      vehicleType,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-lg border border-gray-200 bg-white p-6 shadow-sm"
      noValidate
    >
      <div>
        <label
          htmlFor="origin"
          className="block text-sm font-medium text-gray-700"
        >
          Origin
        </label>
        <input
          id="origin"
          type="text"
          value={origin}
          disabled={loading}
          onChange={(event) => setOrigin(event.target.value)}
          className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-rateradar-500 focus:outline-none focus:ring-1 focus:ring-rateradar-500 disabled:cursor-not-allowed disabled:bg-gray-100"
        />
        {errors.origin && (
          <p className="mt-1 text-sm text-red-600">{errors.origin}</p>
        )}
      </div>

      <div>
        <label
          htmlFor="destination"
          className="block text-sm font-medium text-gray-700"
        >
          Destination
        </label>
        <input
          id="destination"
          type="text"
          value={destination}
          disabled={loading}
          onChange={(event) => setDestination(event.target.value)}
          className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-rateradar-500 focus:outline-none focus:ring-1 focus:ring-rateradar-500 disabled:cursor-not-allowed disabled:bg-gray-100"
        />
        {errors.destination && (
          <p className="mt-1 text-sm text-red-600">{errors.destination}</p>
        )}
      </div>

      <VehicleSelector
        value={vehicleType}
        onChange={setVehicleType}
        disabled={loading}
      />

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-md bg-rateradar-500 px-4 py-2 text-white shadow-sm transition-colors hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-rateradar-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? 'Requesting…' : 'Get Quote'}
      </button>
    </form>
  );
}
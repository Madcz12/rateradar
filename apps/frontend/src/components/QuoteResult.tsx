import type { QuoteResponse } from '../api/quoteApi';

/** Maps the backend `vehicleType` enum values to display labels. */
const VEHICLE_LABELS: Record<QuoteResponse['vehicleType'], string> = {
  motorcycle: 'Motorcycle',
  light_truck: 'Light Truck',
  heavy_truck: 'Heavy Truck',
};

/** Formats a number as USD currency with two decimals (e.g. $4,933.48). */
function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/** Formats an ISO-8601 timestamp as a human-readable date + time. */
function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

interface QuoteResultProps {
  /** The quote to render, or null before the first request. */
  quote: QuoteResponse | null;
}

interface RowProps {
  label: string;
  value: string;
}

function Row({ label, value }: RowProps) {
  return (
    <div className="flex items-center justify-between py-2">
      <dt className="text-sm text-gray-500">{label}</dt>
      <dd className="text-sm font-medium text-gray-900">{value}</dd>
    </div>
  );
}

/**
 * Displays the result of a quote request as a card.
 *
 * When `quote` is null a subtle placeholder is shown so the layout does not
 * jump when the first result arrives. `estimatedTariff` and
 * `estimatedEtaMinutes` are nullable (degraded-response scenario) — null values
 * render as "Unavailable" rather than "null".
 */
export default function QuoteResult({ quote }: QuoteResultProps) {
  if (!quote) {
    return (
      <p className="text-center text-sm text-gray-400">
        Submit a quote to see results.
      </p>
    );
  }

  return (
    <section className="space-y-3 rounded-lg border border-gray-200 bg-white p-6 shadow-md">
      <h2 className="truncate text-lg font-semibold text-gray-900">
        {quote.origin} → {quote.destination}
      </h2>
      <dl className="divide-y divide-gray-100">
        <Row label="Vehicle" value={VEHICLE_LABELS[quote.vehicleType]} />
        <Row label="Distance" value={`${quote.distanceKm.toFixed(1)} km`} />
        <Row
          label="Estimated Tariff"
          value={
            quote.estimatedTariff !== null
              ? formatCurrency(quote.estimatedTariff)
              : 'Unavailable'
          }
        />
        <Row
          label="Estimated ETA"
          value={
            quote.estimatedEtaMinutes !== null
              ? `${quote.estimatedEtaMinutes} min`
              : 'Unavailable'
          }
        />
        <Row label="Timestamp" value={formatDateTime(quote.timestamp)} />
      </dl>
    </section>
  );
}
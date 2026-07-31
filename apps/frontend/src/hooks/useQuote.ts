import { useState } from 'react';
import {
  createQuote,
  toApiError,
  type CreateQuoteRequest,
  type QuoteResponse,
} from '../api/quoteApi';

/**
 * State holder for a single quote request lifecycle.
 *
 * `quote` is null until the first successful response. `error` is null while a
 * request is in flight or after a success; it is set to a human-readable string
 * when the network call fails (NestJS validation error, OSRM rate-limit,
 * timeout, network failure). The error message is normalized via
 * {@link toApiError} so callers always receive a plain string regardless of the
 * underlying error shape.
 */
export default function useQuote() {
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Submit a quote request.
   *
   * Transitions: idle → loading → {quote|error}. Sets `loading` to true and
   * clears `error` synchronously so the form can disable immediately; the
   * final state is applied from the try/catch outcome.
   */
  const requestQuote = async (data: CreateQuoteRequest): Promise<void> => {
    setLoading(true);
    setError(null);
    try {
      const result = await createQuote(data);
      setQuote(result);
    } catch (err) {
      const apiError = toApiError(err);
      const message = Array.isArray(apiError.message)
        ? apiError.message.join(', ')
        : apiError.message;
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return { quote, loading, error, requestQuote } as const;
}
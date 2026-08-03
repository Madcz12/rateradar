import QuoteForm from './components/QuoteForm';
import QuoteResult from './components/QuoteResult';
import useQuote from './hooks/useQuote';

export default function App() {
  const { quote, loading, error, requestQuote } = useQuote();

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-10">
      <main className="w-full max-w-2xl space-y-6">
        <header>
          <h1 className="text-3xl font-bold text-rateradar-500">
            RateRadar — Route Quoter
          </h1>
          <p className="mt-1 text-gray-500">
            Get predictive shipping estimates
          </p>
        </header>

        {error && (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <QuoteForm onSubmit={requestQuote} loading={loading} />
        <QuoteResult quote={quote} />
      </main>
    </div>
  );
}
import useSWR from 'swr';

const fetcher = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) {
    throw new Error(`HTTP ${r.status}`);
  }
  return r.json();
};

export function useQuote(symbol: string | null) {
  const { data, error, isLoading } = useSWR(
    symbol ? `/api/quote?symbol=${encodeURIComponent(symbol)}` : null,
    fetcher,
    {
      refreshInterval: 30000,       // 30s instead of 5s — 6× fewer requests
      revalidateOnFocus: false,     // Don't refetch on tab focus
      dedupingInterval: 15000,      // Dedup within 15s window
      errorRetryCount: 2,           // Limit retries on failure
      errorRetryInterval: 10000,    // Wait 10s before retry
    }
  );

  return {
    quote: data,
    isLoading,
    isError: !!error,
  };
}

import useSWR from 'swr';
import type { Analysis, Timeframe } from '@/lib/types';

const fetcher = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) {
    throw new Error(`HTTP ${r.status}`);
  }
  return r.json();
};

export function useAnalysis(symbol: string | null, timeframe: Timeframe) {
  const { data, error, isLoading, mutate } = useSWR<Analysis>(
    symbol ? `/api/analysis?symbol=${encodeURIComponent(symbol)}&timeframe=${timeframe}` : null,
    fetcher,
    {
      refreshInterval: 120000,      // 2min instead of 1min — indicators don't change fast
      revalidateOnFocus: false,
      dedupingInterval: 60000,      // 1min dedup window
      errorRetryCount: 2,
      errorRetryInterval: 15000,
    }
  );

  return {
    analysis: data,
    isLoading,
    isError: !!error,
    refresh: mutate,
  };
}

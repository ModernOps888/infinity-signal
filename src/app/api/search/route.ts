import { NextRequest, NextResponse } from 'next/server';
import { searchAssets } from '@/lib/alpaca';
import { WATCHLIST } from '@/lib/types';
import type { Instrument } from '@/lib/types';

export async function GET(request: NextRequest) {
  const rawQ = request.nextUrl.searchParams.get('q');
  const trimmed = rawQ?.trim() || '';
  if (!trimmed || trimmed.length > 64) {
    return NextResponse.json({ error: 'Invalid or missing query' }, { status: 400 });
  }

  const query = trimmed.toLowerCase();

  // Search WATCHLIST first (flatten the Record<string, Instrument[]>)
  const allWatchlistItems = Object.values(WATCHLIST).flat();
  const watchlistResults = allWatchlistItems.filter(
    (item) => item.symbol.toLowerCase().includes(query) || item.name.toLowerCase().includes(query)
  );

  // Then try Alpaca
  const alpacaResults = await searchAssets(trimmed);

  // Deduplicate by symbol
  const seen = new Set<string>();
  const combined: Instrument[] = [];

  for (const item of [...watchlistResults, ...(alpacaResults || [])]) {
    if (!seen.has(item.symbol)) {
      seen.add(item.symbol);
      combined.push(item);
    }
  }

  return NextResponse.json(combined.slice(0, 20), {
    headers: { 'Cache-Control': 'no-store' }
  });
}

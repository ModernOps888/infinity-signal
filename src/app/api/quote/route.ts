import { NextRequest, NextResponse } from 'next/server';
import { getBars } from '@/lib/alpaca';
import { getYahooQuote } from '@/lib/yahoo';

export async function GET(request: NextRequest) {
  const symbol = request.nextUrl.searchParams.get('symbol');
  if (!symbol) return NextResponse.json({ error: 'Missing symbol' }, { status: 400 });

  const upper = symbol.toUpperCase();

  // ── Strategy: use yesterday's close from daily bars to compute change ──
  // Fetch 2 days of daily bars so we get prev close + current price
  try {
    const bars = await getBars(upper, '1Day', 3);
    if (bars && bars.length >= 2) {
      const latest = bars[bars.length - 1];
      const prev = bars[bars.length - 2];
      const price = latest.close;
      const prevClose = prev.close;
      const change = price - prevClose;
      const changePercent = prevClose !== 0 ? (change / prevClose) * 100 : 0;

      return NextResponse.json({
        symbol: upper,
        price,
        prevClose,
        change,
        changePercent,
        volume: latest.volume,
        timestamp: latest.timestamp,
        source: 'alpaca',
      }, { headers: { 'Cache-Control': 'no-store' } });
    }
  } catch (e) {
    console.error('[Quote] Alpaca bars failed:', e);
  }

  // ── Fallback: Yahoo Finance ──
  try {
    const yahoo = await getYahooQuote(upper);
    if (yahoo) {
      return NextResponse.json(yahoo, { headers: { 'Cache-Control': 'no-store' } });
    }
  } catch (e) {
    console.error('[Quote] Yahoo failed:', e);
  }

  return NextResponse.json({ error: `No quote data for ${upper}` }, { status: 404 });
}

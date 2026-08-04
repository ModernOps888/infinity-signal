import { NextRequest, NextResponse } from 'next/server';
import { getBars } from '@/lib/alpaca';
import { getYahooBars } from '@/lib/yahoo';

export async function GET(request: NextRequest) {
  const symbol = request.nextUrl.searchParams.get('symbol');
  const timeframe = request.nextUrl.searchParams.get('timeframe') || '1Hour';
  const limit = parseInt(request.nextUrl.searchParams.get('limit') || '200', 10);

  if (!symbol) return NextResponse.json({ error: 'Missing symbol' }, { status: 400 });

  // Try Alpaca first
  const bars = await getBars(symbol.toUpperCase(), timeframe, limit);
  if (bars && bars.length > 0) {
    return NextResponse.json(bars, {
      headers: { 'Cache-Control': 'no-store' }
    });
  }

  // Fallback to Yahoo
  const yahooBars = await getYahooBars(symbol, timeframe, limit);
  if (yahooBars && yahooBars.length > 0) {
    return NextResponse.json(yahooBars, {
      headers: { 'Cache-Control': 'no-store' }
    });
  }

  return NextResponse.json({ error: 'No data found' }, { status: 404 });
}

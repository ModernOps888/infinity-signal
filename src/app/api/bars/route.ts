import { NextRequest, NextResponse } from 'next/server';
import { getBars } from '@/lib/alpaca';
import { getYahooBars } from '@/lib/yahoo';
import { validateSymbol, validateTimeframe, parseBoundedInt } from '@/lib/validation';

export async function GET(request: NextRequest) {
  try {
    const upperSymbol = validateSymbol(request.nextUrl.searchParams.get('symbol'));
    if (!upperSymbol) {
      return NextResponse.json({ error: 'Invalid or missing symbol' }, { status: 400 });
    }

    const timeframe = validateTimeframe(request.nextUrl.searchParams.get('timeframe'), '1Hour');
    if (!timeframe) {
      return NextResponse.json({ error: 'Invalid timeframe' }, { status: 400 });
    }

    const limit = parseBoundedInt(request.nextUrl.searchParams.get('limit'), 200, 1, 500);

    // Try Alpaca first
    const bars = await getBars(upperSymbol, timeframe, limit);
    if (bars && bars.length > 0) {
      return NextResponse.json(bars, {
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    // Fallback to Yahoo
    const yahooBars = await getYahooBars(upperSymbol, timeframe, limit);
    if (yahooBars && yahooBars.length > 0) {
      return NextResponse.json(yahooBars, {
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    return NextResponse.json({ error: 'No data found' }, { status: 404 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[Bars API Error]', message);
    return NextResponse.json({ error: 'Failed to fetch bars' }, { status: 500 });
  }
}

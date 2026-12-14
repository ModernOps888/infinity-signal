import { NextRequest, NextResponse } from 'next/server';
import { getBars } from '@/lib/alpaca';
import { getYahooBars } from '@/lib/yahoo';
import { runBacktest } from '@/lib/backtest';
import { validateSymbol, validateTimeframe } from '@/lib/validation';

export async function GET(request: NextRequest) {
  try {
    const rawSymbol = request.nextUrl.searchParams.get('symbol');
    const upperSymbol = validateSymbol(rawSymbol);
    if (!upperSymbol) {
      return NextResponse.json({ error: 'Invalid or missing symbol' }, { status: 400 });
    }

    const timeframe = validateTimeframe(request.nextUrl.searchParams.get('timeframe'), '1Day');
    if (!timeframe) {
      return NextResponse.json({ error: 'Invalid timeframe' }, { status: 400 });
    }

    // Fetch as many bars as possible for backtesting
    let bars = await getBars(upperSymbol, timeframe, 500);

    if (!bars || bars.length < 150) {
      const yahooBars = await getYahooBars(upperSymbol, timeframe, 500);
      if (yahooBars && yahooBars.length > (bars?.length || 0)) {
        bars = yahooBars;
      }
    }

    if (!bars || bars.length < 150) {
      return NextResponse.json(
        { error: `Insufficient data for backtest: ${upperSymbol} has ${bars?.length || 0} bars (need 150+)` },
        { status: 400 }
      );
    }

    const result = runBacktest(upperSymbol, bars, timeframe);

    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'public, max-age=300' },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[Backtest API Error]', message);
    return NextResponse.json({ error: 'Backtest failed' }, { status: 500 });
  }
}

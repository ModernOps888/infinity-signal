import { NextRequest, NextResponse } from 'next/server';
import { getBars } from '@/lib/alpaca';
import { getYahooBars } from '@/lib/yahoo';
import { computeAllIndicators } from '@/lib/indicators';
import { generatePrediction } from '@/lib/predictions';
import { getInstrumentType } from '@/lib/types';
import { validateSymbol, validateTimeframe } from '@/lib/validation';

export async function GET(request: NextRequest) {
  try {
    const rawSymbol = request.nextUrl.searchParams.get('symbol');
    const upperSymbol = validateSymbol(rawSymbol);
    if (!upperSymbol) {
      return NextResponse.json({ error: 'Invalid or missing symbol' }, { status: 400 });
    }

    const timeframe = validateTimeframe(request.nextUrl.searchParams.get('timeframe'), '1Hour');
    if (!timeframe) {
      return NextResponse.json({ error: 'Invalid timeframe' }, { status: 400 });
    }

    // Fetch bars — Alpaca first, Yahoo fallback
    let bars = await getBars(upperSymbol, timeframe, 300);

    if (!bars || bars.length < 60) {
      const yahooBars = await getYahooBars(upperSymbol, timeframe, 300);
      if (yahooBars && yahooBars.length > bars.length) {
        bars = yahooBars;
      }
    }

    if (!bars || bars.length < 30) {
      return NextResponse.json(
        { error: `Insufficient data for ${upperSymbol} on ${timeframe} (got ${bars?.length || 0} bars, need 30+)` },
        { status: 400 }
      );
    }

    // Compute all technical indicators
    const indicators = computeAllIndicators(bars);

    // Generate confluence prediction
    const instrumentType = getInstrumentType(upperSymbol);
    const analysis = generatePrediction(upperSymbol, timeframe, indicators, instrumentType);

    return NextResponse.json(analysis, {
      headers: { 'Cache-Control': 'public, max-age=60' },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[Analysis API Error]', message);
    return NextResponse.json({ error: 'Analysis failed' }, { status: 500 });
  }
}

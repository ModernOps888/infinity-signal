import type { Quote, Bar } from './types';
import { validateSymbol, validateTimeframe } from './validation';

const YAHOO_BASE = 'https://query1.finance.yahoo.com';
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const FETCH_TIMEOUT_MS = 10000;

export async function getYahooQuote(symbol: string): Promise<Quote | null> {
  const validSymbol = validateSymbol(symbol);
  if (!validSymbol) return null;

  try {
    const url = `${YAHOO_BASE}/v8/finance/chart/${encodeURIComponent(validSymbol)}?range=2d&interval=1d&includePrePost=false`;
    const response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      next: { revalidate: 0 },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response.ok) return null;

    const data = await response.json();
    const result = data.chart?.result?.[0];
    if (!result) return null;

    const meta = result.meta;
    const price: number = meta.regularMarketPrice ?? meta.previousClose;
    const prevClose: number = meta.chartPreviousClose ?? meta.previousClose ?? price;
    const change = price - prevClose;
    const changePercent = prevClose !== 0 ? (change / prevClose) * 100 : 0;

    return {
      symbol: validSymbol,
      price,
      prevClose,
      change,
      changePercent,
      volume: meta.regularMarketVolume ?? 0,
      timestamp: new Date().toISOString(),
      source: 'yahoo',
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    console.error(`[Yahoo] Quote error for ${validSymbol}: ${msg}`);
    return null;
  }
}

export async function getYahooBars(symbol: string, timeframe: string, limit: number = 300): Promise<Bar[]> {
  const validSymbol = validateSymbol(symbol);
  const validTf = validateTimeframe(timeframe, '1Day');
  if (!validSymbol || !validTf) return [];

  const boundedLimit = Math.max(1, Math.min(500, Math.floor(limit)));

  try {
    let interval = '1d';
    let range = '2y';

    switch (validTf) {
      case '15Min':  interval = '15m'; range = '5d'; break;
      case '1Hour':  interval = '1h';  range = '1mo'; break;
      case '4Hour':  interval = '1h';  range = '3mo'; break; // aggregate 4x 1h
      case '3Day':   interval = '1d';  range = '5y'; break;  // aggregate 3x 1d
      case '1Week':  interval = '1wk'; range = '5y'; break;
      case '1Month': interval = '1mo'; range = '10y'; break;
      case '1Day':
      default:       interval = '1d';  range = '2y'; break;
    }

    const url = `${YAHOO_BASE}/v8/finance/chart/${encodeURIComponent(validSymbol)}?range=${range}&interval=${interval}&includePrePost=false`;
    const response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      next: { revalidate: 0 },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response.ok) return [];

    const data = await response.json();
    const result = data.chart?.result?.[0];
    if (!result) return [];

    const timestamps: number[] = result.timestamp || [];
    const q = result.indicators?.quote?.[0] || {};
    const opens: number[] = q.open || [];
    const highs: number[] = q.high || [];
    const lows: number[] = q.low || [];
    const closes: number[] = q.close || [];
    const volumes: number[] = q.volume || [];

    const bars: Bar[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      if (closes[i] != null && !isNaN(closes[i])) {
        bars.push({
          timestamp: new Date(timestamps[i] * 1000).toISOString(),
          open: opens[i] ?? closes[i],
          high: highs[i] ?? closes[i],
          low: lows[i] ?? closes[i],
          close: closes[i],
          volume: volumes[i] ?? 0,
        });
      }
    }

    // Aggregate 4 x 1h bars for 4Hour, or 3 x 1d bars for 3Day
    const aggSize = validTf === '4Hour' ? 4 : validTf === '3Day' ? 3 : 1;
    if (aggSize > 1 && bars.length >= aggSize) {
      const aggregated: Bar[] = [];
      for (let i = 0; i <= bars.length - aggSize; i += aggSize) {
        const chunk = bars.slice(i, i + aggSize);
        aggregated.push({
          timestamp: chunk[0].timestamp,
          open: chunk[0].open,
          high: Math.max(...chunk.map(b => b.high)),
          low: Math.min(...chunk.map(b => b.low)),
          close: chunk[chunk.length - 1].close,
          volume: chunk.reduce((s, b) => s + b.volume, 0),
        });
      }
      return aggregated.slice(-boundedLimit);
    }

    return bars.slice(-boundedLimit);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    console.error(`[Yahoo] Bars error for ${validSymbol}: ${msg}`);
    return [];
  }
}

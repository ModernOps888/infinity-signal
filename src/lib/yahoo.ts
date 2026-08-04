import type { Quote, Bar } from './types';

const YAHOO_BASE = 'https://query1.finance.yahoo.com';
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export async function getYahooQuote(symbol: string): Promise<Quote | null> {
  try {
    const url = `${YAHOO_BASE}/v8/finance/chart/${symbol}?range=2d&interval=1d&includePrePost=false`;
    const response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      next: { revalidate: 0 },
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
      symbol,
      price,
      prevClose,
      change,
      changePercent,
      volume: meta.regularMarketVolume ?? 0,
      timestamp: new Date().toISOString(),
      source: 'yahoo',
    };
  } catch (error) {
    console.error(`[Yahoo] Quote error for ${symbol}:`, error);
    return null;
  }
}

export async function getYahooBars(symbol: string, timeframe: string, limit: number = 300): Promise<Bar[]> {
  try {
    let interval = '1d';
    let range = '2y';

    switch (timeframe) {
      case '15Min': interval = '15m'; range = '5d'; break;
      case '1Hour': interval = '1h'; range = '1mo'; break;
      case '4Hour': interval = '1h'; range = '3mo'; break; // aggregate 4x 1h
      case '1Day':
      default:      interval = '1d'; range = '2y'; break;
    }

    const url = `${YAHOO_BASE}/v8/finance/chart/${symbol}?range=${range}&interval=${interval}&includePrePost=false`;
    const response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      next: { revalidate: 0 },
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

    // For 4h: aggregate every 4 x 1h bars into a single 4h bar
    if (timeframe === '4Hour' && bars.length >= 4) {
      const aggregated: Bar[] = [];
      for (let i = 0; i + 3 < bars.length; i += 4) {
        const chunk = bars.slice(i, i + 4);
        aggregated.push({
          timestamp: chunk[0].timestamp,
          open: chunk[0].open,
          high: Math.max(...chunk.map(b => b.high)),
          low: Math.min(...chunk.map(b => b.low)),
          close: chunk[3].close,
          volume: chunk.reduce((s, b) => s + b.volume, 0),
        });
      }
      return aggregated.slice(-limit);
    }

    return bars.slice(-limit);
  } catch (error) {
    console.error(`[Yahoo] Bars error for ${symbol}:`, error);
    return [];
  }
}

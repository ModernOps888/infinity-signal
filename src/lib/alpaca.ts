import { Quote, Bar, Instrument, isCryptoSymbol } from './types';
import { validateSymbol, validateTimeframe } from './validation';

const ALPACA_DATA_URL = 'https://data.alpaca.markets';
const ALPACA_API_URL = 'https://paper-api.alpaca.markets';
const FETCH_TIMEOUT_MS = 10000;

interface AlpacaBarRaw {
  t: string;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

interface AlpacaAssetRaw {
  symbol: string;
  name: string;
  exchange: string;
  asset_class: string;
}

function getHeaders(): HeadersInit {
  return {
    'APCA-API-KEY-ID': process.env.ALPACA_API_KEY || '',
    'APCA-API-SECRET-KEY': process.env.ALPACA_API_SECRET || '',
    'Content-Type': 'application/json',
  };
}

function safeErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

export async function getLatestQuote(symbol: string): Promise<Quote | null> {
  const validSymbol = validateSymbol(symbol);
  if (!validSymbol) return null;

  // Route crypto to crypto endpoint
  if (isCryptoSymbol(validSymbol)) {
    const cryptoQuote = await getCryptoQuote(validSymbol);
    if (cryptoQuote) {
      return { symbol: validSymbol, price: cryptoQuote.price, timestamp: cryptoQuote.timestamp } as Quote;
    }
    return null;
  }

  try {
    const url = `${ALPACA_DATA_URL}/v2/stocks/${encodeURIComponent(validSymbol)}/quotes/latest?feed=iex`;
    const response = await fetch(url, {
      headers: getHeaders(),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    const q = data.quote;

    if (!q) return null;

    return {
      symbol: validSymbol,
      price: q.ap || q.bp,
      timestamp: q.t,
    } as Quote;
  } catch (error) {
    console.error(`Error fetching latest quote for ${validSymbol}: ${safeErrorMessage(error)}`);
    return null;
  }
}

export async function getLatestTrade(symbol: string): Promise<{ price: number; timestamp: string } | null> {
  const validSymbol = validateSymbol(symbol);
  if (!validSymbol || isCryptoSymbol(validSymbol)) return null;

  try {
    const url = `${ALPACA_DATA_URL}/v2/stocks/${encodeURIComponent(validSymbol)}/trades/latest?feed=iex`;
    const response = await fetch(url, {
      headers: getHeaders(),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    const t = data.trade;

    if (!t) return null;

    return {
      price: t.p,
      timestamp: t.t,
    };
  } catch (error) {
    console.error(`Error fetching latest trade for ${validSymbol}: ${safeErrorMessage(error)}`);
    return null;
  }
}

export async function getBars(symbol: string, timeframe: string, limit: number = 500): Promise<Bar[]> {
  const validSymbol = validateSymbol(symbol);
  const validTf = validateTimeframe(timeframe);
  if (!validSymbol || !validTf) return [];

  const boundedLimit = Math.max(1, Math.min(1500, Math.floor(limit)));

  // Route crypto symbols to crypto-specific endpoint
  if (isCryptoSymbol(validSymbol)) {
    return getCryptoBars(validSymbol, validTf, boundedLimit);
  }

  // 3Day: Alpaca doesn't support natively — fetch daily and aggregate
  if (validTf === '3Day') {
    const dailyBars = await getBars(validSymbol, '1Day', Math.min(1500, boundedLimit * 3));
    return aggregateBars(dailyBars, 3);
  }

  try {
    const daysBack = validTf === '1Month' ? boundedLimit * 35 :
                     validTf === '1Week' ? boundedLimit * 9 :
                     validTf === '1Day' ? boundedLimit + 30 :
                     validTf === '4Hour' ? Math.ceil(boundedLimit / 2) + 5 :
                     Math.ceil(boundedLimit / 7) + 3;
    const start = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000).toISOString();
    const params = new URLSearchParams({
      timeframe: validTf,
      limit: String(boundedLimit),
      adjustment: 'split',
      start,
    });
    const url = `${ALPACA_DATA_URL}/v2/stocks/${encodeURIComponent(validSymbol)}/bars?${params.toString()}`;
    const response = await fetch(url, {
      headers: getHeaders(),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    const bars: AlpacaBarRaw[] = data.bars || [];

    return bars.map((b) => ({
      timestamp: b.t,
      open: b.o,
      high: b.h,
      low: b.l,
      close: b.c,
      volume: b.v,
    }));
  } catch (error) {
    console.error(`Error fetching bars for ${validSymbol}: ${safeErrorMessage(error)}`);
    return [];
  }
}

export async function searchAssets(query: string): Promise<Instrument[]> {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length > 64) return [];

  try {
    const url = `${ALPACA_API_URL}/v2/assets?status=active&asset_class=us_equity`;
    const response = await fetch(url, {
      headers: getHeaders(),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data: AlpacaAssetRaw[] = await response.json();
    const q = trimmed.toLowerCase();

    const matches = data.filter((asset) =>
      asset.symbol.toLowerCase().includes(q) ||
      asset.name.toLowerCase().includes(q)
    );

    return matches.slice(0, 20).map((asset) => ({
      symbol: asset.symbol,
      name: asset.name,
      type: asset.asset_class === 'crypto' ? 'crypto' : 'stock',
      exchange: asset.exchange,
    }));
  } catch (error) {
    console.error(`Error searching assets: ${safeErrorMessage(error)}`);
    return [];
  }
}

export async function getCryptoBars(symbol: string, timeframe: string, limit: number = 500): Promise<Bar[]> {
  const validSymbol = validateSymbol(symbol);
  const validTf = validateTimeframe(timeframe);
  if (!validSymbol || !validTf) return [];

  if (validTf === '3Day') {
    const dailyBars = await getCryptoBars(validSymbol, '1Day', Math.min(300, limit * 3));
    return aggregateBars(dailyBars, 3);
  }

  try {
    // Alpaca crypto has lower limits — cap at 300
    const cryptoLimit = Math.max(1, Math.min(limit, 300));
    const daysBack = validTf === '1Month' ? cryptoLimit * 35 :
                     validTf === '1Week' ? cryptoLimit * 9 :
                     validTf === '1Day' ? cryptoLimit + 30 :
                     validTf === '4Hour' ? Math.ceil(cryptoLimit / 2) + 5 :
                     Math.ceil(cryptoLimit / 7) + 3;
    const start = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000).toISOString();
    const params = new URLSearchParams({
      symbols: validSymbol,
      timeframe: validTf,
      limit: String(cryptoLimit),
      start,
    });
    const url = `${ALPACA_DATA_URL}/v1beta3/crypto/us/bars?${params.toString()}`;
    const response = await fetch(url, {
      headers: getHeaders(),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    const bars: AlpacaBarRaw[] = data.bars?.[validSymbol] || [];

    return bars.map((b) => ({
      timestamp: b.t,
      open: b.o,
      high: b.h,
      low: b.l,
      close: b.c,
      volume: b.v,
    }));
  } catch (error) {
    console.error(`Error fetching crypto bars for ${validSymbol}: ${safeErrorMessage(error)}`);
    return [];
  }
}

export async function getCryptoQuote(symbol: string): Promise<{ price: number; timestamp: string } | null> {
  const validSymbol = validateSymbol(symbol);
  if (!validSymbol) return null;

  try {
    const params = new URLSearchParams({ symbols: validSymbol });
    const url = `${ALPACA_DATA_URL}/v1beta3/crypto/us/latest/quotes?${params.toString()}`;
    const response = await fetch(url, {
      headers: getHeaders(),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    const q = data.quotes?.[validSymbol];

    if (!q) return null;

    return {
      price: (q.ap + q.bp) / 2,
      timestamp: q.t,
    };
  } catch (error) {
    console.error(`Error fetching crypto quote for ${validSymbol}: ${safeErrorMessage(error)}`);
    return null;
  }
}

// ── Bar Aggregation (for 3Day from daily) ──
function aggregateBars(bars: Bar[], n: number): Bar[] {
  const result: Bar[] = [];
  for (let i = 0; i <= bars.length - n; i += n) {
    const chunk = bars.slice(i, i + n);
    result.push({
      timestamp: chunk[0].timestamp,
      open: chunk[0].open,
      high: Math.max(...chunk.map(b => b.high)),
      low: Math.min(...chunk.map(b => b.low)),
      close: chunk[chunk.length - 1].close,
      volume: chunk.reduce((s, b) => s + b.volume, 0),
    });
  }
  return result;
}

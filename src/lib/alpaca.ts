import { Quote, Bar, Instrument, isCryptoSymbol } from './types';

const ALPACA_DATA_URL = 'https://data.alpaca.markets';
const ALPACA_API_URL = 'https://paper-api.alpaca.markets';

function getHeaders() {
  return {
    'APCA-API-KEY-ID': process.env.ALPACA_API_KEY || '',
    'APCA-API-SECRET-KEY': process.env.ALPACA_API_SECRET || '',
    'Content-Type': 'application/json',
  };
}

export async function getLatestQuote(symbol: string): Promise<Quote | null> {
  // Route crypto to crypto endpoint
  if (isCryptoSymbol(symbol)) {
    const cryptoQuote = await getCryptoQuote(symbol);
    if (cryptoQuote) {
      return { symbol, price: cryptoQuote.price, timestamp: cryptoQuote.timestamp } as Quote;
    }
    return null;
  }

  try {
    const url = `${ALPACA_DATA_URL}/v2/stocks/${symbol}/quotes/latest?feed=iex`;
    const response = await fetch(url, { headers: getHeaders() });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    const q = data.quote;
    
    if (!q) return null;
    
    return {
      symbol,
      price: q.ap || q.bp,
      timestamp: q.t,
    } as Quote;
  } catch (error) {
    console.error(`Error fetching latest quote for ${symbol}:`, error);
    return null;
  }
}

export async function getLatestTrade(symbol: string): Promise<{ price: number; timestamp: string } | null> {
  try {
    const url = `${ALPACA_DATA_URL}/v2/stocks/${symbol}/trades/latest?feed=iex`;
    const response = await fetch(url, { headers: getHeaders() });
    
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
    console.error(`Error fetching latest trade for ${symbol}:`, error);
    return null;
  }
}

export async function getBars(symbol: string, timeframe: string, limit: number = 500): Promise<Bar[]> {
  // Route crypto symbols to crypto-specific endpoint
  if (isCryptoSymbol(symbol)) {
    return getCryptoBars(symbol, timeframe, limit);
  }

  try {
    // Calculate start date to ensure we get enough bars
    const daysBack = timeframe === '1Day' ? limit + 30 : timeframe === '4Hour' ? Math.ceil(limit / 2) + 5 : Math.ceil(limit / 7) + 3;
    const start = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000).toISOString();
    const url = `${ALPACA_DATA_URL}/v2/stocks/${symbol}/bars?timeframe=${timeframe}&limit=${limit}&adjustment=split&start=${start}`;
    const response = await fetch(url, { headers: getHeaders() });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    const bars = data.bars || [];
    
    return bars.map((b: any) => ({
      timestamp: b.t,
      open: b.o,
      high: b.h,
      low: b.l,
      close: b.c,
      volume: b.v,
    })) as Bar[];
  } catch (error) {
    console.error(`Error fetching bars for ${symbol}:`, error);
    return [];
  }
}

export async function searchAssets(query: string): Promise<Instrument[]> {
  try {
    const url = `${ALPACA_API_URL}/v2/assets?status=active&asset_class=us_equity`;
    const response = await fetch(url, { headers: getHeaders() });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    const q = query.toLowerCase();
    
    const matches = data.filter((asset: any) => 
      asset.symbol.toLowerCase().includes(q) || 
      asset.name.toLowerCase().includes(q)
    );
    
    return matches.slice(0, 20).map((asset: any) => ({
      symbol: asset.symbol,
      name: asset.name,
      exchange: asset.exchange,
      assetClass: asset.asset_class,
    })) as Instrument[];
  } catch (error) {
    console.error(`Error searching assets for query "${query}":`, error);
    return [];
  }
}

export async function getCryptoBars(symbol: string, timeframe: string, limit: number = 500): Promise<Bar[]> {
  try {
    // Alpaca crypto has lower limits — cap at 300
    const cryptoLimit = Math.min(limit, 300);
    const daysBack = timeframe === '1Day' ? cryptoLimit + 30 : timeframe === '4Hour' ? Math.ceil(cryptoLimit / 2) + 5 : Math.ceil(cryptoLimit / 7) + 3;
    const start = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000).toISOString();
    const url = `${ALPACA_DATA_URL}/v1beta3/crypto/us/bars?symbols=${encodeURIComponent(symbol)}&timeframe=${timeframe}&limit=${cryptoLimit}&start=${start}`;
    const response = await fetch(url, { headers: getHeaders() });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    const bars = data.bars?.[symbol] || [];
    
    return bars.map((b: any) => ({
      timestamp: b.t,
      open: b.o,
      high: b.h,
      low: b.l,
      close: b.c,
      volume: b.v,
    })) as Bar[];
  } catch (error) {
    console.error(`Error fetching crypto bars for ${symbol}:`, error);
    return [];
  }
}

export async function getCryptoQuote(symbol: string): Promise<{ price: number; timestamp: string } | null> {
  try {
    const url = `${ALPACA_DATA_URL}/v1beta3/crypto/us/latest/quotes?symbols=${encodeURIComponent(symbol)}`;
    const response = await fetch(url, { headers: getHeaders() });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    const q = data.quotes?.[symbol];
    
    if (!q) return null;
    
    return {
      price: (q.ap + q.bp) / 2,
      timestamp: q.t,
    };
  } catch (error) {
    console.error(`Error fetching crypto quote for ${symbol}:`, error);
    return null;
  }
}

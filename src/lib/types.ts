// ── Bar (OHLCV candlestick) ──
export interface Bar {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

// ── Quote (live price) ──
export interface Quote {
  symbol: string;
  price: number;
  prevClose: number;
  change: number;
  changePercent: number;
  volume: number;
  timestamp: string;
  source: 'alpaca' | 'yahoo' | 'mock';
}

// ── Timeframe ──
export type Timeframe = '15Min' | '1Hour' | '4Hour' | '1Day' | '3Day' | '1Week' | '1Month';

export const TIMEFRAME_LABELS: Record<Timeframe, string> = {
  '15Min': '15m',
  '1Hour': '1h',
  '4Hour': '4h',
  '1Day': '1D',
  '3Day': '3D',
  '1Week': '1W',
  '1Month': '1M',
};

export const TIMEFRAME_MINUTES: Record<Timeframe, number> = {
  '15Min': 15,
  '1Hour': 60,
  '4Hour': 240,
  '1Day': 1440,
  '3Day': 4320,
  '1Week': 10080,
  '1Month': 43200,
};

// ── Signal Direction ──
export type SignalDirection = 'STRONG_BUY' | 'BUY' | 'NEUTRAL' | 'SELL' | 'STRONG_SELL';

// ── Individual Indicator Result ──
export interface IndicatorSignal {
  name: string;
  value: number;
  signal: 'BUY' | 'SELL' | 'NEUTRAL';
  description: string;
  weight?: number;
}
// ── Market Regime ──
export type MarketRegime = 'TRENDING_UP' | 'TRENDING_DOWN' | 'RANGING' | 'VOLATILE' | 'BREAKOUT';

// ── Full Analysis Result ──
export interface Analysis {
  symbol: string;
  timeframe: Timeframe;
  timestamp: string;
  price: number;
  direction: SignalDirection;
  score: number; // -100 to +100
  confidence: 'LOW' | 'MEDIUM' | 'HIGH';
  regime: MarketRegime;
  summary: string;
  oscillators: IndicatorSignal[];
  movingAverages: IndicatorSignal[];
  trend: IndicatorSignal[];
  buyCount: number;
  sellCount: number;
  neutralCount: number;
  totalIndicators: number;
}

// ── Instrument for search/watchlist ──
export interface Instrument {
  symbol: string;
  name: string;
  type: 'stock' | 'etf' | 'crypto' | 'commodity' | 'forex' | 'index';
  exchange: string;
}

// ── Watchlist categories ──
export const WATCHLIST: Record<string, Instrument[]> = {
  'Core Indices & Tech': [
    { symbol: 'SPY', name: 'S&P 500 ETF', type: 'etf', exchange: 'NYSE' },
    { symbol: 'QQQ', name: 'Nasdaq 100 ETF', type: 'etf', exchange: 'NASDAQ' },
    { symbol: 'IWM', name: 'Russell 2000 ETF', type: 'etf', exchange: 'NYSE' },
    { symbol: 'NVDA', name: 'NVIDIA Corp', type: 'stock', exchange: 'NASDAQ' },
    { symbol: 'DIA', name: 'Dow Jones ETF', type: 'etf', exchange: 'NYSE' },
  ],
  'Fixed Income': [
    { symbol: 'TLT', name: '20+ Year Treasury', type: 'etf', exchange: 'NASDAQ' },
    { symbol: 'IEF', name: '7-10 Year Treasury', type: 'etf', exchange: 'NYSE' },
    { symbol: 'HYG', name: 'High Yield Corporate', type: 'etf', exchange: 'NYSE' },
    { symbol: 'LQD', name: 'Invest Grade Corporate', type: 'etf', exchange: 'NYSE' },
    { symbol: 'TIP', name: 'TIPS Inflation Bond', type: 'etf', exchange: 'NYSE' },
  ],
  'Commodities & Energy': [
    { symbol: 'GLD', name: 'Gold ETF', type: 'etf', exchange: 'NYSE' },
    { symbol: 'SLV', name: 'Silver ETF', type: 'etf', exchange: 'NYSE' },
    { symbol: 'USO', name: 'US Oil Fund', type: 'etf', exchange: 'NYSE' },
    { symbol: 'XLE', name: 'Energy Select Sector', type: 'etf', exchange: 'NYSE' },
    { symbol: 'XOP', name: 'Oil & Gas E&P', type: 'etf', exchange: 'NYSE' },
    { symbol: 'DBC', name: 'Commodity Index', type: 'etf', exchange: 'NYSE' },
  ],
  'Tech & Growth': [
    { symbol: 'AAPL', name: 'Apple Inc', type: 'stock', exchange: 'NASDAQ' },
    { symbol: 'MSFT', name: 'Microsoft Corp', type: 'stock', exchange: 'NASDAQ' },
    { symbol: 'TSLA', name: 'Tesla Inc', type: 'stock', exchange: 'NASDAQ' },
    { symbol: 'AMD', name: 'AMD Inc', type: 'stock', exchange: 'NASDAQ' },
    { symbol: 'META', name: 'Meta Platforms', type: 'stock', exchange: 'NASDAQ' },
  ],
  'Dollar & Forex': [
    { symbol: 'UUP', name: 'US Dollar Index', type: 'etf', exchange: 'NYSE' },
  ],
  'Thematic & Global': [
    { symbol: 'EEM', name: 'Emerging Markets', type: 'etf', exchange: 'NYSE' },
    { symbol: 'ARKK', name: 'ARK Innovation', type: 'etf', exchange: 'NYSE' },
    { symbol: 'GDX', name: 'Gold Miners', type: 'etf', exchange: 'NYSE' },
    { symbol: 'GDXJ', name: 'Junior Gold Miners', type: 'etf', exchange: 'NYSE' },
    { symbol: 'VXX', name: 'iPath Series B S&P 500 VIX', type: 'etf', exchange: 'CBOE' },
  ],
  'Crypto': [
    { symbol: 'BTC-USD', name: 'Bitcoin', type: 'crypto', exchange: 'CRYPTO' },
    { symbol: 'ETH-USD', name: 'Ethereum', type: 'crypto', exchange: 'CRYPTO' },
    { symbol: 'SOL-USD', name: 'Solana', type: 'crypto', exchange: 'CRYPTO' },
    { symbol: 'XRP-USD', name: 'XRP', type: 'crypto', exchange: 'CRYPTO' },
    { symbol: 'ADA-USD', name: 'Cardano', type: 'crypto', exchange: 'CRYPTO' },
    { symbol: 'DOGE-USD', name: 'Dogecoin', type: 'crypto', exchange: 'CRYPTO' },
    { symbol: 'AVAX-USD', name: 'Avalanche', type: 'crypto', exchange: 'CRYPTO' },
    { symbol: 'LINK-USD', name: 'Chainlink', type: 'crypto', exchange: 'CRYPTO' },
    { symbol: 'DOT-USD', name: 'Polkadot', type: 'crypto', exchange: 'CRYPTO' },
    { symbol: 'MATIC-USD', name: 'Polygon', type: 'crypto', exchange: 'CRYPTO' },
  ],
};

export function isCryptoSymbol(symbol: string): boolean {
  return symbol.includes('-USD') || symbol.includes('/USD');
}

export function getInstrumentType(symbol: string): Instrument['type'] {
  const all = Object.values(WATCHLIST).flat();
  const found = all.find(i => i.symbol === symbol);
  return found?.type ?? (isCryptoSymbol(symbol) ? 'crypto' : 'stock');
}

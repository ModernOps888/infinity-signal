'use client';

import { useQuote } from '@/hooks/useQuote';
import { useAnalysis } from '@/hooks/useAnalysis';
import type { Timeframe, SignalDirection, IndicatorSignal } from '@/lib/types';
import { TIMEFRAME_LABELS, WATCHLIST } from '@/lib/types';
import Link from 'next/link';
import { useState, useEffect, useRef, use } from 'react';

export default function InstrumentPage({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = use(params);
  let decodedSymbol = symbol;
  try {
    decodedSymbol = decodeURIComponent(symbol);
  } catch {
    decodedSymbol = symbol;
  }
  const uppercaseSymbol = decodedSymbol.toUpperCase();

  const [timeframe, setTimeframe] = useState<Timeframe>('1Hour');
  const { quote, isLoading: quoteLoading } = useQuote(uppercaseSymbol);
  const { analysis, isLoading: analysisLoading, isError: analysisError } = useAnalysis(uppercaseSymbol, timeframe);

  // Look up instrument name from WATCHLIST (which is Record<string, Instrument[]>)
  const instrumentName = (() => {
    for (const instruments of Object.values(WATCHLIST)) {
      const found = instruments.find(i => i.symbol === uppercaseSymbol);
      if (found) return found.name;
    }
    return uppercaseSymbol;
  })();

  const prevPrice = useRef<number | undefined>(undefined);
  const [tickClass, setTickClass] = useState('');
  const quotePrice = quote?.price;

  // Handle tick animations
  useEffect(() => {
    if (quotePrice !== undefined) {
      if (prevPrice.current !== undefined && quotePrice !== prevPrice.current) {
        const nextTick = quotePrice > prevPrice.current ? 'tick-up text-green-400' : 'tick-down text-red-400';
        const startT = setTimeout(() => setTickClass(nextTick), 0);
        const timer = setTimeout(() => {
          setTickClass('');
        }, 1000);

        prevPrice.current = quotePrice;
        return () => { clearTimeout(startT); clearTimeout(timer); };
      }
      prevPrice.current = quotePrice;
    }
  }, [quotePrice]);

  // Helper to render signal badge
  const renderSignalBadge = (signal: SignalDirection) => {
    let colorClass = 'bg-gray-800 text-gray-400';
    if (signal === 'BUY' || signal === 'STRONG_BUY') colorClass = 'bg-green-900/50 text-green-400';
    if (signal === 'SELL' || signal === 'STRONG_SELL') colorClass = 'bg-red-900/50 text-red-400';
    if (signal === 'NEUTRAL') colorClass = 'bg-yellow-900/50 text-yellow-400';

    return <span className={`px-2 py-0.5 rounded text-xs font-bold ${colorClass}`}>{signal.replace('_', ' ')}</span>;
  };

  // Helper for indicator section
  const renderIndicatorList = (indicators: IndicatorSignal[], title: string) => {
    if (!indicators || indicators.length === 0) return null;
    return (
      <div className="mb-6 last:mb-0">
        <h3 className="text-sm font-bold text-gray-400 mb-3 uppercase tracking-wider">{title}</h3>
        <div className="space-y-2">
          {indicators.map((ind, i) => (
            <div key={i} className="flex justify-between items-center bg-gray-950/50 p-2.5 rounded-lg border border-gray-800">
              <span className="text-sm text-gray-300 font-medium">{ind.name}</span>
              <div className="flex items-center gap-4">
                <span className="font-mono text-sm text-gray-200">
                  {ind.value !== undefined ? (typeof ind.value === 'number' ? ind.value.toFixed(2) : ind.value) : '-'}
                </span>
                {ind.signal && renderSignalBadge(ind.signal)}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // SVG Gauge implementation
  const renderGauge = (score: number) => {
    const pct = (score + 100) / 200; // Map -100 to +100 range to 0.0 to 1.0
    const arcLength = 314.16; // pi * r (100)
    const dashOffset = arcLength * (1 - pct);

    let strokeColor = '#f59e0b'; // amber / neutral
    if (score > 20) strokeColor = '#10b981'; // green / buy
    if (score < -20) strokeColor = '#ef4444'; // red / sell

    return (
      <div className="flex flex-col items-center justify-center relative my-6 w-full max-w-sm mx-auto">
        <svg viewBox="0 0 260 150" className="w-full h-auto drop-shadow-lg">
          {/* Background Arc */}
          <path
            d="M 30 140 A 100 100 0 0 1 230 140"
            fill="none"
            stroke="currentColor"
            className="text-gray-800 opacity-50"
            strokeWidth="20"
            strokeLinecap="round"
          />
          {/* Foreground Arc */}
          <path
            d="M 30 140 A 100 100 0 0 1 230 140"
            fill="none"
            stroke={strokeColor}
            strokeWidth="20"
            strokeLinecap="round"
            strokeDasharray={arcLength}
            strokeDashoffset={dashOffset}
            className="transition-all duration-1000 ease-out"
          />
        </svg>
        <div className="absolute bottom-6 text-center flex flex-col items-center">
          <span className="text-5xl font-mono font-bold tracking-tighter" style={{ color: strokeColor }}>
            {score > 0 ? `+${Math.round(score)}` : Math.round(score)}
          </span>
        </div>
        <div className="w-full flex justify-between text-[10px] text-gray-500 font-bold px-6 uppercase mt-2">
          <span>Strong Sell</span>
          <span>Neutral</span>
          <span>Strong Buy</span>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen p-4 md:p-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Back Button */}
        <div>
          <Link href="/" className="text-gray-400 hover:text-cyan-400 transition-colors inline-flex items-center gap-2 text-sm font-medium">
            <span>&larr;</span> Back to Dashboard
          </Link>
        </div>

        {/* Price Header Section */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 md:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6 shadow-xl relative overflow-hidden">
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-3">
              <span className="text-cyan-400 font-mono font-bold text-lg px-3 py-1 bg-cyan-950/30 rounded-md border border-cyan-900/50">
                {uppercaseSymbol}
              </span>
              <h1 className="text-2xl font-bold text-gray-100">{instrumentName}</h1>
              {quote?.source && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-900/30 text-blue-400 border border-blue-900/50 ml-2">
                  {quote.source}
                </span>
              )}
            </div>
            
            <div className="flex items-baseline gap-4 mt-2">
              {quoteLoading ? (
                <div className="h-14 w-48 bg-gray-800 animate-pulse rounded skeleton"></div>
              ) : (
                <>
                  <span className={`text-5xl md:text-[64px] font-mono tracking-tight transition-colors duration-300 ${tickClass}`}>
                    {quote?.price != null ? quote.price.toFixed(2) : '0.00'}
                  </span>
                  {quote?.change !== undefined && quote?.changePercent !== undefined && (
                    <div className={`flex flex-col text-right ${quote.change >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      <span className="text-xl font-mono font-bold">
                        {quote.change > 0 ? '+' : ''}{quote.change.toFixed(2)}
                      </span>
                      <span className="text-sm font-medium">
                        ({quote.change > 0 ? '+' : ''}{quote.changePercent.toFixed(2)}%)
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Timeframe Selector */}
          <div className="timeframe-tabs flex bg-gray-950 rounded-lg p-1.5 border border-gray-800 self-start md:self-end z-10 shadow-inner">
            {(['15Min', '1Hour', '4Hour', '1Day'] as Timeframe[]).map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`timeframe-tab px-4 py-2 text-sm font-bold rounded-md transition-all ${
                  timeframe === tf
                    ? 'bg-gray-800 text-cyan-400 shadow active'
                    : 'text-gray-500 hover:text-gray-300 hover:bg-gray-900/50'
                }`}
              >
                {TIMEFRAME_LABELS?.[tf] || tf}
              </button>
            ))}
          </div>
        </div>

        {/* Main Content Grid */}
        {analysisLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="h-[500px] bg-gray-900 border border-gray-800 rounded-2xl animate-pulse skeleton"></div>
            <div className="h-[500px] bg-gray-900 border border-gray-800 rounded-2xl animate-pulse skeleton"></div>
          </div>
        ) : analysisError ? (
          <div className="bg-red-950/20 border border-red-900/50 rounded-2xl p-8 text-center text-red-400 shadow-lg">
            <p className="text-lg">Failed to load technical analysis for {uppercaseSymbol}.</p>
          </div>
        ) : analysis ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Left Column — Prediction Gauge */}
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 md:p-8 flex flex-col items-center shadow-xl">
                <div className="w-full flex justify-between items-center mb-4">
                  <h2 className="text-xl font-bold text-gray-100">Prediction Model</h2>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400 uppercase font-bold">Confidence:</span>
                    <span className={`text-xs px-2.5 py-1 rounded-md font-bold ${
                      analysis.confidence === 'HIGH' ? 'bg-cyan-900/40 text-cyan-400 border border-cyan-800/50' :
                      analysis.confidence === 'MEDIUM' ? 'bg-blue-900/40 text-blue-400 border border-blue-800/50' :
                      'bg-gray-800 text-gray-400 border border-gray-700'
                    }`}>{analysis.confidence}</span>
                  </div>
                </div>

                <div className="flex flex-col items-center justify-center flex-grow w-full py-4">
                  <div className="inline-flex items-center gap-2 mb-2">
                    <span className={`text-lg font-bold px-4 py-1.5 rounded-full ${
                      analysis.direction.includes('BUY') ? 'bg-green-900/30 text-green-400' :
                      analysis.direction.includes('SELL') ? 'bg-red-900/30 text-red-400' :
                      'bg-yellow-900/30 text-yellow-400'
                    }`}>
                      {analysis.direction.replace('_', ' ')}
                    </span>
                  </div>

                  {renderGauge(analysis.score)}

                  <div className="flex gap-4 mt-8 w-full justify-center">
                    <div className="flex flex-col items-center p-3 bg-gray-950 rounded-xl border border-gray-800 min-w-[90px] shadow-inner">
                      <span className="text-green-400 font-mono font-bold text-2xl">{analysis.buyCount}</span>
                      <span className="text-gray-500 text-[10px] font-bold uppercase mt-1">Buy</span>
                    </div>
                    <div className="flex flex-col items-center p-3 bg-gray-950 rounded-xl border border-gray-800 min-w-[90px] shadow-inner">
                      <span className="text-yellow-400 font-mono font-bold text-2xl">{analysis.neutralCount}</span>
                      <span className="text-gray-500 text-[10px] font-bold uppercase mt-1">Neutral</span>
                    </div>
                    <div className="flex flex-col items-center p-3 bg-gray-950 rounded-xl border border-gray-800 min-w-[90px] shadow-inner">
                      <span className="text-red-400 font-mono font-bold text-2xl">{analysis.sellCount}</span>
                      <span className="text-gray-500 text-[10px] font-bold uppercase mt-1">Sell</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column — Indicator Breakdown */}
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 md:p-8 shadow-xl flex flex-col max-h-[600px]">
                <h2 className="text-xl font-bold text-gray-100 mb-6">Indicator Breakdown</h2>
                <div className="flex-grow overflow-y-auto pr-3 custom-scrollbar">
                  {renderIndicatorList(analysis.oscillators, 'Oscillators')}
                  {renderIndicatorList(analysis.movingAverages, 'Moving Averages')}
                  {renderIndicatorList(analysis.trend, 'Trend')}
                </div>
              </div>
            </div>

            {/* Summary Card */}
            {analysis.summary && (
              <div className="summary-card bg-gray-900 border border-gray-800 border-l-4 border-l-cyan-500 rounded-r-2xl rounded-l-md p-6 md:p-8 shadow-xl">
                <h3 className="text-lg font-bold text-gray-100 mb-3 flex items-center gap-2">
                  <span className="text-cyan-500">✨</span> AI Analysis Summary
                </h3>
                <p className="text-gray-300 leading-relaxed text-sm md:text-base">
                  {analysis.summary}
                </p>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

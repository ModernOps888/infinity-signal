import type { Bar, Timeframe } from './types';
import { computeAllIndicators } from './indicators';
import { generatePrediction } from './predictions';
import { getInstrumentType } from './types';

export interface BacktestResult {
  symbol: string;
  timeframe: Timeframe;
  totalSignals: number;
  buySignals: number;
  sellSignals: number;
  hits: number;
  misses: number;
  hitRate: number;
  buyHitRate: number;
  sellHitRate: number;
  avgBarsToTarget: number;
  expectedValue: number;
  backtestPeriod: { from: string; to: string };
  sharpeRatio: number;
  maxDrawdown: number;
  profitFactor: number;
  confidenceInterval: { lower: number; upper: number };
}

/**
 * Runs a rolling-window backtest over historical bars.
 * At each window, generates a prediction and checks if the predicted
 * direction materialised within the next N bars.
 */
export function runBacktest(
  symbol: string,
  bars: Bar[],
  timeframe: Timeframe,
  windowSize: number = 120,
  forwardBars: number = 20
): BacktestResult {
  const instrumentType = getInstrumentType(symbol);
  let totalSignals = 0;
  let buySignals = 0;
  let sellSignals = 0;
  let hits = 0;
  let misses = 0;
  let buyHits = 0;
  let sellHits = 0;
  let totalBarsToTarget = 0;
  let totalWinPct = 0;
  let totalLossPct = 0;
  let wins = 0;
  let losses = 0;

  let cumulativeEquity = 1.0;
  let peakEquity = 1.0;
  let maxDrawdown = 0;
  const returns: number[] = [];
  let totalWinDollar = 0;
  let totalLossDollar = 0;

  // Slide the window forward, stepping by 3 bars to avoid over-counting
  for (let i = windowSize; i < bars.length - forwardBars; i += 3) {
    const windowBars = bars.slice(i - windowSize, i);
    const futureBars = bars.slice(i, i + forwardBars);

    const indicators = computeAllIndicators(windowBars);
    const prediction = generatePrediction(symbol, timeframe, indicators, instrumentType);

    // Only count directional signals with at least MEDIUM confidence
    if (prediction.direction === 'NEUTRAL') continue;
    if (prediction.confidence === 'LOW') continue;

    const isBuy = prediction.direction.includes('BUY');
    totalSignals++;
    if (isBuy) buySignals++;
    else sellSignals++;

    const entryPrice = windowBars[windowBars.length - 1].close;
    const atr = isNaN(indicators.atr) ? entryPrice * 0.02 : indicators.atr;
    const targetDistance = atr * 1.5;
    const stopDistance = atr * 1.0;

    const slippage = entryPrice * 0.001;
    const adjustedEntry = isBuy ? entryPrice + slippage : entryPrice - slippage;

    const targetPrice = isBuy ? adjustedEntry + targetDistance : adjustedEntry - targetDistance;
    const stopPrice = isBuy ? adjustedEntry - stopDistance : adjustedEntry + stopDistance;

    let hit = false;
    let barsToTarget = forwardBars;

    for (let j = 0; j < futureBars.length; j++) {
      const bar = futureBars[j];

      if (isBuy) {
        if (bar.low <= stopPrice) {
          hit = false;
          barsToTarget = j + 1;
          break;
        }
        if (bar.high >= targetPrice) {
          hit = true;
          barsToTarget = j + 1;
          break;
        }
      } else {
        if (bar.high >= stopPrice) {
          hit = false;
          barsToTarget = j + 1;
          break;
        }
        if (bar.low <= targetPrice) {
          hit = true;
          barsToTarget = j + 1;
          break;
        }
      }
    }

    if (hit) {
      hits++;
      if (isBuy) buyHits++;
      else sellHits++;
      totalBarsToTarget += barsToTarget;
      
      const tradeRet = targetDistance / adjustedEntry;
      returns.push(tradeRet);
      cumulativeEquity *= (1 + tradeRet);
      totalWinDollar += targetDistance;
      
      totalWinPct += (targetDistance / entryPrice) * 100;
      wins++;
    } else {
      misses++;
      
      const tradeRet = -stopDistance / adjustedEntry;
      returns.push(tradeRet);
      cumulativeEquity *= (1 + tradeRet);
      totalLossDollar += stopDistance;
      
      totalLossPct += (stopDistance / entryPrice) * 100;
      losses++;
    }

    if (cumulativeEquity > peakEquity) peakEquity = cumulativeEquity;
    const drawdown = (peakEquity - cumulativeEquity) / peakEquity;
    if (drawdown > maxDrawdown) maxDrawdown = drawdown;
  }

  const hitRate = totalSignals > 0 ? (hits / totalSignals) * 100 : 0;
  const buyHitRate = buySignals > 0 ? (buyHits / buySignals) * 100 : 0;
  const sellHitRate = sellSignals > 0 ? (sellHits / sellSignals) * 100 : 0;
  const avgBarsToTarget = hits > 0 ? totalBarsToTarget / hits : 0;

  const avgWin = wins > 0 ? totalWinPct / wins : 0;
  const avgLoss = losses > 0 ? totalLossPct / losses : 0;
  const expectedValue = (hitRate / 100) * avgWin - ((100 - hitRate) / 100) * avgLoss;

  const avgReturn = returns.length > 0 ? returns.reduce((a,b)=>a+b, 0) / returns.length : 0;
  const stdDev = returns.length > 1 ? Math.sqrt(returns.reduce((a,b)=>a+Math.pow(b-avgReturn, 2), 0) / (returns.length - 1)) : 0;
  const years = bars.length > 0 ? (new Date(bars[bars.length-1].timestamp).getTime() - new Date(bars[0].timestamp).getTime()) / (365.25 * 24 * 60 * 60 * 1000) : 0;
  const tradesPerYear = years > (1 / 365.25) ? returns.length / years : 0;
  const rawSharpe = stdDev === 0 ? 0 : (avgReturn / stdDev) * Math.sqrt(tradesPerYear);
  const sharpeRatio = Number.isFinite(rawSharpe) ? rawSharpe : 0;

  const profitFactor = totalLossDollar > 0 ? totalWinDollar / totalLossDollar : totalWinDollar > 0 ? 999 : 0;

  const n = totalSignals;
  const p = n > 0 ? hits / n : 0;
  const z = 1.96;
  let lower = 0, upper = 0;
  if (n > 0) {
    const denom = 1 + (z*z)/n;
    const term1 = p + (z*z)/(2*n);
    const term2 = z * Math.sqrt((p*(1-p))/n + (z*z)/(4*n*n));
    lower = (term1 - term2) / denom;
    upper = (term1 + term2) / denom;
  }

  return {
    symbol,
    timeframe,
    totalSignals,
    buySignals,
    sellSignals,
    hits,
    misses,
    hitRate: Math.round(hitRate * 100) / 100,
    buyHitRate: Math.round(buyHitRate * 100) / 100,
    sellHitRate: Math.round(sellHitRate * 100) / 100,
    avgBarsToTarget: Math.round(avgBarsToTarget * 10) / 10,
    expectedValue: Math.round(expectedValue * 1000) / 1000,
    backtestPeriod: {
      from: bars.length > 0 ? bars[0].timestamp : '',
      to: bars.length > 0 ? bars[bars.length - 1].timestamp : '',
    },
    sharpeRatio: Math.round(sharpeRatio * 100) / 100,
    maxDrawdown: Math.round(maxDrawdown * 10000) / 100,
    profitFactor: Math.round(profitFactor * 100) / 100,
    confidenceInterval: {
      lower: Math.round(lower * 10000) / 100,
      upper: Math.round(upper * 10000) / 100
    }
  };
}

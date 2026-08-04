import type { Bar, Timeframe, Analysis } from './types';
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

  // Slide the window forward, stepping by 5 bars to avoid over-counting
  for (let i = windowSize; i < bars.length - forwardBars; i += 5) {
    const windowBars = bars.slice(i - windowSize, i);
    const futureBars = bars.slice(i, i + forwardBars);

    const indicators = computeAllIndicators(windowBars);
    const prediction = generatePrediction(symbol, timeframe, indicators, instrumentType);

    // Only count directional signals (BUY/SELL/STRONG_BUY/STRONG_SELL)
    if (prediction.direction === 'NEUTRAL') continue;

    const isBuy = prediction.direction.includes('BUY');
    totalSignals++;
    if (isBuy) buySignals++;
    else sellSignals++;

    const entryPrice = windowBars[windowBars.length - 1].close;
    const atr = isNaN(indicators.atr) ? entryPrice * 0.02 : indicators.atr;
    const targetDistance = atr * 2;
    const stopDistance = atr * 1.5;

    const targetPrice = isBuy ? entryPrice + targetDistance : entryPrice - targetDistance;
    const stopPrice = isBuy ? entryPrice - stopDistance : entryPrice + stopDistance;

    let hit = false;
    let barsToTarget = forwardBars;

    for (let j = 0; j < futureBars.length; j++) {
      const bar = futureBars[j];

      if (isBuy) {
        if (bar.high >= targetPrice) {
          hit = true;
          barsToTarget = j + 1;
          break;
        }
        if (bar.low <= stopPrice) {
          hit = false;
          barsToTarget = j + 1;
          break;
        }
      } else {
        if (bar.low <= targetPrice) {
          hit = true;
          barsToTarget = j + 1;
          break;
        }
        if (bar.high >= stopPrice) {
          hit = false;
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
      totalWinPct += (targetDistance / entryPrice) * 100;
      wins++;
    } else {
      misses++;
      totalLossPct += (stopDistance / entryPrice) * 100;
      losses++;
    }
  }

  const hitRate = totalSignals > 0 ? (hits / totalSignals) * 100 : 0;
  const buyHitRate = buySignals > 0 ? (buyHits / buySignals) * 100 : 0;
  const sellHitRate = sellSignals > 0 ? ((hits - buyHits) / sellSignals) * 100 : 0;
  const avgBarsToTarget = hits > 0 ? totalBarsToTarget / hits : 0;

  const avgWin = wins > 0 ? totalWinPct / wins : 0;
  const avgLoss = losses > 0 ? totalLossPct / losses : 0;
  const expectedValue = (hitRate / 100) * avgWin - ((100 - hitRate) / 100) * avgLoss;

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
  };
}

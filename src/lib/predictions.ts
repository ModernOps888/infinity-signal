import type { Analysis, SignalDirection, IndicatorSignal, Timeframe, MarketRegime } from './types';
import { TIMEFRAME_LABELS, getInstrumentType } from './types';
import type { AllIndicators } from './indicators';

type Signal = 'BUY' | 'SELL' | 'NEUTRAL';

// ══════════════════════════════════════════════════════════════════════════════
// P0 Enhancement #3: Market Regime Detection
// ══════════════════════════════════════════════════════════════════════════════
function percentileRank(value: number, history: number[]): number {
  const valid = history.filter(v => !isNaN(v));
  if (valid.length === 0) return 50;
  const below = valid.filter(v => v < value).length;
  return (below / valid.length) * 100;
}

function detectRegime(indicators: AllIndicators): MarketRegime {
  const adx = isNaN(indicators.adx.adx) ? 20 : indicators.adx.adx;
  const bb = indicators.bollingerBands;
  const price = indicators.currentPrice;
  const atr = isNaN(indicators.atr) ? price * 0.015 : indicators.atr;
  const sma20 = isNaN(indicators.sma20) ? price : indicators.sma20;
  const sma50 = isNaN(indicators.sma50) ? price : indicators.sma50;

  const bandwidth = bb.middle > 0 ? (bb.upper - bb.lower) / bb.middle : 0;
  const bandwidthPercentile = percentileRank(bandwidth, indicators.bandwidthHistory || []);
  const atrPercentile = percentileRank(atr, indicators.atrHistory || []);

  if (bandwidthPercentile < 10 && adx > 20) return 'BREAKOUT';
  if (atrPercentile > 90) return 'VOLATILE';
  if (adx > 25 && price > sma50 && sma20 > sma50 && indicators.sma50Slope > 0) return 'TRENDING_UP';
  if (adx > 25 && price < sma50 && sma20 < sma50 && indicators.sma50Slope < 0) return 'TRENDING_DOWN';

  return 'RANGING';
}

// ══════════════════════════════════════════════════════════════════════════════
// Main Prediction Engine (with P0 enhancements)
// ══════════════════════════════════════════════════════════════════════════════
export function generatePrediction(
  symbol: string,
  timeframe: Timeframe,
  indicators: AllIndicators,
  instrumentType?: 'stock' | 'etf' | 'crypto' | 'commodity' | 'forex' | 'index'
): Analysis {
  const oscillators: IndicatorSignal[] = [];
  const movingAverages: IndicatorSignal[] = [];
  const trend: IndicatorSignal[] = [];

  // ── P0 #2: Weighted voting system ──
  // Instead of equal votes, each indicator gets a weight based on regime + category
  let buyWeight = 0;
  let sellWeight = 0;
  let neutralWeight = 0;
  let buyCount = 0;
  let sellCount = 0;
  let neutralCount = 0;

  const vote = (s: Signal, weight: number = 1.0): Signal => {
    if (s === 'BUY')     { buyCount++;     buyWeight += weight; }
    else if (s === 'SELL') { sellCount++;   sellWeight += weight; }
    else                   { neutralCount++; neutralWeight += weight; }
    return s;
  };

  const price = indicators.currentPrice;

  // ── Pre-compute key values for regime detection ──
  const adx = isNaN(indicators.adx.adx) ? 20 : indicators.adx.adx;
  const sma20 = isNaN(indicators.sma20) ? price : indicators.sma20;
  const sma50 = isNaN(indicators.sma50) ? price : indicators.sma50;
  const ema12 = isNaN(indicators.ema12) ? price : indicators.ema12;
  const ema26 = isNaN(indicators.ema26) ? price : indicators.ema26;
  const percentB = isNaN(indicators.bollingerBands.percentB) ? 0.5 : indicators.bollingerBands.percentB;
  const bb = indicators.bollingerBands;
  const atrVal = isNaN(indicators.atr) ? price * 0.015 : indicators.atr;
  const iType = instrumentType || getInstrumentType(symbol);

  // ── P0 #3: Detect Market Regime ──
  const regime = detectRegime(indicators);

  // ── P0 #2: Regime-based category weights ──
  // In trending markets → trust trend/MA indicators more, oscillators less
  // In ranging markets → trust oscillators more, trend/MA less
  // In breakout → trust everything, extra weight on MAs
  // In volatile → reduce all weights, increase confidence threshold
  let oscWeight: number, maWeight: number, trendWeight: number;
  switch (regime) {
    case 'TRENDING_UP':
    case 'TRENDING_DOWN':
      oscWeight = 0.7;     // Oscillators less reliable in trends (overbought ≠ sell in uptrend)
      maWeight = 1.4;      // MAs are king in trends
      trendWeight = 1.3;   // Trend indicators confirm
      break;
    case 'RANGING':
      oscWeight = 1.4;     // Oscillators shine in ranges (mean reversion)
      maWeight = 0.7;      // MAs whipsaw in ranges
      trendWeight = 0.8;   // Trend signals unreliable
      break;
    case 'BREAKOUT':
      oscWeight = 0.9;
      maWeight = 1.3;
      trendWeight = 1.5;   // Breakout = trend forming
      break;
    case 'VOLATILE':
      oscWeight = 0.8;
      maWeight = 0.8;
      trendWeight = 0.8;   // Everything less reliable in high vol
      break;
  }

  // ── P0 #4: Adaptive thresholds based on regime ──
  const rsiOversold  = regime === 'TRENDING_UP' ? 40 : regime === 'TRENDING_DOWN' ? 25 : 30;
  const rsiOverbought = regime === 'TRENDING_UP' ? 80 : regime === 'TRENDING_DOWN' ? 60 : 70;
  const rsiSoftLow   = rsiOversold + 10;   // Soft zone below midpoint
  const rsiSoftHigh  = rsiOverbought - 10;  // Soft zone above midpoint

  const stochOversold  = regime === 'TRENDING_UP' ? 25 : 20;
  const stochOverbought = regime === 'TRENDING_DOWN' ? 75 : 80;

  // ══════════════════════════════════════════════════════════════════════════
  // OSCILLATORS (weighted by oscWeight)
  // ══════════════════════════════════════════════════════════════════════════

  // 1. RSI(14) — Adaptive thresholds
  const rsi = isNaN(indicators.rsi) ? 50 : indicators.rsi;
  let rsiSignal: Signal;
  const rsiW = oscWeight * 1.2;
  if (rsi < rsiOversold) rsiSignal = vote('BUY', rsiW);        // Strong oversold
  else if (rsi > rsiOverbought) rsiSignal = vote('SELL', rsiW); // Strong overbought
  else if (rsi >= rsiOversold && rsi < rsiSoftLow) rsiSignal = vote('BUY', oscWeight * 0.8);  // Soft buy zone
  else if (rsi > rsiSoftHigh && rsi <= rsiOverbought) rsiSignal = vote('SELL', oscWeight * 0.8);
  else { rsiSignal = 'NEUTRAL'; vote('NEUTRAL', oscWeight * 0.5); }
  const rsiZoneDesc = rsi < rsiOversold ? `Oversold (<${rsiOversold})` : rsi > rsiOverbought ? `Overbought (>${rsiOverbought})` : `Neutral (${rsiOversold}-${rsiOverbought})`;
  oscillators.push({ name: 'RSI(14)', value: rsi, signal: rsiSignal, description: rsiZoneDesc, weight: 1.2 });

  // 2. Stochastic(14,3) — Adaptive thresholds
  const stochK = isNaN(indicators.stochastic.k) ? 50 : indicators.stochastic.k;
  const stochD = isNaN(indicators.stochastic.d) ? 50 : indicators.stochastic.d;
  let stochSignal: Signal;
  if (stochK < stochOversold && stochK > stochD) stochSignal = vote('BUY', oscWeight);
  else if (stochK > stochOverbought && stochK < stochD) stochSignal = vote('SELL', oscWeight);
  else { stochSignal = 'NEUTRAL'; vote('NEUTRAL', oscWeight * 0.5); }
  oscillators.push({ name: 'Stochastic(14,3)', value: stochK, signal: stochSignal, description: `%K: ${stochK.toFixed(1)}, %D: ${stochD.toFixed(1)}`, weight: 1.0 });

  // 3. Williams %R(14)
  const williamsR = isNaN(indicators.williamsR) ? -50 : indicators.williamsR;
  let willRSignal: Signal;
  if (williamsR < -80) willRSignal = vote('BUY', oscWeight * 0.8);
  else if (williamsR > -20) willRSignal = vote('SELL', oscWeight * 0.8);
  else { willRSignal = 'NEUTRAL'; vote('NEUTRAL', oscWeight * 0.3); }
  oscillators.push({ name: 'Williams %R(14)', value: williamsR, signal: willRSignal, description: williamsR < -80 ? 'Oversold' : williamsR > -20 ? 'Overbought' : 'Neutral zone', weight: 0.8 });

  // 4. MACD — higher weight (very reliable)
  const macdLine = isNaN(indicators.macd.line) ? 0 : indicators.macd.line;
  const macdSignalLine = isNaN(indicators.macd.signal) ? 0 : indicators.macd.signal;
  const macdHist = isNaN(indicators.macd.histogram) ? 0 : indicators.macd.histogram;
  let macdSignal: Signal;
  if (macdLine > macdSignalLine && macdHist > 0) macdSignal = vote('BUY', oscWeight * 1.3);
  else if (macdLine < macdSignalLine && macdHist < 0) macdSignal = vote('SELL', oscWeight * 1.3);
  else { macdSignal = 'NEUTRAL'; vote('NEUTRAL', oscWeight * 0.5); }
  oscillators.push({ name: 'MACD(12,26,9)', value: macdLine, signal: macdSignal, description: `Line: ${macdLine.toFixed(3)}, Signal: ${macdSignalLine.toFixed(3)}, Hist: ${macdHist.toFixed(3)}`, weight: 1.3 });

  // 5. MFI — volume-weighted, very useful
  const mfi = isNaN(indicators.mfi) ? 50 : indicators.mfi;
  let mfiSignal: Signal;
  if (mfi < 20) mfiSignal = vote('BUY', oscWeight * 1.1);
  else if (mfi > 80) mfiSignal = vote('SELL', oscWeight * 1.1);
  else { mfiSignal = 'NEUTRAL'; vote('NEUTRAL', oscWeight * 0.3); }
  oscillators.push({ name: 'MFI(14)', value: mfi, signal: mfiSignal, description: mfi < 20 ? 'Oversold (money flow)' : mfi > 80 ? 'Overbought (money flow)' : 'Neutral money flow', weight: 1.1 });

  // 6. RSI Divergence — high conviction signal, extra weight
  let divSignal: Signal;
  if (indicators.swingLow && indicators.swingLow.barsAgo < 15 && price < indicators.swingLow.price && rsi > indicators.swingLow.rsi) {
    divSignal = vote('BUY', oscWeight * 1.6);
  } else if (indicators.swingHigh && indicators.swingHigh.barsAgo < 15 && price > indicators.swingHigh.price && rsi < indicators.swingHigh.rsi) {
    divSignal = vote('SELL', oscWeight * 1.6);
  } else {
    divSignal = 'NEUTRAL';
    vote('NEUTRAL', oscWeight * 0.2);
  }
  oscillators.push({ name: 'RSI Divergence', value: divSignal !== 'NEUTRAL' ? 1 : 0, signal: divSignal, description: divSignal === 'BUY' ? 'Bullish divergence detected' : divSignal === 'SELL' ? 'Bearish divergence detected' : 'No divergence', weight: 1.6 });

  // 6b. CCI
  let cciSignal: Signal;
  if (indicators.cci < -100) cciSignal = vote('BUY', oscWeight * 0.9);
  else if (indicators.cci > 100) cciSignal = vote('SELL', oscWeight * 0.9);
  else { cciSignal = 'NEUTRAL'; vote('NEUTRAL', oscWeight * 0.3); }
  oscillators.push({ name: 'CCI(20)', value: indicators.cci, signal: cciSignal, description: indicators.cci < -100 ? 'Oversold' : indicators.cci > 100 ? 'Overbought' : 'Neutral', weight: 0.9 });

  // ══════════════════════════════════════════════════════════════════════════
  // MOVING AVERAGES (weighted by maWeight)
  // ══════════════════════════════════════════════════════════════════════════

  // 7. SMA20
  const sma20Signal: Signal = vote(price > sma20 ? 'BUY' : 'SELL', maWeight);
  movingAverages.push({ name: 'SMA(20)', value: sma20, signal: sma20Signal, description: `Price ${price > sma20 ? 'above' : 'below'} SMA20`, weight: 1.0 });

  // 8. SMA50 — longer-term, slightly higher weight
  const sma50Signal: Signal = vote(price > sma50 ? 'BUY' : 'SELL', maWeight * 1.1);
  movingAverages.push({ name: 'SMA(50)', value: sma50, signal: sma50Signal, description: `Price ${price > sma50 ? 'above' : 'below'} SMA50`, weight: 1.1 });

  // 9. EMA12
  const ema12Signal: Signal = vote(price > ema12 ? 'BUY' : 'SELL', maWeight * 0.9);
  movingAverages.push({ name: 'EMA(12)', value: ema12, signal: ema12Signal, description: `Price ${price > ema12 ? 'above' : 'below'} EMA12`, weight: 0.9 });

  // 10. EMA26
  const ema26Signal: Signal = vote(price > ema26 ? 'BUY' : 'SELL', maWeight * 0.9);
  movingAverages.push({ name: 'EMA(26)', value: ema26, signal: ema26Signal, description: `Price ${price > ema26 ? 'above' : 'below'} EMA26`, weight: 0.9 });

  // 11. SMA20 vs SMA50 (Golden/Death Cross) — high conviction
  const crossSignal: Signal = vote(sma20 > sma50 ? 'BUY' : 'SELL', maWeight * 1.3);
  movingAverages.push({ name: 'SMA Cross (20/50)', value: sma20 - sma50, signal: crossSignal, description: sma20 > sma50 ? 'Golden cross setup' : 'Death cross setup', weight: 1.3 });

  // ══════════════════════════════════════════════════════════════════════════
  // TREND (weighted by trendWeight)
  // ══════════════════════════════════════════════════════════════════════════

  // 12. ADX — strength filter (votes NEUTRAL but its value modulates via regime)
  const adxDesc = adx > 40 ? 'Very strong trend' : adx > 25 ? 'Strong trend' : adx > 20 ? 'Moderate trend' : 'Weak/ranging';
  trend.push({ name: 'ADX(14)', value: adx, signal: 'NEUTRAL', description: adxDesc, weight: 1.0 });
  // ADX doesn't vote buy/sell — it's already captured in regime-based weights

  // 13. Bollinger %B
  let bbSignal: Signal;
  if (percentB < 0) bbSignal = vote('BUY', trendWeight * 1.2);
  else if (percentB > 1) bbSignal = vote('SELL', trendWeight * 1.2);
  else if (percentB >= 0.4 && percentB <= 0.6) { bbSignal = 'NEUTRAL'; vote('NEUTRAL', trendWeight * 0.3); }
  else if (percentB < 0.4) bbSignal = vote('BUY', trendWeight * 0.8);
  else { bbSignal = vote('SELL', trendWeight * 0.8); }
  trend.push({ name: 'Bollinger %B', value: percentB, signal: bbSignal, description: `%B: ${percentB.toFixed(3)}`, weight: 1.2 });

  // 14. OBV trend
  const obv = isNaN(indicators.obv) ? 0 : indicators.obv;
  const obvPrev = isNaN(indicators.obvPrev) ? obv : indicators.obvPrev;
  let obvSignal: Signal;
  if (obv > obvPrev) obvSignal = vote('BUY', trendWeight);
  else if (obv < obvPrev) obvSignal = vote('SELL', trendWeight);
  else { obvSignal = 'NEUTRAL'; vote('NEUTRAL', trendWeight * 0.3); }
  trend.push({ name: 'OBV', value: obv, signal: obvSignal, description: obv > obvPrev ? 'Volume confirming' : obv < obvPrev ? 'Volume diverging' : 'Volume flat', weight: 1.0 });

  // 15. VWAP
  const vwap = isNaN(indicators.vwap) ? price : indicators.vwap;
  const vwapDist = vwap > 0 ? ((price - vwap) / vwap) * 100 : 0;
  let vwapSignal: Signal;
  if (price > vwap) vwapSignal = vote('BUY', trendWeight * 0.9);
  else if (price < vwap) vwapSignal = vote('SELL', trendWeight * 0.9);
  else { vwapSignal = 'NEUTRAL'; vote('NEUTRAL', trendWeight * 0.3); }
  trend.push({ name: 'VWAP', value: vwap, signal: vwapSignal, description: `${vwapDist > 0 ? '+' : ''}${vwapDist.toFixed(2)}% from VWAP`, weight: 0.9 });

  // 16. Supertrend
  let stSignal: Signal;
  if (indicators.supertrend.direction === 'UP') stSignal = vote('BUY', trendWeight * 1.2);
  else stSignal = vote('SELL', trendWeight * 1.2);
  trend.push({ name: 'Supertrend', value: indicators.supertrend.value, signal: stSignal, description: `Trend is ${indicators.supertrend.direction}`, weight: 1.2 });

  // 17. Ichimoku
  let ichiSignal: Signal;
  if (price > indicators.ichimoku.cloudTop) ichiSignal = vote('BUY', trendWeight * 1.3);
  else if (price < indicators.ichimoku.cloudBottom) ichiSignal = vote('SELL', trendWeight * 1.3);
  else { ichiSignal = 'NEUTRAL'; vote('NEUTRAL', trendWeight * 0.5); }
  trend.push({ name: 'Ichimoku', value: indicators.ichimoku.senkouA, signal: ichiSignal, description: `Price ${price > indicators.ichimoku.cloudTop ? 'above' : price < indicators.ichimoku.cloudBottom ? 'below' : 'inside'} cloud`, weight: 1.3 });

  // 18. Parabolic SAR
  let sarSignal: Signal;
  if (price > indicators.parabolicSAR) sarSignal = vote('BUY', trendWeight * 1.0);
  else sarSignal = vote('SELL', trendWeight * 1.0);
  trend.push({ name: 'Parabolic SAR', value: indicators.parabolicSAR, signal: sarSignal, description: `Price ${price > indicators.parabolicSAR ? 'above' : 'below'} SAR`, weight: 1.0 });

  // 19. CVD
  let cvdSignal: Signal;
  if (indicators.cvd > indicators.cvdPrev) cvdSignal = vote('BUY', trendWeight * 1.3);
  else if (indicators.cvd < indicators.cvdPrev) cvdSignal = vote('SELL', trendWeight * 1.3);
  else { cvdSignal = 'NEUTRAL'; vote('NEUTRAL', trendWeight * 0.5); }
  trend.push({ name: 'CVD', value: indicators.cvd, signal: cvdSignal, description: `CVD ${indicators.cvd > indicators.cvdPrev ? 'rising' : indicators.cvd < indicators.cvdPrev ? 'falling' : 'flat'}`, weight: 1.3 });

  // ══════════════════════════════════════════════════════════════════════════
  // SCORING — Weighted (P0 #2)
  // ══════════════════════════════════════════════════════════════════════════
  const totalWeight = buyWeight + sellWeight + neutralWeight;
  let rawScore = 0;
  if (totalWeight > 0) {
    rawScore = ((buyWeight - sellWeight) / totalWeight) * 100;
  }

  // ADX instrument-type multiplier (on top of regime weights)
  let adxMultiplier = 1.0;
  if (iType === 'crypto') {
    if (adx > 20) adxMultiplier = 1.15;
    else if (adx < 15) adxMultiplier = 0.8;
  } else {
    if (adx > 30) adxMultiplier = 1.15;
    else if (adx < 18) adxMultiplier = 0.85;
  }

  const finalScore = Math.max(-100, Math.min(100, rawScore * adxMultiplier));

  // Wider neutral zone — 20 indicators need stronger consensus for actionable signals
  let direction: SignalDirection;
  if (finalScore > 60) direction = 'STRONG_BUY';
  else if (finalScore > 25) direction = 'BUY';
  else if (finalScore > -25) direction = 'NEUTRAL';
  else if (finalScore > -60) direction = 'SELL';
  else direction = 'STRONG_SELL';

  // Confidence — tighter in volatile/ranging regimes
  const confThresholdHigh = regime === 'VOLATILE' || regime === 'RANGING' ? 65 : 55;
  const confThresholdMed  = regime === 'VOLATILE' || regime === 'RANGING' ? 40 : 30;
  let confidence: 'LOW' | 'MEDIUM' | 'HIGH';
  if (Math.abs(finalScore) > confThresholdHigh) confidence = 'HIGH';
  else if (Math.abs(finalScore) > confThresholdMed) confidence = 'MEDIUM';
  else confidence = 'LOW';

  // ══════════════════════════════════════════════════════════════════════════
  // SUMMARY — Rich Analyst Brief (with regime context)
  // ══════════════════════════════════════════════════════════════════════════
  const tfLabel = TIMEFRAME_LABELS[timeframe] || timeframe;
  const bbUpper = isNaN(bb.upper) ? price * 1.02 : bb.upper;
  const bbLower = isNaN(bb.lower) ? price * 0.98 : bb.lower;

  // Headline
  const dirLabel = direction === 'STRONG_BUY' ? 'Strong Bullish'
    : direction === 'BUY' ? 'Bullish'
    : direction === 'NEUTRAL' ? 'Neutral'
    : direction === 'SELL' ? 'Bearish'
    : 'Strong Bearish';

  const regimeLabel = regime === 'TRENDING_UP' ? '📈 Trending Up'
    : regime === 'TRENDING_DOWN' ? '📉 Trending Down'
    : regime === 'RANGING' ? '↔️ Ranging'
    : regime === 'VOLATILE' ? '⚡ Volatile'
    : '💥 Breakout';

  const headline = `${dirLabel} (${confidence} confidence) — ${regimeLabel} regime. ${buyCount} buy vs ${sellCount} sell out of ${buyCount + sellCount + neutralCount} indicators.`;

  // Momentum
  const rsiZone = rsi > rsiOverbought ? `overbought territory (>${rsiOverbought} adaptive threshold) — potential reversal or exhaustion`
    : rsi > rsiSoftHigh ? 'bullish zone with room to run'
    : rsi > rsiSoftLow ? 'neutral — no strong momentum bias'
    : rsi > rsiOversold ? 'approaching oversold — watch for a bounce'
    : `oversold territory (<${rsiOversold} adaptive threshold) — reversal bounce likely`;
  const stochZone = stochK < stochOversold ? 'oversold with potential crossover setup'
    : stochK > stochOverbought ? 'overbought — may pull back'
    : stochK > stochD ? 'bullish crossover — momentum accelerating'
    : 'bearish crossover — momentum fading';
  const mfiZone = mfi < 20 ? 'extreme selling pressure on heavy volume'
    : mfi > 80 ? 'extreme buying pressure — watch for exhaustion'
    : mfi > 50 ? 'positive money flow supporting price'
    : 'negative money flow — smart money exiting';
  const momentum = `RSI(14) at ${rsi.toFixed(1)} sits in ${rsiZone}. Stochastic %K at ${stochK.toFixed(1)} shows ${stochZone}. MFI(14) at ${mfi.toFixed(0)} indicates ${mfiZone}.`;

  // Trend Structure
  let maStructure: string;
  if (price > sma20 && price > sma50 && sma20 > sma50) {
    maStructure = `Price ($${price.toFixed(2)}) above both SMA20 ($${sma20.toFixed(2)}) and SMA50 ($${sma50.toFixed(2)}) with golden cross alignment — textbook uptrend.`;
  } else if (price < sma20 && price < sma50 && sma20 < sma50) {
    maStructure = `Price ($${price.toFixed(2)}) below both SMA20 ($${sma20.toFixed(2)}) and SMA50 ($${sma50.toFixed(2)}) with death cross alignment — clear downtrend.`;
  } else if (price > sma20 && price < sma50) {
    maStructure = `Price ($${price.toFixed(2)}) reclaiming SMA20 ($${sma20.toFixed(2)}) but still below SMA50 ($${sma50.toFixed(2)}) — potential trend reversal forming.`;
  } else if (price < sma20 && price > sma50) {
    maStructure = `Price ($${price.toFixed(2)}) lost SMA20 ($${sma20.toFixed(2)}) but holding SMA50 ($${sma50.toFixed(2)}) support — near-term weakness, longer-term intact.`;
  } else {
    maStructure = `Price ($${price.toFixed(2)}) near SMA20 ($${sma20.toFixed(2)}) and SMA50 ($${sma50.toFixed(2)}) — consolidation zone, breakout pending.`;
  }
  const macdTrend = macdHist > 0 && macdLine > macdSignalLine ? 'MACD bullish with expanding histogram — trend accelerating.'
    : macdHist < 0 && macdLine < macdSignalLine ? 'MACD bearish with negative histogram — selling pressure building.'
    : macdHist > 0 ? 'MACD positive but histogram contracting — momentum slowing.'
    : 'MACD histogram turning — watch for crossover confirmation.';
  const adxTrend = adx > 40 ? `ADX at ${adx.toFixed(0)} signals extremely strong trend — trade with direction, avoid counter-trend.`
    : adx > 25 ? `ADX at ${adx.toFixed(0)} confirms developing trend — directional trades favoured.`
    : adx > 20 ? `ADX at ${adx.toFixed(0)} shows moderate trend — mixed signals possible, use tighter stops.`
    : `ADX at ${adx.toFixed(0)} indicates ranging/choppy — mean-reversion strategies may outperform.`;

  // Volume
  const obvTrend = obv > obvPrev ? 'OBV rising — volume confirming the price move.'
    : obv < obvPrev ? 'OBV declining — volume diverging from price, potential weakness.'
    : 'OBV flat — no volume conviction.';
  const volMfAgree = (obv > obvPrev && mfi > 50) || (obv < obvPrev && mfi < 50);
  const volConf = volMfAgree
    ? `${obvTrend} Money flow aligns — high-conviction signal.`
    : `${obvTrend} Money flow diverges from OBV — trade with caution, signal reliability reduced.`;

  // VWAP
  const vwapLine = vwap > 0 && Math.abs(vwapDist) > 0.01
    ? `VWAP at $${vwap.toFixed(2)} — price ${vwapDist > 0 ? 'above' : 'below'} by ${Math.abs(vwapDist).toFixed(2)}%. ${vwapDist > 0 ? 'Institutional buying pressure.' : 'Institutional selling pressure.'}`
    : '';

  // Key Levels
  const keyLevels = `Bollinger Bands: upper resistance at $${bbUpper.toFixed(2)}, lower support at $${bbLower.toFixed(2)} (bandwidth ${((bbUpper - bbLower) / price * 100).toFixed(1)}%). ATR(14) at ${atrVal.toFixed(2)} — expected ${tfLabel} range of ±$${atrVal.toFixed(2)}.`;

  // Risk / Divergences
  const risks: string[] = [];
  if (rsi > rsiOverbought) risks.push(`RSI overbought (>${rsiOverbought}) — elevated pullback risk`);
  if (rsi < rsiOversold) risks.push(`RSI oversold (<${rsiOversold}) — short squeeze potential`);
  if (divSignal === 'BUY') risks.push('Bullish RSI divergence detected — potential reversal up');
  if (divSignal === 'SELL') risks.push('Bearish RSI divergence detected — potential reversal down');
  if (percentB > 1) risks.push('Price above upper Bollinger Band — overextended');
  if (percentB < 0) risks.push('Price below lower Bollinger Band — oversold extreme');
  if (regime === 'VOLATILE') risks.push('Volatile regime — wider stops recommended, false signals more likely');
  if (regime === 'BREAKOUT') risks.push('Breakout forming — expect sharp directional move, manage risk tightly');
  if (adx < 15 && iType === 'crypto') risks.push('Very low ADX on crypto — expect choppy whipsaws');
  if (!volMfAgree) risks.push('Volume/money flow disagreement — lower signal reliability');
  const riskSection = risks.length > 0 ? `⚠ Risks: ${risks.join('; ')}.` : 'No significant risk flags detected.';

  // Regime context
  const regimeContext = `Market regime: ${regimeLabel}. ${
    regime === 'TRENDING_UP' ? 'Trend-following indicators (MAs, MACD) weighted ×1.4. Oscillator overbought signals suppressed.' :
    regime === 'TRENDING_DOWN' ? 'Trend-following indicators weighted ×1.4. Oscillator oversold signals suppressed.' :
    regime === 'RANGING' ? 'Oscillators (RSI, Stochastic, MFI) weighted ×1.4. MA signals reduced to avoid whipsaws.' :
    regime === 'BREAKOUT' ? 'Trend and breakout signals weighted ×1.5. Watch for directional confirmation.' :
    'All indicator weights reduced due to high volatility. Wider stops and lower position sizes recommended.'
  }`;

  // Trading Bias
  let bias: string;
  if (direction === 'STRONG_BUY') {
    bias = `Strong conviction long on ${tfLabel}. Multiple indicators aligned bullish. Look for pullbacks to SMA20 ($${sma20.toFixed(2)}) for entries. Stop-loss suggestion: $${(price - atrVal * 1.5).toFixed(2)} (1.5× ATR). Target: $${(price + atrVal * 2.5).toFixed(2)} (2.5× ATR).`;
  } else if (direction === 'BUY') {
    bias = `Lean long on ${tfLabel}. Momentum favours buyers but conviction not overwhelming. Consider partial entries near $${sma20.toFixed(2)} with stops below $${(price - atrVal * 1.5).toFixed(2)}.`;
  } else if (direction === 'NEUTRAL') {
    bias = `No clear edge on ${tfLabel}. Indicators are split — stay flat or reduce position size. Wait for a decisive break above $${bbUpper.toFixed(2)} or below $${bbLower.toFixed(2)} for the next directional move.`;
  } else if (direction === 'SELL') {
    bias = `Lean short on ${tfLabel}. Bearish weight building. Consider shorts near SMA20 ($${sma20.toFixed(2)}) resistance with stops above $${(price + atrVal * 1.5).toFixed(2)}.`;
  } else {
    bias = `Strong conviction short on ${tfLabel}. Broad indicator alignment bearish. Stop-loss above $${(price + atrVal * 1.5).toFixed(2)} (1.5× ATR). Target: $${(price - atrVal * 2.5).toFixed(2)} (2.5× ATR).`;
  }

  const summaryParts = [headline, '', momentum, '', maStructure + ' ' + macdTrend + ' ' + adxTrend];
  if (vwapLine) summaryParts.push('', vwapLine);
  summaryParts.push('', volConf, '', keyLevels, '', regimeContext, '', riskSection, '', '📋 ' + bias);
  const summary = summaryParts.join('\n');

  return {
    symbol,
    timeframe,
    timestamp: new Date().toISOString(),
    price,
    direction,
    score: Math.round(finalScore * 100) / 100,
    confidence,
    regime,
    summary,
    oscillators,
    movingAverages,
    trend,
    buyCount,
    sellCount,
    neutralCount,
    totalIndicators: oscillators.length + movingAverages.length + trend.length,
  };
}

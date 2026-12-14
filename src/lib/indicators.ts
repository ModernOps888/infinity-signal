import type { Bar } from './types';

export interface AllIndicators {
  rsi: number;
  macd: { line: number; signal: number; histogram: number };
  bollingerBands: { upper: number; middle: number; lower: number; percentB: number };
  sma20: number;
  sma50: number;
  ema12: number;
  ema26: number;
  atr: number;
  adx: { adx: number; plusDI: number; minusDI: number };
  obv: number;
  obvPrev: number;
  stochastic: { k: number; d: number };
  williamsR: number;
  vwap: number;
  mfi: number;
  rsiPrev: number;  // RSI from 5 bars ago, for divergence detection
  currentPrice: number;
  priceChange: number;
  priceChangePercent: number;
  supertrend: { value: number; direction: 'UP' | 'DOWN' };
  ichimoku: { tenkan: number; kijun: number; senkouA: number; senkouB: number; cloudTop: number; cloudBottom: number };
  cci: number;
  parabolicSAR: number;
  cvd: number;
  cvdPrev: number;
  atrHistory: number[];
  bandwidthHistory: number[];
  swingHigh: { price: number; rsi: number; barsAgo: number } | null;
  swingLow: { price: number; rsi: number; barsAgo: number } | null;
  sma20Slope: number;
  sma50Slope: number;
}

export function SMA(closes: number[], period: number): number[] {
  const result: number[] = new Array(closes.length).fill(NaN);
  let sum = 0;
  for (let i = 0; i < closes.length; i++) {
    sum += closes[i];
    if (i >= period) sum -= closes[i - period];
    if (i >= period - 1) {
      result[i] = sum / period;
    }
  }
  return result;
}

export function EMA(closes: number[], period: number): number[] {
  const result: number[] = new Array(closes.length).fill(NaN);
  if (closes.length < period) return result;

  const k = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += closes[i];
  }
  let ema = sum / period;
  result[period - 1] = ema;

  for (let i = period; i < closes.length; i++) {
    ema = (closes[i] - ema) * k + ema;
    result[i] = ema;
  }
  return result;
}

export function RSI(closes: number[], period: number = 14): number[] {
  const result: number[] = new Array(closes.length).fill(NaN);
  if (closes.length <= period) return result;

  let gainSum = 0;
  let lossSum = 0;

  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff > 0) gainSum += diff;
    else lossSum -= diff;
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  if (avgLoss === 0) {
    result[period] = 100;
  } else {
    const rs = avgGain / avgLoss;
    result[period] = 100 - (100 / (1 + rs));
  }

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    if (avgLoss === 0) {
      result[i] = 100;
    } else {
      const rs = avgGain / avgLoss;
      result[i] = 100 - (100 / (1 + rs));
    }
  }

  return result;
}

export function MACD(closes: number[], fast: number = 12, slow: number = 26, signal: number = 9): { macd: number[], signal: number[], histogram: number[] } {
  const fastEma = EMA(closes, fast);
  const slowEma = EMA(closes, slow);
  
  const macdLine = new Array(closes.length).fill(NaN);
  for (let i = 0; i < closes.length; i++) {
    if (!isNaN(fastEma[i]) && !isNaN(slowEma[i])) {
      macdLine[i] = fastEma[i] - slowEma[i];
    }
  }

  const signalLine = new Array(closes.length).fill(NaN);
  const histogram = new Array(closes.length).fill(NaN);

  const firstValidIndex = macdLine.findIndex(v => !isNaN(v));
  if (firstValidIndex !== -1 && closes.length - firstValidIndex >= signal) {
    const k = 2 / (signal + 1);
    let sum = 0;
    for (let i = firstValidIndex; i < firstValidIndex + signal; i++) {
      sum += macdLine[i];
    }
    let ema = sum / signal;
    signalLine[firstValidIndex + signal - 1] = ema;
    histogram[firstValidIndex + signal - 1] = macdLine[firstValidIndex + signal - 1] - ema;

    for (let i = firstValidIndex + signal; i < closes.length; i++) {
      ema = (macdLine[i] - ema) * k + ema;
      signalLine[i] = ema;
      histogram[i] = macdLine[i] - ema;
    }
  }

  return { macd: macdLine, signal: signalLine, histogram };
}

export function BollingerBands(closes: number[], period: number = 20, stdDev: number = 2): { upper: number[], middle: number[], lower: number[], percentB: number[] } {
  const middle = SMA(closes, period);
  const upper = new Array(closes.length).fill(NaN);
  const lower = new Array(closes.length).fill(NaN);
  const percentB = new Array(closes.length).fill(NaN);

  for (let i = period - 1; i < closes.length; i++) {
    let sum = 0;
    const mean = middle[i];
    for (let j = 0; j < period; j++) {
      const diff = closes[i - j] - mean;
      sum += diff * diff;
    }
    const std = Math.sqrt(sum / period);
    upper[i] = mean + stdDev * std;
    lower[i] = mean - stdDev * std;
    
    if (upper[i] !== lower[i]) {
      percentB[i] = (closes[i] - lower[i]) / (upper[i] - lower[i]);
    } else {
      percentB[i] = 0;
    }
  }

  return { upper, middle, lower, percentB };
}

function getTrueRange(bar: Bar, prevBar: Bar | null): number {
  if (!prevBar) return bar.high - bar.low;
  const hl = bar.high - bar.low;
  const hc = Math.abs(bar.high - prevBar.close);
  const lc = Math.abs(bar.low - prevBar.close);
  return Math.max(hl, hc, lc);
}

export function ATR(bars: Bar[], period: number = 14): number[] {
  const result: number[] = new Array(bars.length).fill(NaN);
  if (bars.length < period) return result;

  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += getTrueRange(bars[i], i > 0 ? bars[i - 1] : null);
  }
  let atr = sum / period;
  result[period - 1] = atr;

  for (let i = period; i < bars.length; i++) {
    const tr = getTrueRange(bars[i], bars[i - 1]);
    atr = (atr * (period - 1) + tr) / period;
    result[i] = atr;
  }

  return result;
}

export function ADX(bars: Bar[], period: number = 14): { adx: number[], plusDI: number[], minusDI: number[] } {
  const adx = new Array(bars.length).fill(NaN);
  const plusDI = new Array(bars.length).fill(NaN);
  const minusDI = new Array(bars.length).fill(NaN);

  if (bars.length <= period) return { adx, plusDI, minusDI };

  let trSum = 0;
  let plusDmSum = 0;
  let minusDmSum = 0;

  for (let i = 1; i <= period; i++) {
    const tr = getTrueRange(bars[i], bars[i - 1]);
    const upMove = bars[i].high - bars[i - 1].high;
    const downMove = bars[i - 1].low - bars[i].low;
    
    let plusDm = 0;
    let minusDm = 0;

    if (upMove > downMove && upMove > 0) plusDm = upMove;
    if (downMove > upMove && downMove > 0) minusDm = downMove;

    trSum += tr;
    plusDmSum += plusDm;
    minusDmSum += minusDm;
  }

  let smoothedTr = trSum;
  let smoothedPlusDm = plusDmSum;
  let smoothedMinusDm = minusDmSum;

  const dxArray = new Array(bars.length).fill(NaN);

  for (let i = period; i < bars.length; i++) {
    if (i > period) {
      const tr = getTrueRange(bars[i], bars[i - 1]);
      const upMove = bars[i].high - bars[i - 1].high;
      const downMove = bars[i - 1].low - bars[i].low;
      
      let plusDm = 0;
      let minusDm = 0;

      if (upMove > downMove && upMove > 0) plusDm = upMove;
      if (downMove > upMove && downMove > 0) minusDm = downMove;

      smoothedTr = smoothedTr - (smoothedTr / period) + tr;
      smoothedPlusDm = smoothedPlusDm - (smoothedPlusDm / period) + plusDm;
      smoothedMinusDm = smoothedMinusDm - (smoothedMinusDm / period) + minusDm;
    }

    let pDI = 0;
    let mDI = 0;
    if (smoothedTr !== 0) {
      pDI = (smoothedPlusDm / smoothedTr) * 100;
      mDI = (smoothedMinusDm / smoothedTr) * 100;
    }
    
    plusDI[i] = pDI;
    minusDI[i] = mDI;

    if (pDI + mDI !== 0) {
      dxArray[i] = Math.abs(pDI - mDI) / (pDI + mDI) * 100;
    } else {
      dxArray[i] = 0;
    }
  }

  let dxSum = 0;
  for (let i = period; i < period + period; i++) {
    if (i < bars.length && !isNaN(dxArray[i])) dxSum += dxArray[i];
  }
  
  if (bars.length >= period * 2) {
    let adxVal = dxSum / period;
    adx[period * 2 - 1] = adxVal;

    for (let i = period * 2; i < bars.length; i++) {
      adxVal = (adxVal * (period - 1) + dxArray[i]) / period;
      adx[i] = adxVal;
    }
  }

  return { adx, plusDI, minusDI };
}

export function OBV(bars: Bar[]): number[] {
  const result: number[] = new Array(bars.length).fill(NaN);
  if (bars.length === 0) return result;

  result[0] = bars[0].volume;
  for (let i = 1; i < bars.length; i++) {
    if (bars[i].close > bars[i - 1].close) {
      result[i] = result[i - 1] + bars[i].volume;
    } else if (bars[i].close < bars[i - 1].close) {
      result[i] = result[i - 1] - bars[i].volume;
    } else {
      result[i] = result[i - 1];
    }
  }
  return result;
}

export function Stochastic(bars: Bar[], kPeriod: number = 14, dPeriod: number = 3): { k: number[], d: number[] } {
  const k = new Array(bars.length).fill(NaN);
  const d = new Array(bars.length).fill(NaN);

  for (let i = kPeriod - 1; i < bars.length; i++) {
    let highestHigh = -Infinity;
    let lowestLow = Infinity;
    for (let j = 0; j < kPeriod; j++) {
      if (bars[i - j].high > highestHigh) highestHigh = bars[i - j].high;
      if (bars[i - j].low < lowestLow) lowestLow = bars[i - j].low;
    }
    
    if (highestHigh !== lowestLow) {
      k[i] = ((bars[i].close - lowestLow) / (highestHigh - lowestLow)) * 100;
    } else {
      k[i] = 0;
    }
  }

  const kSma = SMA(k, dPeriod);
  for (let i = 0; i < bars.length; i++) {
    d[i] = kSma[i];
  }

  return { k, d };
}

export function WilliamsR(bars: Bar[], period: number = 14): number[] {
  const result = new Array(bars.length).fill(NaN);
  for (let i = period - 1; i < bars.length; i++) {
    let highestHigh = -Infinity;
    let lowestLow = Infinity;
    for (let j = 0; j < period; j++) {
      if (bars[i - j].high > highestHigh) highestHigh = bars[i - j].high;
      if (bars[i - j].low < lowestLow) lowestLow = bars[i - j].low;
    }
    
    if (highestHigh !== lowestLow) {
      result[i] = ((highestHigh - bars[i].close) / (highestHigh - lowestLow)) * -100;
    } else {
      result[i] = 0;
    }
  }
  return result;
}

export function CumulativeVWAP(bars: Bar[]): number[] {
  const result = new Array(bars.length).fill(NaN);
  
  let cumulativePriceVolume = 0;
  let cumulativeVolume = 0;

  for (let i = 0; i < bars.length; i++) {
    const typicalPrice = (bars[i].high + bars[i].low + bars[i].close) / 3;
    cumulativePriceVolume += typicalPrice * bars[i].volume;
    cumulativeVolume += bars[i].volume;

    if (cumulativeVolume !== 0) {
      result[i] = cumulativePriceVolume / cumulativeVolume;
    }
  }

  return result;
}

export function MFI(bars: Bar[], period: number = 14): number[] {
  const result = new Array(bars.length).fill(NaN);
  if (bars.length < period + 1) return result;

  for (let i = period; i < bars.length; i++) {
    let positiveFlow = 0;
    let negativeFlow = 0;

    for (let j = i - period + 1; j <= i; j++) {
      const tp = (bars[j].high + bars[j].low + bars[j].close) / 3;
      const prevTp = (bars[j - 1].high + bars[j - 1].low + bars[j - 1].close) / 3;
      const rawMF = tp * bars[j].volume;

      if (tp > prevTp) positiveFlow += rawMF;
      else if (tp < prevTp) negativeFlow += rawMF;
    }

    if (negativeFlow === 0) {
      result[i] = 100;
    } else {
      const mfRatio = positiveFlow / negativeFlow;
      result[i] = 100 - 100 / (1 + mfRatio);
    }
  }

  return result;
}

export function RVWAP(bars: Bar[], period: number = 20): number[] {
  const result = new Array(bars.length).fill(NaN);
  for (let i = period - 1; i < bars.length; i++) {
    let pv = 0, vol = 0;
    for (let j = 0; j < period; j++) {
      const tp = (bars[i - j].high + bars[i - j].low + bars[i - j].close) / 3;
      pv += tp * bars[i - j].volume;
      vol += bars[i - j].volume;
    }
    if (vol > 0) result[i] = pv / vol;
  }
  return result;
}

export function Supertrend(bars: Bar[], period: number = 10, multiplier: number = 3): { value: number[], direction: ('UP'|'DOWN')[] } {
  const atr = ATR(bars, period);
  const upperBand = new Array(bars.length).fill(NaN);
  const lowerBand = new Array(bars.length).fill(NaN);
  const finalUpperBand = new Array(bars.length).fill(NaN);
  const finalLowerBand = new Array(bars.length).fill(NaN);
  const supertrend = new Array(bars.length).fill(NaN);
  const direction: ('UP'|'DOWN')[] = new Array(bars.length).fill('UP');

  let initialized = false;
  for (let i = period - 1; i < bars.length; i++) {
    if (isNaN(atr[i])) continue;
    const hl2 = (bars[i].high + bars[i].low) / 2;
    upperBand[i] = hl2 + multiplier * atr[i];
    lowerBand[i] = hl2 - multiplier * atr[i];

    if (!initialized) {
      finalUpperBand[i] = upperBand[i];
      finalLowerBand[i] = lowerBand[i];
      supertrend[i] = finalUpperBand[i];
      direction[i] = 'DOWN';
      initialized = true;
      continue;
    }

    finalUpperBand[i] = (upperBand[i] < finalUpperBand[i - 1] || bars[i - 1].close > finalUpperBand[i - 1]) ? upperBand[i] : finalUpperBand[i - 1];
    finalLowerBand[i] = (lowerBand[i] > finalLowerBand[i - 1] || bars[i - 1].close < finalLowerBand[i - 1]) ? lowerBand[i] : finalLowerBand[i - 1];

    if (supertrend[i - 1] === finalUpperBand[i - 1] && bars[i].close <= finalUpperBand[i]) {
      supertrend[i] = finalUpperBand[i];
      direction[i] = 'DOWN';
    } else if (supertrend[i - 1] === finalUpperBand[i - 1] && bars[i].close > finalUpperBand[i]) {
      supertrend[i] = finalLowerBand[i];
      direction[i] = 'UP';
    } else if (supertrend[i - 1] === finalLowerBand[i - 1] && bars[i].close >= finalLowerBand[i]) {
      supertrend[i] = finalLowerBand[i];
      direction[i] = 'UP';
    } else if (supertrend[i - 1] === finalLowerBand[i - 1] && bars[i].close < finalLowerBand[i]) {
      supertrend[i] = finalUpperBand[i];
      direction[i] = 'DOWN';
    }
  }

  return { value: supertrend, direction };
}

export function Ichimoku(bars: Bar[]): { tenkan: number[], kijun: number[], senkouA: number[], senkouB: number[] } {
  const tenkan = new Array(bars.length).fill(NaN);
  const kijun = new Array(bars.length).fill(NaN);
  const senkouA = new Array(bars.length).fill(NaN);
  const senkouB = new Array(bars.length).fill(NaN);

  for (let i = 8; i < bars.length; i++) {
    let hh = -Infinity, ll = Infinity;
    for(let j=0; j<9; j++) {
      hh = Math.max(hh, bars[i-j].high);
      ll = Math.min(ll, bars[i-j].low);
    }
    tenkan[i] = (hh + ll) / 2;
  }
  for (let i = 25; i < bars.length; i++) {
    let hh = -Infinity, ll = Infinity;
    for(let j=0; j<26; j++) {
      hh = Math.max(hh, bars[i-j].high);
      ll = Math.min(ll, bars[i-j].low);
    }
    kijun[i] = (hh + ll) / 2;
    senkouA[i] = (tenkan[i] + kijun[i]) / 2;
  }
  for (let i = 51; i < bars.length; i++) {
    let hh = -Infinity, ll = Infinity;
    for(let j=0; j<52; j++) {
      hh = Math.max(hh, bars[i-j].high);
      ll = Math.min(ll, bars[i-j].low);
    }
    senkouB[i] = (hh + ll) / 2;
  }

  return { tenkan, kijun, senkouA, senkouB };
}

export function CCI(bars: Bar[], period: number = 20): number[] {
  const result = new Array(bars.length).fill(NaN);
  const tp = bars.map(b => (b.high + b.low + b.close) / 3);
  const smaTp = SMA(tp, period);

  for (let i = period - 1; i < bars.length; i++) {
    let meanDev = 0;
    for (let j = 0; j < period; j++) {
      meanDev += Math.abs(tp[i - j] - smaTp[i]);
    }
    meanDev /= period;
    if (meanDev === 0) result[i] = 0;
    else result[i] = (tp[i] - smaTp[i]) / (0.015 * meanDev);
  }
  return result;
}

export function ParabolicSAR(bars: Bar[]): number[] {
  const sar = new Array(bars.length).fill(NaN);
  if (bars.length < 2) return sar;
  
  let isUptrend = true;
  let ep = bars[0].high;
  let af = 0.02;
  sar[0] = bars[0].low;
  sar[1] = bars[0].low; // ensure second bar has a value to start with
  
  for (let i = 1; i < bars.length; i++) {
    const prevSar = sar[i-1];
    sar[i] = prevSar + af * (ep - prevSar);

    if (isUptrend) {
      if (bars[i].low < sar[i]) {
        isUptrend = false;
        sar[i] = ep;
        ep = bars[i].low;
        af = 0.02;
      } else {
        if (bars[i].high > ep) {
          ep = bars[i].high;
          af = Math.min(0.20, af + 0.02);
        }
        sar[i] = Math.min(sar[i], bars[i-1].low, i > 1 ? bars[i-2].low : bars[i-1].low);
      }
    } else {
      if (bars[i].high > sar[i]) {
        isUptrend = true;
        sar[i] = ep;
        ep = bars[i].high;
        af = 0.02;
      } else {
        if (bars[i].low < ep) {
          ep = bars[i].low;
          af = Math.min(0.20, af + 0.02);
        }
        sar[i] = Math.max(sar[i], bars[i-1].high, i > 1 ? bars[i-2].high : bars[i-1].high);
      }
    }
  }
  return sar;
}

export function CVD(bars: Bar[]): number[] {
  const result = new Array(bars.length).fill(NaN);
  let cumulative = 0;
  for (let i = 0; i < bars.length; i++) {
    let delta = 0;
    if (bars[i].close > bars[i].open) delta = bars[i].volume;
    else if (bars[i].close < bars[i].open) delta = -bars[i].volume;
    cumulative += delta;
    result[i] = cumulative;
  }
  return result;
}

function findSwingHigh(bars: Bar[], rsi: number[], startIndex: number, lookback: number = 15) {
  for (let i = startIndex - 2; i >= Math.max(2, startIndex - lookback); i--) {
    if (bars[i].high > bars[i-1].high && bars[i].high > bars[i-2].high &&
        bars[i].high > bars[i+1].high && bars[i].high > bars[i+2].high) {
      return { price: bars[i].high, rsi: rsi[i], barsAgo: startIndex - i };
    }
  }
  return null;
}

function findSwingLow(bars: Bar[], rsi: number[], startIndex: number, lookback: number = 15) {
  for (let i = startIndex - 2; i >= Math.max(2, startIndex - lookback); i--) {
    if (bars[i].low < bars[i-1].low && bars[i].low < bars[i-2].low &&
        bars[i].low < bars[i+1].low && bars[i].low < bars[i+2].low) {
      return { price: bars[i].low, rsi: rsi[i], barsAgo: startIndex - i };
    }
  }
  return null;
}

export function computeAllIndicators(bars: Bar[]): AllIndicators {
  if (bars.length === 0) {
    return {
      rsi: NaN,
      macd: { line: NaN, signal: NaN, histogram: NaN },
      bollingerBands: { upper: NaN, middle: NaN, lower: NaN, percentB: NaN },
      sma20: NaN,
      sma50: NaN,
      ema12: NaN,
      ema26: NaN,
      atr: NaN,
      adx: { adx: NaN, plusDI: NaN, minusDI: NaN },
      obv: NaN,
      obvPrev: NaN,
      stochastic: { k: NaN, d: NaN },
      williamsR: NaN,
      vwap: NaN,
      mfi: NaN,
      rsiPrev: NaN,
      currentPrice: NaN,
      priceChange: NaN,
      priceChangePercent: NaN,
      supertrend: { value: NaN, direction: 'UP' },
      ichimoku: { tenkan: NaN, kijun: NaN, senkouA: NaN, senkouB: NaN, cloudTop: NaN, cloudBottom: NaN },
      cci: NaN,
      parabolicSAR: NaN,
      cvd: NaN,
      cvdPrev: NaN,
      atrHistory: [],
      bandwidthHistory: [],
      swingHigh: null,
      swingLow: null,
      sma20Slope: NaN,
      sma50Slope: NaN
    };
  }

  const closes = bars.map(b => b.close);
  const lastIdx = bars.length - 1;

  const rsiArr = RSI(closes, 14);
  const macdObj = MACD(closes, 12, 26, 9);
  const bbObj = BollingerBands(closes, 20, 2);
  const sma20Arr = SMA(closes, 20);
  const sma50Arr = SMA(closes, 50);
  const ema12Arr = EMA(closes, 12);
  const ema26Arr = EMA(closes, 26);
  const atrArr = ATR(bars, 14);
  const adxObj = ADX(bars, 14);
  const obvArr = OBV(bars);
  const stochObj = Stochastic(bars, 14, 3);
  const wRArr = WilliamsR(bars, 14);
  const vwapArr = RVWAP(bars);
  const mfiArr = MFI(bars, 14);
  const supertrendArr = Supertrend(bars, 10, 3);
  const ichimokuObj = Ichimoku(bars);
  const cciArr = CCI(bars, 20);
  const sarArr = ParabolicSAR(bars);
  const cvdArr = CVD(bars);

  const currentPrice = closes[lastIdx];
  let priceChange = NaN;
  let priceChangePercent = NaN;

  if (lastIdx > 0) {
    priceChange = currentPrice - closes[lastIdx - 1];
    if (closes[lastIdx - 1] !== 0) {
      priceChangePercent = (priceChange / closes[lastIdx - 1]) * 100;
    }
  } else {
    priceChange = 0;
    priceChangePercent = 0;
  }

  return {
    rsi: rsiArr[lastIdx],
    macd: {
      line: macdObj.macd[lastIdx],
      signal: macdObj.signal[lastIdx],
      histogram: macdObj.histogram[lastIdx]
    },
    bollingerBands: {
      upper: bbObj.upper[lastIdx],
      middle: bbObj.middle[lastIdx],
      lower: bbObj.lower[lastIdx],
      percentB: bbObj.percentB[lastIdx]
    },
    sma20: sma20Arr[lastIdx],
    sma50: sma50Arr[lastIdx],
    ema12: ema12Arr[lastIdx],
    ema26: ema26Arr[lastIdx],
    atr: atrArr[lastIdx],
    adx: {
      adx: adxObj.adx[lastIdx],
      plusDI: adxObj.plusDI[lastIdx],
      minusDI: adxObj.minusDI[lastIdx]
    },
    obv: obvArr[lastIdx],
    obvPrev: lastIdx > 0 ? obvArr[lastIdx - 1] : NaN,
    stochastic: {
      k: stochObj.k[lastIdx],
      d: stochObj.d[lastIdx]
    },
    williamsR: wRArr[lastIdx],
    vwap: vwapArr[lastIdx],
    mfi: mfiArr[lastIdx],
    rsiPrev: lastIdx >= 5 ? rsiArr[lastIdx - 5] : NaN,
    currentPrice,
    priceChange,
    priceChangePercent,
    supertrend: { value: supertrendArr.value[lastIdx], direction: supertrendArr.direction[lastIdx] },
    ichimoku: { 
      tenkan: ichimokuObj.tenkan[lastIdx], 
      kijun: ichimokuObj.kijun[lastIdx], 
      senkouA: ichimokuObj.senkouA[lastIdx], 
      senkouB: ichimokuObj.senkouB[lastIdx],
      cloudTop: Math.max(ichimokuObj.senkouA[lastIdx], ichimokuObj.senkouB[lastIdx]),
      cloudBottom: Math.min(ichimokuObj.senkouA[lastIdx], ichimokuObj.senkouB[lastIdx])
    },
    cci: cciArr[lastIdx],
    parabolicSAR: sarArr[lastIdx],
    cvd: cvdArr[lastIdx],
    cvdPrev: lastIdx > 0 ? cvdArr[lastIdx - 1] : NaN,
    atrHistory: atrArr.slice(Math.max(0, lastIdx - 99)),
    bandwidthHistory: bbArrBandwidth(bbObj, lastIdx),
    swingHigh: findSwingHigh(bars, rsiArr, lastIdx, 15),
    swingLow: findSwingLow(bars, rsiArr, lastIdx, 15),
    sma20Slope: lastIdx >= 5 ? (sma20Arr[lastIdx] - sma20Arr[lastIdx - 5]) / 5 : NaN,
    sma50Slope: lastIdx >= 5 ? (sma50Arr[lastIdx] - sma50Arr[lastIdx - 5]) / 5 : NaN
  };
}

function bbArrBandwidth(bbObj: { upper: number[]; lower: number[]; middle: number[] }, lastIdx: number) {
  const arr: number[] = [];
  for (let i = Math.max(0, lastIdx - 99); i <= lastIdx; i++) {
    const mid = bbObj.middle[i];
    if (!isNaN(mid) && mid > 0) {
      arr.push((bbObj.upper[i] - bbObj.lower[i]) / mid);
    }
  }
  return arr;
}

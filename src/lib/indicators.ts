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

export function VWAP(bars: Bar[]): number[] {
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
      priceChangePercent: NaN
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
  const vwapArr = VWAP(bars);
  const mfiArr = MFI(bars, 14);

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
    priceChangePercent
  };
}

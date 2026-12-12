<p align="center">
  <h1 align="center">∞ Infinity Signal v2.1</h1>
  <p align="center">
    <strong>Professional-grade multi-indicator trading signal dashboard</strong><br/>
    20 technical indicators · 33 instruments · 7 timeframes · Regime-adaptive weighted scoring
  </p>
</p>

<p align="center">
  <img src="docs/screenshot-dashboard.png" alt="Infinity Signal — Dashboard View" width="900"/>
</p>

<p align="center">
  <img src="docs/screenshot-analysis.png" alt="Infinity Signal — Analysis View" width="900"/>
</p>

<p align="center">
  <a href="#-quick-start">Quick Start</a> ·
  <a href="#-the-20-indicator-engine">Indicators</a> ·
  <a href="#-7-timeframe-analysis">Timeframes</a> ·
  <a href="#-intelligent-scoring-system">Scoring</a> ·
  <a href="#-instruments">Instruments</a> ·
  <a href="#-features">Features</a>
</p>

---

## ✨ What Is This?

Infinity Signal is a **real-time, multi-instrument trading signal dashboard** that analyses 33 financial instruments across **7 timeframes** using a **20-indicator engine** with **intelligent regime-aware weighted scoring**, **structural divergence detection**, and **institutional flow analysis**.

It is **not** an automated trader — it's a **decision support tool** that tells you what the technical indicators are saying, how confident the signal is, and what the market regime looks like, so you can make informed trading decisions.

Built with **Next.js 16**, it runs entirely in your browser with server-side API routes. No database required. No cloud dependencies. Just your Alpaca API key and `npm run dev`.

### What Makes It Different

| Capability | TradingView | TrendSpider | **Infinity Signal** |
|---|---|---|---|
| Regime-adaptive scoring | ❌ Manual | ❌ | ✅ Auto-adjusts weights per regime |
| Percentile-based regime detection | ❌ | ❌ | ✅ Self-calibrating per instrument |
| Structural RSI divergence | ❌ Fixed lookback | Partial | ✅ 15-bar swing detection |
| Institutional flow (CVD) | ❌ | ❌ | ✅ Cumulative Volume Delta |
| Honest backtesting (no look-ahead) | Pine Script | ✅ | ✅ With Sharpe, drawdown, Wilson CI |
| 7-timeframe confluence | Manual | Partial | ✅ Weighted automatic scoring |
| Signal history + export | ❌ | Partial | ✅ Auto-log + CSV + clipboard |
| Self-hosted, zero cloud | ❌ SaaS | ❌ SaaS | ✅ 100% local |

### Version History

- **v2.1** — 7 timeframes (3D/1W/1M), signal history logging, CSV export, copy-to-clipboard
- **v2.0** — 20 indicators (Supertrend, Ichimoku, CCI, SAR, CVD), percentile-based regime detection, honest backtesting, SVG gauge
- **v1.0** — 15 indicators, 4 timeframes, basic scoring

---

## 🚀 Quick Start

### Prerequisites

- **Node.js 18+** — [Download](https://nodejs.org/)
- **Alpaca API Key** (free) — [Sign up here](https://app.alpaca.markets/signup)

> **💡 Paper trading keys work perfectly.** You don't need a funded account. Infinity Signal only reads market data — it never places trades.

### Setup

```bash
# 1. Clone the repository
git clone https://github.com/ModernOps888/infinity-signal.git
cd infinity-signal

# 2. Install dependencies
npm install

# 3. Configure your API keys
cp .env.example .env.local
```

Edit `.env.local` with your Alpaca credentials:

```env
ALPACA_API_KEY=your_alpaca_api_key_here
ALPACA_API_SECRET=your_alpaca_api_secret_here
```

> ⚠️ **Never commit `.env.local`** — it's already in `.gitignore`. Your keys stay on your machine only.

```bash
# 4. Launch
npm run dev
```

Open **http://localhost:3001** and you're live.

### Windows Quick Launch

Double-click `launch-signal.bat` — it starts the server with a 512MB memory cap automatically.

---

## 🧠 The 20-Indicator Engine

Infinity Signal computes **20 technical indicators** from raw OHLCV (Open/High/Low/Close/Volume) price bars fetched via the Alpaca API (500 bars per request). Each indicator votes BUY, SELL, or NEUTRAL, and votes are **weighted by category and market regime** (see [Scoring System](#-intelligent-scoring-system)).

### Oscillators (7 Indicators)

| # | Indicator | What It Measures | Weight | BUY Signal | SELL Signal |
|---|---|---|---|---|---|
| 1 | **RSI(14)** | Momentum strength (0–100) | ×1.2 | Below adaptive oversold threshold | Above adaptive overbought threshold |
| 2 | **Stochastic(14,3)** | Price position in recent range | ×1.0 | %K < 20 with bullish crossover | %K > 80 with bearish crossover |
| 3 | **Williams %R(14)** | Overbought/oversold (-100 to 0) | ×0.8 | Below -80 (oversold) | Above -20 (overbought) |
| 4 | **MACD(12,26,9)** | Trend momentum via EMA convergence | ×1.3 | Line > Signal AND Histogram > 0 | Line < Signal AND Histogram < 0 |
| 5 | **MFI(14)** | Volume-weighted RSI (money flow) | ×1.1 | Below 20 (selling exhaustion) | Above 80 (buying exhaustion) |
| 6 | **RSI Divergence** | Structural swing divergence | ×1.6 | Price lower low + RSI higher low | Price higher high + RSI lower high |
| 7 | **CCI(20)** | Statistical deviation from mean | ×0.9 | Below -100 (oversold) | Above +100 (overbought) |

<details>
<summary><strong>📐 How Each Oscillator Works (click to expand)</strong></summary>

#### RSI(14)
```
RS  = Average Gain over 14 periods / Average Loss over 14 periods
RSI = 100 - (100 / (1 + RS))
```
**Adaptive thresholds** (unique to Infinity Signal): Traditional 30/70 zones shift based on regime:
- 📈 **Trending Up**: 40/80 (RSI 65 in an uptrend = still bullish)
- 📉 **Trending Down**: 25/60 (RSI 35 in a downtrend = still bearish)
- ↔️ **Ranging**: Standard 30/70

#### Stochastic(14,3)
```
%K = ((Close - Lowest Low) / (Highest High - Lowest Low)) × 100
%D = 3-period SMA of %K
```

#### MACD(12,26,9)
```
MACD Line   = EMA(12) - EMA(26)
Signal Line = EMA(9) of MACD Line
Histogram   = MACD Line - Signal Line
```

#### MFI(14)
```
Typical Price = (High + Low + Close) / 3
Money Flow    = Typical Price × Volume
MFI           = 100 - (100 / (1 + Money Ratio))
```

#### RSI Divergence (v2.0 — Structural Swing Detection)
Scans the last 15 bars for **structural swing points** (bars where the low is lower than the 2 bars on each side, or high is higher than the 2 bars on each side). Compares RSI at those pivot points to current RSI:
- **Bullish divergence**: Price made a lower low, but RSI made a higher low → selling pressure weakening
- **Bearish divergence**: Price made a higher high, but RSI made a lower high → buying pressure weakening

This receives **1.6× weight** — the highest in the engine.

#### CCI(20)
```
Typical Price  = (High + Low + Close) / 3
CCI = (TP - SMA(TP, 20)) / (0.015 × Mean Deviation)
Mean Deviation = average(|TP[i] - SMA(TP)|) over 20 bars
```
Unlike RSI, CCI is **unbounded** — extreme readings (±200+) indicate very strong moves.

</details>

---

### Moving Averages (5 Indicators)

| # | Indicator | What It Measures | Weight | BUY Signal | SELL Signal |
|---|---|---|---|---|---|
| 8 | **SMA(20)** | Short-term trend | ×1.0 | Price above SMA20 | Price below SMA20 |
| 9 | **SMA(50)** | Medium-term trend | ×1.1 | Price above SMA50 | Price below SMA50 |
| 10 | **EMA(12)** | Fast exponential MA | ×0.9 | Price above EMA12 | Price below EMA12 |
| 11 | **EMA(26)** | Slow exponential MA | ×0.9 | Price above EMA26 | Price below EMA26 |
| 12 | **SMA Cross (20/50)** | Golden / death cross | ×1.3 | SMA20 > SMA50 | SMA20 < SMA50 |

<details>
<summary><strong>📐 How Moving Averages Work (click to expand)</strong></summary>

```
SMA(20) = Sum of last 20 closing prices / 20
EMA     = (Close × k) + (Previous EMA × (1 - k)),  k = 2 / (period + 1)
```

The **SMA Cross (20/50)** (golden cross / death cross) is one of the most widely followed trend signals in finance. In v2.0, MA alignment (SMA20 > SMA50 AND positive slope) is also used for regime detection.

</details>

---

### Trend & Volume (8 Indicators)

| # | Indicator | What It Measures | Weight | Signal |
|---|---|---|---|---|
| 13 | **ADX(14)** | Trend strength (0–100) | — | Regime classifier (doesn't vote) |
| 14 | **Bollinger %B** | Price position in bands | ×1.2 | BUY < 0 (below lower band) |
| 15 | **OBV** | On-Balance Volume flow | ×1.0 | Rising = BUY |
| 16 | **RVWAP(20)** | Rolling Volume Weighted Avg Price | ×0.9 | Price > RVWAP = BUY |
| 17 | **Supertrend(10,3)** | ATR-based dynamic support/resistance | ×1.2 | Direction UP = BUY |
| 18 | **Ichimoku Cloud** | Multi-layered trend & regime | ×1.3 | Above cloud = BUY |
| 19 | **Parabolic SAR** | Momentum exhaustion & reversals | ×1.0 | Price > SAR = BUY |
| 20 | **CVD** | Cumulative Volume Delta | ×1.3 | Rising = BUY (institutional buying) |

<details>
<summary><strong>📐 How Each Trend Indicator Works (click to expand)</strong></summary>

#### ADX(14) — Regime Classifier
```
+DI = (Smoothed +DM / ATR) × 100
-DI = (Smoothed -DM / ATR) × 100
DX  = |+DI - -DI| / (+DI + -DI) × 100
ADX = 14-period smoothed average of DX
```
| ADX Value | Interpretation |
|---|---|
| < 20 | Weak/no trend (ranging market) |
| 20–25 | Moderate trend forming |
| 25–40 | Strong trend |
| > 40 | Extremely strong trend |

#### Supertrend(10,3)
```
HL2 = (High + Low) / 2
Upper Band = HL2 + 3 × ATR(10)
Lower Band = HL2 - 3 × ATR(10)
Direction flips when price crosses the band
```
Provides **dynamic support/resistance** that widens in volatile markets and tightens in calm ones.

#### Ichimoku Cloud
```
Tenkan-sen    = (9-period High + 9-period Low) / 2
Kijun-sen     = (26-period High + 26-period Low) / 2
Senkou Span A = (Tenkan + Kijun) / 2
Senkou Span B = (52-period High + 52-period Low) / 2
Cloud         = area between Senkou A and Senkou B
```
Price above cloud = uptrend, below = downtrend, inside = ranging. The **gold standard** for multi-layered regime detection.

#### CVD (Cumulative Volume Delta)
```
If Close > Open: delta = +Volume (buying pressure)
If Close < Open: delta = -Volume (selling pressure)
CVD = cumulative sum of deltas
```
Inspired by institutional order flow analysis:
- **Rising CVD + rising price** = genuine buying (high conviction)
- **Falling CVD + rising price** = hollow rally (hidden selling pressure)

#### Rolling VWAP(20)
```
RVWAP = Sum(Typical Price × Volume, 20 bars) / Sum(Volume, 20 bars)
```
v2.0 replaced cumulative VWAP (dependent on data length) with a **20-period rolling window** for stable, meaningful values.

#### Parabolic SAR
Standard implementation: acceleration factor starts at 0.02, increments by 0.02, max 0.20. Flips direction when price crosses the SAR level — used for detecting momentum exhaustion.

#### Bollinger Bands / %B
```
Middle Band = SMA(20)
Upper Band  = SMA(20) + 2 × StdDev(20)
Lower Band  = SMA(20) - 2 × StdDev(20)
%B          = (Price - Lower) / (Upper - Lower)
```

#### OBV (On-Balance Volume)
```
If Close > Previous Close: OBV = Previous OBV + Volume
If Close < Previous Close: OBV = Previous OBV - Volume
```

</details>

---

## 📅 7-Timeframe Analysis

Infinity Signal analyses every instrument across **7 timeframes simultaneously** and computes a **weighted confluence score**:

| Timeframe | Label | Weight | Use Case |
|---|---|---|---|
| 15 Min | 15m | 5% | Scalping / noise detection |
| 1 Hour | 1h | 10% | Intraday direction |
| 4 Hour | 4h | 15% | Swing setup confirmation |
| **1 Day** | **1D** | **25%** | **Primary trend — highest weight** |
| 3 Day | 3D | 15% | Swing smoothing (aggregated from daily) |
| **1 Week** | **1W** | **20%** | **Institutional swing — second highest** |
| 1 Month | 1M | 10% | Position / macro view |

### How Confluence Works

```
Master Score = Σ (timeframe score × timeframe weight) / Σ weights
```

When **3+ timeframes agree** on direction, confluence is labeled **STRONG**. When 2 agree, **MODERATE**. This eliminates false signals that appear on only one timeframe.

### 3-Day Bar Aggregation

Alpaca doesn't natively support 3-day bars. Infinity Signal fetches daily bars and **aggregates every 3** with proper OHLCV rules:
- Open = first bar's open
- High = max of all 3 highs
- Low = min of all 3 lows
- Close = last bar's close
- Volume = sum of all 3 volumes

---

## ⚡ Intelligent Scoring System

### Market Regime Detection (Percentile-Based)

Before scoring, the engine classifies the market into **5 regimes** using **dynamic percentile thresholds**. Instead of hardcoded values, it computes where current ATR and Bollinger bandwidth sit relative to their **last 100 readings**:

| Regime | Detection | Effect on Scoring |
|---|---|---|
| 📈 **Trending Up** | ADX > 25, Price > SMA50, SMA20 > SMA50, SMA50 slope > 0 | MAs ×1.4, Oscillators ×0.7 |
| 📉 **Trending Down** | ADX > 25, Price < SMA50, SMA20 < SMA50, SMA50 slope < 0 | MAs ×1.4, Oscillators ×0.7 |
| ↔️ **Ranging** | Default (no strong trend detected) | Oscillators ×1.4, MAs ×0.7 |
| ⚡ **Volatile** | ATR in top 10th percentile | All ×0.8, stricter confidence |
| 💥 **Breakout** | Bandwidth in bottom 10th percentile AND ADX > 20 | Trend ×1.5, MAs ×1.3 |

**Why percentile-based matters**: A 4% ATR is normal for crypto but extreme for SPY. Percentile ranking auto-calibrates per instrument — no manual threshold tuning needed.

### Weighted Voting

```
Score = ((BuyWeight - SellWeight) / TotalWeight) × 100 × ADX_Multiplier
```

### Confidence & Thresholds

| Score Range | Direction | Meaning |
|---|---|---|
| ±60+ | **STRONG BUY/SELL** | Overwhelming indicator alignment |
| ±25–60 | **BUY/SELL** | Clear directional consensus |
| -25 to +25 | **NEUTRAL** | No clear edge — stay flat |

In **Volatile/Ranging** regimes, confidence thresholds tighten further to prevent false signals.

---

## 📊 Instruments

33 instruments across 7 categories:

| Category | Instruments |
|---|---|
| **Index ETFs** | SPY, QQQ, IWM, DIA, NVDA |
| **Fixed Income** | TLT, IEF, HYG, LQD, TIP |
| **Commodities & Energy** | GLD, SLV, USO, XLE, XOP, DBC |
| **Tech & Growth** | AAPL, MSFT, TSLA, AMD, META |
| **Dollar & Forex** | UUP |
| **Thematic & Global** | EEM, ARKK, GDX, GDXJ, VXX |
| **Crypto** | BTC, ETH, SOL, XRP, ADA, DOGE, AVAX, LINK, DOT, MATIC |

---

## 🎯 Features

### Dashboard
- **Real-time pricing** with 30-second auto-refresh
- **Sparkline charts** showing 20-day price trends
- **Animated SVG score gauge** with sweep needle and confidence ring
- **Regime-colored badges** with animated gradient backgrounds
- **Buy/Sell/Neutral signal bar** with indicator counts
- **Keyboard navigation**: ↑↓ browse instruments, `S` scan all, `1`–`7` switch timeframes

### 7-Timeframe Analysis Panel
- **7 timeframe cards** (15m → 1M) with live scores, regime icons, and signal bars
- **Weighted confluence score** with STRONG/MODERATE/WEAK labels
- **Instant switching** — click any TF card to load that analysis

### 20-Indicator Breakdown
- **Grouped display**: Oscillators, Moving Averages, Trend & Volume
- **Indicator weight badges** (★★★ / ★★ / ★) showing importance tier
- **Signal counts per group** (e.g., "OSCILLATORS: 4 Buy / 1 Sell / 2 Neutral")
- **CVD flow highlighting** — green for institutional buying, red for selling pressure
- **Rich analyst summary** with momentum, trend, VWAP, volume, key levels, and risk sections

### Signal Backtesting (Honest)
- **No look-ahead bias** — stop-loss checked before take-profit
- **0.1% slippage** modeled on all entries
- **Confidence filter** — only MEDIUM/HIGH signals tested
- **Sharpe Ratio** — risk-adjusted return metric
- **Max Drawdown** — largest peak-to-trough equity decline
- **Profit Factor** — gross wins / gross losses
- **95% Wilson Confidence Interval** on hit rates
- **Grade system**: A+ (60%+) to D (<35%)

### Signal History & Export
- **Auto-logging** — every MEDIUM/HIGH confidence signal is logged with timestamp, price, regime
- **Signal history panel** — last 10 signals per instrument with age tracking
- **CSV export** — download all 20 indicator values + metadata in one click
- **Copy summary** — clipboard-ready signal text for sharing
- **5-minute dedup** — prevents duplicate entries for the same signal
- **2000-record cap** with automatic trimming

### Scan All Heatmap
- **One-click scan** of all 33 instruments
- **Regime badges** on each instrument in the scan grid
- **Batched requests** (4 at a time with 300ms gaps) to respect rate limits
- **Color-coded signal grid** for instant visual overview

### Performance
- **512MB memory cap** to prevent runaway memory usage
- **Stagger-loaded sparklines** with index-based delays
- **SWR deduplication** with 15–60 second windows
- **500-bar data window** (stocks), 300-bar (crypto) for accurate indicator computation

---

## 🏗️ Architecture

```
infinity-signal/
├── src/
│   ├── app/
│   │   ├── page.tsx              # Dashboard UI (glassmorphism, gauge, heatmap)
│   │   ├── globals.css           # Design system (animations, glass effects)
│   │   └── api/
│   │       ├── analysis/route.ts # → indicators.ts → predictions.ts → JSON
│   │       ├── backtest/route.ts # Rolling signal verification + risk metrics
│   │       ├── bars/route.ts     # OHLCV price bar data (stocks + crypto)
│   │       ├── quote/route.ts    # Latest price + change
│   │       ├── search/route.ts   # Instrument search
│   │       └── signals/route.ts  # Signal history logging (GET/POST)
│   ├── hooks/
│   │   ├── useAnalysis.ts        # SWR hook for analysis (120s refresh)
│   │   └── useQuote.ts           # SWR hook for quotes (30s refresh)
│   └── lib/
│       ├── alpaca.ts             # Alpaca API client + 3Day bar aggregation
│       ├── indicators.ts         # 20 technical indicator calculations
│       ├── predictions.ts        # Regime detection, weighted scoring, summaries
│       ├── backtest.ts           # Rolling backtest with Sharpe, drawdown, CI
│       └── types.ts              # TypeScript types, 7 timeframes, 33 instruments
├── data/                         # Signal history (gitignored, local only)
├── docs/                         # Screenshots for README
├── .env.example                  # API key template (copy to .env.local)
├── launch-signal.bat             # Windows one-click launcher
└── package.json
```

### Data Flow

```
Alpaca API (500 OHLCV bars per timeframe)
    ↓
indicators.ts (compute 20 indicators from raw bars)
    ↓
predictions.ts (percentile regime detection → weight votes → score → summary)
    ↓
/api/analysis (JSON response)     →  /api/signals (auto-log to disk)
    ↓
useAnalysis hook (SWR, 120s refresh)
    ↓
Dashboard UI (7-TF confluence, gauge, indicator breakdown, regime badges)
```

---

## 🔐 Security

- **API keys are never committed** — `.env*` is in `.gitignore`
- **Keys only used server-side** — Next.js API routes run on the server, never exposed to the browser
- **Signal history is local** — `data/` is gitignored, nothing leaves your machine
- **Paper trading keys recommended** — Infinity Signal only reads data, never places trades
- **No analytics, no telemetry** — everything runs locally

---

## ⚠️ Disclaimer

Infinity Signal is a **technical analysis tool for educational and informational purposes only**. It is not financial advice. Trading involves risk, and past indicator performance does not guarantee future results. Always do your own research and consult a qualified financial advisor before making trading decisions.

The backtesting metrics (hit rate, Sharpe ratio, etc.) are computed on historical data and do not predict future performance. Backtest results include 0.1% slippage and pessimistic stop evaluation, but real-world trading involves additional costs (commissions, spread, market impact) not modeled here.

---

## 📄 License

MIT — see [LICENSE](LICENSE) for details.

---

<p align="center">
  Built with ❤️ by <a href="https://github.com/ModernOps888">ModernOps888</a>
</p>
---

## Live Interactive Dashboard

- **Launch Infinity Signal v2.1 Live in Browser (Free, No Sign-Up):** [https://infinitytechstack.uk/infinity-signal](https://infinitytechstack.uk/infinity-signal)
- **Full Infinity Tech Stack Ecosystem:** [https://infinitytechstack.uk](https://infinitytechstack.uk)

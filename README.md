<p align="center">
  <h1 align="center">∞ Infinity Signal</h1>
  <p align="center">
    <strong>Professional-grade multi-indicator trading signal dashboard</strong><br/>
    15 technical indicators · 33 instruments · 4 timeframes · AI-weighted scoring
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
  <a href="#-the-15-indicator-engine">Indicators</a> ·
  <a href="#-intelligent-scoring-system">Scoring</a> ·
  <a href="#-instruments">Instruments</a> ·
  <a href="#-features">Features</a>
</p>

---

## ✨ What Is This?

Infinity Signal is a **real-time, multi-instrument trading signal dashboard** that analyses 33 financial instruments across 4 timeframes using a 15-indicator engine with **intelligent regime-aware weighted scoring**.

It is **not** an automated trader — it's a **decision support tool** that tells you what the technical indicators are saying, how confident the signal is, and what the market regime looks like, so you can make informed trading decisions.

Built with **Next.js 16**, it runs entirely in your browser with server-side API routes. No database required. No cloud dependencies. Just your Alpaca API key and `npm run dev`.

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

## 🧠 The 15-Indicator Engine

Infinity Signal computes **15 technical indicators** from raw OHLCV (Open/High/Low/Close/Volume) price bars. Each indicator votes BUY, SELL, or NEUTRAL, and votes are **weighted by category and market regime** (see [Scoring System](#-intelligent-scoring-system)).

### Oscillators (6 Indicators)

| # | Indicator | What It Measures | BUY Signal | SELL Signal |
|---|---|---|---|---|
| 1 | **RSI(14)** | Momentum strength (0–100) | Below adaptive oversold threshold | Above adaptive overbought threshold |
| 2 | **Stochastic(14,3)** | Price position relative to recent range | %K < 20 with bullish crossover (%K > %D) | %K > 80 with bearish crossover (%K < %D) |
| 3 | **Williams %R(14)** | Overbought/oversold oscillator (-100 to 0) | Below -80 (oversold) | Above -20 (overbought) |
| 4 | **MACD(12,26,9)** | Trend momentum via EMA convergence/divergence | Line > Signal AND Histogram > 0 | Line < Signal AND Histogram < 0 |
| 5 | **MFI(14)** | Volume-weighted RSI (money flow) | Below 20 (extreme selling exhaustion) | Above 80 (extreme buying exhaustion) |
| 6 | **RSI Divergence** | Price vs. RSI disagreement (reversal detector) | Price lower but RSI higher (bullish divergence) | Price higher but RSI lower (bearish divergence) |

#### How RSI(14) Works
RSI (Relative Strength Index) measures the speed and magnitude of price changes over 14 periods. It oscillates between 0 and 100.

```
RSI = 100 - (100 / (1 + RS))
RS  = Average Gain over 14 periods / Average Loss over 14 periods
```

**Adaptive thresholds** (unique to Infinity Signal): The traditional 30/70 zones shift based on the detected market regime:
- 📈 **Trending Up**: Zones shift to 40/80 (RSI 65 in an uptrend = still bullish, not "near overbought")
- 📉 **Trending Down**: Zones shift to 25/60 (RSI 35 in a downtrend = still bearish)
- ↔️ **Ranging**: Standard 30/70

#### How Stochastic(14,3) Works
Measures where the current close sits relative to the high-low range over the last 14 periods.

```
%K = ((Close - Lowest Low) / (Highest High - Lowest Low)) × 100
%D = 3-period SMA of %K
```

A crossover of %K above %D in oversold territory is a classic buy signal.

#### How MACD(12,26,9) Works
The MACD (Moving Average Convergence Divergence) tracks the relationship between two EMAs.

```
MACD Line    = EMA(12) - EMA(26)
Signal Line  = EMA(9) of MACD Line
Histogram    = MACD Line - Signal Line
```

When the MACD line crosses above the signal line with a positive histogram, it indicates bullish momentum acceleration.

#### How MFI(14) Works
MFI is a volume-weighted RSI. It incorporates trading volume to gauge whether money is flowing into or out of a security.

```
Typical Price = (High + Low + Close) / 3
Money Flow    = Typical Price × Volume
MFI           = 100 - (100 / (1 + Money Ratio))
```

Values below 20 indicate institutional selling exhaustion; above 80 indicates buying exhaustion.

#### How RSI Divergence Works
Compares the current RSI with the RSI from 5 bars ago against the corresponding price movement.

- **Bullish divergence**: Price made a lower low, but RSI made a higher low → selling pressure weakening → reversal likely
- **Bearish divergence**: Price made a higher high, but RSI made a lower high → buying pressure weakening → reversal likely

This is one of the **highest-conviction signals** in the engine and receives **1.6× weight**.

---

### Moving Averages (5 Indicators)

| # | Indicator | What It Measures | BUY Signal | SELL Signal |
|---|---|---|---|---|
| 7 | **SMA(20)** | 20-period simple moving average (short-term trend) | Price above SMA20 | Price below SMA20 |
| 8 | **SMA(50)** | 50-period simple moving average (medium-term trend) | Price above SMA50 | Price below SMA50 |
| 9 | **EMA(12)** | 12-period exponential moving average (fast) | Price above EMA12 | Price below EMA12 |
| 10 | **EMA(26)** | 26-period exponential moving average (slow) | Price above EMA26 | Price below EMA26 |
| 11 | **SMA Cross (20/50)** | Golden cross / death cross | SMA20 > SMA50 (golden cross) | SMA20 < SMA50 (death cross) |

#### How SMA Works
```
SMA(20) = Sum of last 20 closing prices / 20
```

Price above the SMA suggests the asset is in an uptrend relative to that timeframe. The **SMA Cross (20/50)** — where the fast SMA crosses above/below the slow SMA — is one of the most widely followed trend signals in finance and receives **1.3× weight**.

#### How EMA Works
```
EMA = (Close × k) + (Previous EMA × (1 - k))
k   = 2 / (period + 1)
```

EMAs weight recent prices more heavily, making them more responsive to new price action than SMAs.

---

### Trend & Volume (4 Indicators)

| # | Indicator | What It Measures | Role in Scoring |
|---|---|---|---|
| 12 | **ADX(14)** | Trend strength (0–100) | Doesn't vote — acts as a **regime classifier** and **score multiplier** |
| 13 | **Bollinger %B** | Price position within Bollinger Bands | BUY when %B < 0 (below lower band); SELL when %B > 1 (above upper band) |
| 14 | **OBV** | On-Balance Volume (cumulative volume flow) | BUY when OBV rising; SELL when OBV declining |
| 15 | **VWAP** | Volume Weighted Average Price | BUY when price > VWAP (institutional buying); SELL when price < VWAP |

#### How ADX(14) Works
The Average Directional Index measures trend **strength**, not direction.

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

ADX is the primary input for **Market Regime Detection**.

#### How Bollinger Bands Work
```
Middle Band = SMA(20)
Upper Band  = SMA(20) + 2 × StdDev(20)
Lower Band  = SMA(20) - 2 × StdDev(20)
%B          = (Price - Lower) / (Upper - Lower)
```

%B below 0 means price has broken below the lower band (oversold extreme). %B above 1 means price has broken above the upper band (overextended).

#### How OBV Works
```
If Close > Previous Close: OBV = Previous OBV + Volume
If Close < Previous Close: OBV = Previous OBV - Volume
If Close = Previous Close: OBV = Previous OBV
```

Rising OBV with rising price = volume confirms the move (high conviction). Falling OBV with rising price = potential weakness.

#### How VWAP Works
```
VWAP = Cumulative(Typical Price × Volume) / Cumulative(Volume)
```

VWAP represents the average price weighted by volume — it's where institutional traders benchmark execution. Price above VWAP = net buying pressure; below = net selling pressure.

---

## ⚡ Intelligent Scoring System

### Market Regime Detection

Before scoring any indicators, the engine classifies the current market into one of 5 regimes:

| Regime | Detection | Effect on Scoring |
|---|---|---|
| 📈 **Trending Up** | ADX > 25, Price > SMA50 | MAs ×1.4, Oscillators ×0.7 |
| 📉 **Trending Down** | ADX > 25, Price < SMA50 | MAs ×1.4, Oscillators ×0.7 |
| ↔️ **Ranging** | ADX < 20 | Oscillators ×1.4, MAs ×0.7 |
| ⚡ **Volatile** | Wide BB bandwidth or high ATR/price | All ×0.8, stricter confidence |
| 💥 **Breakout** | ADX 20–35 + tight BB squeeze | Trend ×1.5, MAs ×1.3 |

**Why this matters**: RSI showing "overbought" in a strong uptrend is not a sell signal — it's just confirmation of strength. By detecting the regime first, the engine knows which indicators to trust.

### Weighted Voting

Each indicator's vote is **weighted** rather than counted equally:

```
Score = ((BuyWeight - SellWeight) / TotalWeight) × 100 × ADX_Multiplier
```

| Signal | Weight Modifier | Rationale |
|---|---|---|
| RSI Divergence | ×1.6 | Highest-conviction reversal signal |
| MACD | ×1.3 | Proven reliability across all market types |
| SMA Cross (Golden/Death) | ×1.3 | High-impact, widely followed signal |
| SMA(50) | ×1.1 | Longer-term = more reliable |
| Williams %R | ×0.8 | Lower standalone reliability |
| Neutral votes | ×0.2–0.5 | Prevents neutrals from diluting real signals |

### Confidence Levels

| Score Range | Label | Meaning |
|---|---|---|
| ±60+ | **HIGH** | Strong indicator alignment — high conviction |
| ±30–60 | **MEDIUM** | Moderate consensus — some disagreement |
| 0–30 | **LOW** | Indicators split — no clear edge |

In **Volatile** regime, thresholds tighten to ±70 (HIGH) and ±40 (MEDIUM).

### Multi-Timeframe Confluence

Infinity Signal analyses each instrument across 4 timeframes simultaneously and computes a **weighted master score**:

| Timeframe | Weight | Rationale |
|---|---|---|
| 1 Day | 40% | Dominant trend — highest weight |
| 4 Hour | 30% | Swing trend |
| 1 Hour | 20% | Intraday direction |
| 15 Min | 10% | Noise-prone, lowest weight |

When 3+ timeframes agree on direction, the confluence label shows **STRONG**. This eliminates false signals that appear on only one timeframe.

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
- **Sparkline charts** (lazy-loaded) showing 20-day price trends
- **Semi-circular gauge** with animated needle showing signal strength
- **Buy/Sell/Neutral signal bar** with indicator counts
- **Keyboard navigation**: ↑↓ browse instruments, S scan all, 1–4 switch timeframes

### Analysis
- **15-indicator breakdown** grouped by Oscillators, Moving Averages, and Trend
- **Rich analyst summary** with 7 sections: Headline, Momentum, Trend Structure, VWAP, Volume, Key Levels, Risks, and Trading Bias
- **ATR-based stop-loss and target suggestions** in the trading bias section
- **Signal backtest verification** with hit rate, expected value, and confidence grades (A+ to D)

### Scan All
- **One-click heatmap scan** of all 33 instruments
- **Batched requests** (4 at a time with 300ms gaps) to respect rate limits
- **Color-coded signal grid** for instant visual overview

### Performance
- **512MB memory cap** to prevent runaway memory usage
- **Lazy-loaded sparklines** using IntersectionObserver
- **SWR deduplication** with 15–60 second windows
- **Error retry limits** (max 2 retries with 10–15s backoff)

---

## 🏗️ Architecture

```
infinity-signal/
├── src/
│   ├── app/
│   │   ├── page.tsx              # Dashboard UI (glassmorphism, gauge, heatmap)
│   │   ├── globals.css           # Design system (animations, glass utilities)
│   │   └── api/
│   │       ├── analysis/route.ts # → indicators.ts → predictions.ts → JSON
│   │       ├── backtest/route.ts # Rolling signal verification
│   │       ├── bars/route.ts     # OHLCV price bar data
│   │       ├── quote/route.ts    # Latest price + change
│   │       └── search/route.ts   # Instrument search
│   ├── hooks/
│   │   ├── useAnalysis.ts        # SWR hook for analysis (120s refresh)
│   │   └── useQuote.ts           # SWR hook for quotes (30s refresh)
│   └── lib/
│       ├── alpaca.ts             # Alpaca API client (bars, crypto bars)
│       ├── indicators.ts         # 15 technical indicator calculations
│       ├── predictions.ts        # Regime detection, weighted scoring, summaries
│       └── types.ts              # TypeScript types, watchlist, 33 instruments
├── .env.example                  # API key template (copy to .env.local)
├── launch-signal.bat             # Windows one-click launcher
└── package.json
```

### Data Flow

```
Alpaca API (OHLCV bars)
    → indicators.ts (compute 15 indicators from raw bars)
    → predictions.ts (detect regime → weight votes → score → generate summary)
    → /api/analysis (JSON response)
    → useAnalysis hook (SWR with 120s refresh)
    → Dashboard UI (gauge, breakdown, summary, heatmap)
```

---

## 🔐 Security

- **API keys are never committed** — `.env*` is in `.gitignore`
- **Keys only used server-side** — Next.js API routes run on the server, never exposed to the browser
- **Paper trading keys recommended** — Infinity Signal only reads data, never places trades
- **No analytics, no telemetry** — everything runs locally on your machine

---

## ⚠️ Disclaimer

Infinity Signal is a **technical analysis tool for educational and informational purposes only**. It is not financial advice. Trading involves risk, and past indicator performance does not guarantee future results. Always do your own research and consult a qualified financial advisor before making trading decisions.

---

## 📄 License

MIT — see [LICENSE](LICENSE) for details.

---

<p align="center">
  Built with ❤️ by <a href="https://github.com/ModernOps888">ModernOps888</a>
</p>

<p align="center">
  <h1 align="center">∞ Infinity Signal v2.0</h1>
  <p align="center">
    <strong>Professional-grade multi-indicator trading signal dashboard</strong><br/>
    20 technical indicators · 33 instruments · 4 timeframes · Regime-adaptive weighted scoring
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
  <a href="#-intelligent-scoring-system">Scoring</a> ·
  <a href="#-instruments">Instruments</a> ·
  <a href="#-features">Features</a>
</p>

---

## ✨ What Is This?

Infinity Signal is a **real-time, multi-instrument trading signal dashboard** that analyses 33 financial instruments across 4 timeframes using a **20-indicator engine** with **intelligent regime-aware weighted scoring**, **structural divergence detection**, and **institutional flow analysis**.

It is **not** an automated trader — it's a **decision support tool** that tells you what the technical indicators are saying, how confident the signal is, and what the market regime looks like, so you can make informed trading decisions.

Built with **Next.js 16**, it runs entirely in your browser with server-side API routes. No database required. No cloud dependencies. Just your Alpaca API key and `npm run dev`.

### v2.0 Highlights
- **20 indicators** (up from 15) — added Supertrend, Ichimoku Cloud, CCI, Parabolic SAR, and CVD
- **Dynamic regime detection** using percentile-based thresholds (self-calibrating per instrument)
- **Structural RSI divergence** — scans 15-bar swing points instead of fixed lookback
- **Institutional flow analysis** via Cumulative Volume Delta (CVD)
- **Honest backtesting** — look-ahead bias fixed, slippage modeled, Wilson confidence intervals
- **Risk metrics** — Sharpe Ratio, Max Drawdown, Profit Factor
- **Animated SVG score gauge** with sweep animation and confidence ring
- **Regime-colored badges** with gradient animations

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

Infinity Signal computes **20 technical indicators** from raw OHLCV (Open/High/Low/Close/Volume) price bars. Each indicator votes BUY, SELL, or NEUTRAL, and votes are **weighted by category and market regime** (see [Scoring System](#-intelligent-scoring-system)).

### Oscillators (7 Indicators)

| # | Indicator | What It Measures | Weight | BUY Signal | SELL Signal |
|---|---|---|---|---|---|
| 1 | **RSI(14)** | Momentum strength (0–100) | ×1.2 | Below adaptive oversold threshold | Above adaptive overbought threshold |
| 2 | **Stochastic(14,3)** | Price position relative to recent range | ×1.0 | %K < 20 with bullish crossover | %K > 80 with bearish crossover |
| 3 | **Williams %R(14)** | Overbought/oversold oscillator | ×0.8 | Below -80 (oversold) | Above -20 (overbought) |
| 4 | **MACD(12,26,9)** | Trend momentum via EMA convergence | ×1.3 | Line > Signal AND Histogram > 0 | Line < Signal AND Histogram < 0 |
| 5 | **MFI(14)** | Volume-weighted RSI (money flow) | ×1.1 | Below 20 (selling exhaustion) | Above 80 (buying exhaustion) |
| 6 | **RSI Divergence** | Structural swing divergence (reversal) | ×1.6 | Price lower low + RSI higher low | Price higher high + RSI lower high |
| 7 | **CCI(20)** | Statistical deviation from mean | ×0.9 | Below -100 (oversold) | Above +100 (overbought) |

#### How RSI Divergence Works (v2.0 — Structural)
Unlike simple lookback divergence, v2.0 uses **structural swing detection**: it scans the last 15 bars for swing highs (higher than 2 bars on each side) and swing lows (lower than 2 bars on each side), then compares RSI at those structural pivot points to the current RSI. This eliminates false positives from noisy price action.

#### How CCI(20) Works
```
Typical Price  = (High + Low + Close) / 3
CCI = (TP - SMA(TP, 20)) / (0.015 × Mean Deviation)
Mean Deviation = average(|TP[i] - SMA(TP)|) over 20 bars
```

CCI measures how far price has deviated from its statistical mean. Unlike RSI, it's **unbounded** — extreme readings (±200+) indicate very strong moves that RSI would cap at 100.

---

### Moving Averages (5 Indicators)

| # | Indicator | What It Measures | Weight | BUY Signal | SELL Signal |
|---|---|---|---|---|---|
| 7 | **SMA(20)** | 20-period simple moving average | ×1.0 | Price above SMA20 | Price below SMA20 |
| 8 | **SMA(50)** | 50-period simple moving average | ×1.1 | Price above SMA50 | Price below SMA50 |
| 9 | **EMA(12)** | Fast exponential moving average | ×0.9 | Price above EMA12 | Price below EMA12 |
| 10 | **EMA(26)** | Slow exponential moving average | ×0.9 | Price above EMA26 | Price below EMA26 |
| 11 | **SMA Cross (20/50)** | Golden cross / death cross | ×1.3 | SMA20 > SMA50 | SMA20 < SMA50 |

---

### Trend & Volume (8 Indicators)

| # | Indicator | What It Measures | Weight | Signal |
|---|---|---|---|---|
| 12 | **ADX(14)** | Trend strength (0–100) | — | Regime classifier, doesn't vote |
| 13 | **Bollinger %B** | Price position within bands | ×1.2 | BUY < 0, SELL > 1 |
| 14 | **OBV** | On-Balance Volume flow | ×1.0 | Rising = BUY, Falling = SELL |
| 15 | **RVWAP(20)** | Rolling Volume Weighted Avg Price | ×0.9 | Price > VWAP = BUY |
| 16 | **Supertrend(10,3)** | ATR-based dynamic support/resistance | ×1.2 | Direction UP = BUY |
| 17 | **Ichimoku Cloud** | Multi-layered trend & regime detection | ×1.3 | Above cloud = BUY |
| 18 | **Parabolic SAR** | Momentum exhaustion & reversals | ×1.0 | Price > SAR = BUY |
| 19 | **CVD** | Cumulative Volume Delta (inst. flow) | ×1.3 | Rising = BUY |

#### How Supertrend(10,3) Works
```
HL2 = (High + Low) / 2
Upper Band = HL2 + 3 × ATR(10)
Lower Band = HL2 - 3 × ATR(10)
Direction flips when price crosses the band
```

Supertrend provides **dynamic support/resistance** that adapts to volatility. Unlike static moving averages, it trails price with ATR-scaled distance — wider in volatile markets, tighter in calm ones.

#### How Ichimoku Cloud Works
```
Tenkan-sen    = (9-period High + 9-period Low) / 2
Kijun-sen     = (26-period High + 26-period Low) / 2
Senkou Span A = (Tenkan + Kijun) / 2
Senkou Span B = (52-period High + 52-period Low) / 2
Cloud         = area between Senkou A and Senkou B
```

Price above the cloud = uptrend. Below = downtrend. Inside = ranging. Cloud thickness = trend strength. This is the **gold standard** for multi-layered regime detection.

#### How CVD (Cumulative Volume Delta) Works
```
If Close > Open: delta = +Volume (buying pressure)
If Close < Open: delta = -Volume (selling pressure)
CVD = cumulative sum of deltas
```

Inspired by institutional order flow analysis:
- **Rising CVD + rising price** = genuine buying (high conviction)
- **Falling CVD + rising price** = hollow rally (hidden selling pressure)

#### How Rolling VWAP Works (v2.0 Fix)
```
RVWAP(20) = Sum(Typical Price × Volume, 20 bars) / Sum(Volume, 20 bars)
```

v1.0 used cumulative VWAP from bar 0, making the value dependent on how many bars were fetched. v2.0 uses a **20-period rolling window**, giving a stable, meaningful value regardless of data length.

---

## ⚡ Intelligent Scoring System

### Market Regime Detection (v2.0 — Percentile-Based)

Before scoring, the engine classifies the market into 5 regimes using **dynamic percentile thresholds** (v2.0). Instead of hardcoded values, it computes where current ATR and Bollinger bandwidth sit relative to their last 100 readings:

| Regime | Detection (v2.0) | Effect on Scoring |
|---|---|---|
| 📈 **Trending Up** | ADX > 25, Price > SMA50, SMA20 > SMA50, SMA50 slope > 0 | MAs ×1.4, Oscillators ×0.7 |
| 📉 **Trending Down** | ADX > 25, Price < SMA50, SMA20 < SMA50, SMA50 slope < 0 | MAs ×1.4, Oscillators ×0.7 |
| ↔️ **Ranging** | Default when no strong trend detected | Oscillators ×1.4, MAs ×0.7 |
| ⚡ **Volatile** | ATR in top 10th percentile of last 100 bars | All ×0.8, stricter confidence |
| 💥 **Breakout** | Bandwidth in bottom 10th percentile AND ADX > 20 | Trend ×1.5, MAs ×1.3 |

**v2.0 improvements:**
- **Self-calibrating**: A 4% ATR is normal for crypto but extreme for SPY — percentile ranking handles this automatically
- **MA alignment**: Trending regimes now require SMA20 > SMA50 AND positive slope, preventing false trend detection
- **Confidence tightening**: Ranging AND volatile regimes use stricter confidence thresholds

### Weighted Voting

```
Score = ((BuyWeight - SellWeight) / TotalWeight) × 100 × ADX_Multiplier
```

### Confidence & Signal Thresholds (v2.0)

| Score Range | Direction | Meaning |
|---|---|---|
| ±60+ | **STRONG BUY/SELL** | Overwhelming indicator alignment |
| ±25–60 | **BUY/SELL** | Clear directional consensus |
| -25 to +25 | **NEUTRAL** | No clear edge — stay flat |

In **Volatile/Ranging** regimes, confidence thresholds tighten further.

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
- **Sparkline charts** (stagger-loaded) showing 20-day price trends
- **Animated SVG score gauge** with sweep needle and confidence ring
- **Regime-colored badges** with animated gradient backgrounds
- **Buy/Sell/Neutral signal bar** with indicator counts
- **Keyboard navigation**: ↑↓ browse instruments, S scan all, 1–4 switch timeframes

### Analysis
- **20-indicator breakdown** grouped by Oscillators, Moving Averages, and Trend
- **Indicator weight badges** (★★★ system) showing importance tier
- **CVD flow highlighting** — institutional buying/selling pressure visualization
- **Rich analyst summary** with 7 sections: Headline, Momentum, Trend Structure, VWAP, Volume, Key Levels, Risks, and Trading Bias
- **ATR-based stop-loss and target suggestions**

### Signal Backtesting (v2.0 — Honest)
- **Look-ahead bias eliminated** — stops checked before targets
- **0.1% slippage** modeled on all entries
- **Confidence filter** — only MEDIUM/HIGH confidence signals tested
- **Sharpe Ratio** — risk-adjusted return metric
- **Max Drawdown** — largest peak-to-trough equity decline
- **Profit Factor** — total wins / total losses
- **95% Wilson Confidence Interval** on hit rates
- **Grade system** A+ to D based on verified performance

### Scan All
- **One-click heatmap scan** of all 33 instruments
- **Regime badges** on each instrument in the scan grid
- **Batched requests** (4 at a time with 300ms gaps) to respect rate limits
- **Color-coded signal grid** for instant visual overview

### Performance
- **512MB memory cap** to prevent runaway memory usage
- **Stagger-loaded sparklines** with index-based delays
- **SWR deduplication** with 15–60 second windows
- **500-bar data window** for accurate long-period indicator computation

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
│   │       ├── backtest/route.ts # Rolling signal verification + risk metrics
│   │       ├── bars/route.ts     # OHLCV price bar data
│   │       ├── quote/route.ts    # Latest price + change
│   │       └── search/route.ts   # Instrument search
│   ├── hooks/
│   │   ├── useAnalysis.ts        # SWR hook for analysis (120s refresh)
│   │   └── useQuote.ts           # SWR hook for quotes (30s refresh)
│   └── lib/
│       ├── alpaca.ts             # Alpaca API client (stocks + crypto bars)
│       ├── indicators.ts         # 20 technical indicator calculations
│       ├── predictions.ts        # Regime detection, weighted scoring, summaries
│       ├── backtest.ts           # Rolling backtest with Sharpe, drawdown, CI
│       └── types.ts              # TypeScript types, watchlist, 33 instruments
├── .env.example                  # API key template (copy to .env.local)
├── launch-signal.bat             # Windows one-click launcher
└── package.json
```

### Data Flow

```
Alpaca API (500 OHLCV bars)
    → indicators.ts (compute 20 indicators from raw bars)
    → predictions.ts (detect regime via percentiles → weight votes → score → summary)
    → /api/analysis (JSON response)
    → useAnalysis hook (SWR with 120s refresh)
    → Dashboard UI (gauge, breakdown, summary, regime badges, heatmap)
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

The backtesting metrics (hit rate, Sharpe ratio, etc.) are computed on historical data and do not predict future performance. Backtest results include 0.1% slippage and pessimistic stop evaluation, but real-world trading involves additional costs (commissions, spread, market impact) not modeled here.

---

## 📄 License

MIT — see [LICENSE](LICENSE) for details.

---

<p align="center">
  Built with ❤️ by <a href="https://github.com/ModernOps888">ModernOps888</a>
</p>

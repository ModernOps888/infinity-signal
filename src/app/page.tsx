'use client';

import { useState, useEffect, useRef } from 'react';
import useSWR from 'swr';
import { useQuote } from '@/hooks/useQuote';
import { useAnalysis } from '@/hooks/useAnalysis';
import type { Timeframe, Instrument, IndicatorSignal, Analysis } from '@/lib/types';
import { TIMEFRAME_LABELS, WATCHLIST } from '@/lib/types';

// ══════════════════════════════════════════════════════════════════════════════
// PALETTE — Premium glassmorphism dark theme
// ══════════════════════════════════════════════════════════════════════════════
const C = {
  bg:         '#050810',
  sidebar:    '#070b14',
  panel:      'rgba(11, 16, 28, 0.65)',
  panelSolid: '#0b101c',
  card:       'rgba(16, 22, 40, 0.55)',
  cardHover:  'rgba(24, 32, 56, 0.65)',
  border:     'rgba(255, 255, 255, 0.06)',
  borderLit:  'rgba(255, 255, 255, 0.1)',
  text1:      '#e8ecf4',
  text2:      '#8b9ab8',
  text3:      '#556580',
  text4:      '#2d3d54',
  cyan:       '#06d6e0',
  cyanDim:    'rgba(6,214,224,0.08)',
  cyanGlow:   'rgba(6,214,224,0.2)',
  green:      '#10b981',
  greenDim:   'rgba(16,185,129,0.1)',
  greenGlow:  'rgba(16,185,129,0.2)',
  red:        '#f43f5e',
  redDim:     'rgba(244,63,94,0.1)',
  redGlow:    'rgba(244,63,94,0.2)',
  amber:      '#f59e0b',
  amberDim:   'rgba(245,158,11,0.1)',
  violet:     '#8b5cf6',
  violetDim:  'rgba(139,92,246,0.08)',
  violetGlow: 'rgba(139,92,246,0.2)',
};

const GLASS: React.CSSProperties = {
  background: C.panel,
  backdropFilter: 'blur(20px) saturate(1.3)',
  WebkitBackdropFilter: 'blur(20px) saturate(1.3)',
  border: `1px solid ${C.border}`,
  borderRadius: 16,
  boxShadow: '0 4px 24px rgba(0,0,0,0.2)',
};

// ── Helpers ─────────────────────────────────────────────────────────────────
const ALL_INSTRUMENTS = Object.values(WATCHLIST).flat();
const CATEGORIES      = Object.entries(WATCHLIST);
const findInst = (sym: string) => ALL_INSTRUMENTS.find(i => i.symbol === sym);
const fetcher = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) {
    throw new Error(`HTTP ${r.status}`);
  }
  return r.json();
};

function csvCell(value: string | number): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function fmtPrice(n: number) {
  if (n >= 10000) return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (n >= 1) return n.toFixed(2);
  if (n >= 0.01) return n.toFixed(4);
  return n.toFixed(6);
}
function fmtChange(n: number) { return (n >= 0 ? '+' : '') + n.toFixed(2); }
function fmtPct(n: number)    { return (n >= 0 ? '+' : '') + n.toFixed(2) + '%'; }

function directionColor(d: string) {
  if (d.includes('BUY'))  return C.green;
  if (d.includes('SELL')) return C.red;
  return C.amber;
}
function signalColor(s: string) {
  if (s === 'BUY' || s === 'STRONG_BUY')   return C.green;
  if (s === 'SELL' || s === 'STRONG_SELL') return C.red;
  return C.amber;
}
function signalBg(s: string) {
  if (s === 'BUY' || s === 'STRONG_BUY')   return C.greenDim;
  if (s === 'SELL' || s === 'STRONG_SELL') return C.redDim;
  return C.amberDim;
}

// ══════════════════════════════════════════════════════════════════════════════
// SparkLine — tiny SVG showing last 20 close prices
// ══════════════════════════════════════════════════════════════════════════════
function SparkLine({ symbol, delay = 0 }: { symbol: string; delay?: number }) {
  const [ready, setReady] = useState(delay === 0);

  useEffect(() => {
    if (delay <= 0) return;
    const t = setTimeout(() => setReady(true), delay);
    return () => clearTimeout(t);
  }, [delay]);

  const { data } = useSWR(
    ready ? `/api/bars?symbol=${encodeURIComponent(symbol)}&timeframe=1Day&limit=20` : null,
    fetcher,
    { refreshInterval: 0, revalidateOnFocus: false, dedupingInterval: 1800000 }
  );

  if (!data || !Array.isArray(data) || data.length < 3) return <div style={{ width: 56, height: 20, flexShrink: 0 }} />;

  const closes = data.map((b: { c?: number; close?: number }) => b.c ?? b.close ?? 0);
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const range = max - min || 1;
  const w = 56, h = 20;
  const points = closes.map((c: number, i: number) =>
    `${(i / (closes.length - 1)) * w},${h - ((c - min) / range) * h}`
  ).join(' ');
  const color = closes[closes.length - 1] >= closes[0] ? C.green : C.red;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ flexShrink: 0, opacity: 0.7 }}>
      <polyline className="sparkline-path" points={points} stroke={color} />
    </svg>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// SignalBadge
// ══════════════════════════════════════════════════════════════════════════════
function SignalBadge({ signal }: { signal: string }) {
  const color = signalColor(signal);
  return (
    <span style={{
      background: signalBg(signal),
      color,
      border: `1px solid ${color}33`,
      padding: '2px 8px',
      borderRadius: 5,
      fontSize: 10,
      fontFamily: 'var(--font-mono), monospace',
      fontWeight: 700,
      letterSpacing: '0.05em',
      boxShadow: `0 0 8px ${color}15`,
    }}>
      {signal}
    </span>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// WatchlistRow — enhanced with sparkline + glass hover
// ══════════════════════════════════════════════════════════════════════════════
function WatchlistRow({ instrument, isSelected, onClick, index = 0 }: { instrument: Instrument; isSelected: boolean; onClick: () => void; index?: number }) {
  const { quote, isLoading } = useQuote(instrument.symbol);
  const change = quote?.change ?? 0;
  const isPos = change > 0;
  const isNeg = change < 0;
  const dotColor = isPos ? C.green : isNeg ? C.red : C.text4;

  return (
    <button
      onClick={onClick}
      className="kb-focus"
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8px 14px',
        background: isSelected ? 'rgba(6,214,224,0.06)' : 'transparent',
        borderLeft: `2px solid ${isSelected ? C.cyan : 'transparent'}`,
        borderTop: 'none', borderRight: 'none', borderBottom: 'none',
        cursor: 'pointer',
        transition: 'all 200ms ease',
        boxShadow: isSelected ? `inset 3px 0 12px ${C.cyanGlow}` : 'none',
      }}
      onMouseEnter={e => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.025)'; }}
      onMouseLeave={e => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: dotColor, flexShrink: 0, boxShadow: isPos || isNeg ? `0 0 6px ${dotColor}` : 'none' }} className={isPos || isNeg ? 'pulse-dot' : ''} />
        <div style={{ textAlign: 'left', minWidth: 0, flex: 1 }}>
          <div style={{ fontFamily: 'var(--font-mono), monospace', fontWeight: 700, fontSize: 11, color: isSelected ? C.cyan : C.text1, letterSpacing: '0.03em' }}>{instrument.symbol}</div>
          <div style={{ fontSize: 9, color: C.text4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 90 }}>{instrument.name}</div>
        </div>
        <SparkLine symbol={instrument.symbol} delay={index * 150} />
      </div>
      <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 6 }}>
        {isLoading ? (
          <div className="skeleton" style={{ width: 48, height: 24 }} />
        ) : quote?.price ? (
          <>
            <div style={{ fontFamily: 'var(--font-mono), monospace', fontWeight: 600, fontSize: 11, color: C.text1 }}>${fmtPrice(quote.price)}</div>
            <div style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 9, color: dotColor }}>{fmtChange(change)}</div>
          </>
        ) : (
          <div style={{ fontSize: 9, color: C.text4 }}>—</div>
        )}
      </div>
    </button>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Gauge — with animated needle + gradient zones + glow
// ══════════════════════════════════════════════════════════════════════════════
function Gauge({ score, confidence }: { score: number; confidence?: string }) {
  const arcLen = Math.PI * 100;
  const pct    = Math.max(0, Math.min(1, (score + 100) / 200));
  const offset = arcLen * (1 - pct);
  const color  = score > 40 ? '#10b981' : score > 10 ? '#86efac' : score > -10 ? '#94a3b8' : score > -40 ? '#fb923c' : '#991b1b';
  const label  = Math.abs(score) < 0.5 ? '0' : (score > 0 ? '+' : '') + Math.round(score);
  const needleAngle = (score / 100) * 90;
  const isStrong = Math.abs(score) > 50;

  const ringWidth = confidence === 'HIGH' ? 8 : confidence === 'MEDIUM' ? 4 : confidence === 'LOW' ? 2 : 0;
  const ringColor = confidence === 'HIGH' ? C.green : confidence === 'MEDIUM' ? C.amber : C.text4;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}>
      {/* Ambient glow for strong signals */}
      {isStrong && (
        <div style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -55%)',
          width: 160, height: 100, borderRadius: '50%',
          background: `radial-gradient(ellipse, ${color}20 0%, transparent 70%)`,
          pointerEvents: 'none',
        }} />
      )}
      <svg viewBox="-20 -20 300 195" style={{ width: 230, height: 'auto', ['--target-angle' as string]: `${needleAngle}deg` }}>
        {ringWidth > 0 && (
           <path d="M 10 130 A 120 120 0 0 1 250 130" fill="none" stroke={`${ringColor}40`} strokeWidth={ringWidth} strokeLinecap="round" />
        )}
        {/* Track */}
        <path d="M 30 130 A 100 100 0 0 1 230 130" fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth={20} strokeLinecap="round" />
        {/* Zone markers */}
        <path d="M 30 130 A 100 100 0 0 1 87 47"   fill="none" stroke={`${C.red}18`} strokeWidth={20} strokeLinecap="butt" />
        <path d="M 87 47 A 100 100 0 0 1 173 47"    fill="none" stroke={`${C.amber}15`} strokeWidth={20} strokeLinecap="butt" />
        <path d="M 173 47 A 100 100 0 0 1 230 130"  fill="none" stroke={`${C.green}18`} strokeWidth={20} strokeLinecap="butt" />
        {/* Fill arc */}
        <path d="M 30 130 A 100 100 0 0 1 230 130"
          fill="none" stroke={color} strokeWidth={20} strokeLinecap="round"
          strokeDasharray={arcLen} strokeDashoffset={offset}
          className="gauge-arc" style={{ color }}
        />
        {/* Needle */}
        <line x1="130" y1="130" x2="130" y2="50" stroke={C.text1} strokeWidth={2.5} strokeLinecap="round"
          className="gauge-needle"
          style={{ transform: `rotate(${needleAngle}deg)` }}
        />
        {/* Center dot */}
        <circle cx="130" cy="130" r="5" fill={color} style={{ filter: `drop-shadow(0 0 4px ${color})` }} />
        {/* Score */}
        <text x="130" y="116" textAnchor="middle" fill={color}
          style={{ fontSize: 36, fontWeight: 800, fontFamily: 'var(--font-mono), monospace' }}
          className="count-up">
          {label}
        </text>
        {/* Labels */}
        <text x="20" y="150" textAnchor="middle" fill={C.text4} style={{ fontSize: 8, fontWeight: 700, letterSpacing: '0.08em' }}>SELL</text>
        <text x="130" y="150" textAnchor="middle" fill={C.text4} style={{ fontSize: 8, fontWeight: 700, letterSpacing: '0.08em' }}>NEUTRAL</text>
        <text x="240" y="150" textAnchor="middle" fill={C.text4} style={{ fontSize: 8, fontWeight: 700, letterSpacing: '0.08em' }}>BUY</text>
      </svg>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// IndicatorRow — with range bar
// ══════════════════════════════════════════════════════════════════════════════
function IndicatorRow({ ind }: { ind: IndicatorSignal }) {
  const val = typeof ind.value === 'number'
    ? (Math.abs(ind.value) > 10000 ? ind.value.toExponential(2)
      : Math.abs(ind.value) > 100  ? ind.value.toFixed(1)
      : ind.value.toFixed(2))
    : String(ind.value);

  // Compute range bar fill percentage
  const fillPct = ind.signal === 'BUY' ? 72 : ind.signal === 'SELL' ? 72 : 50;
  const fillColor = signalColor(ind.signal);
  const dotColor = ind.signal.includes('BUY') ? C.green : ind.signal.includes('SELL') ? C.red : C.text4;

  const w = ind.weight ?? 1;
  const stars = w >= 1.3 ? '★★★' : w >= 1.0 ? '★★' : '★';

  const isCVD = ind.name.toUpperCase().includes('CVD') || ind.name.toUpperCase().includes('VOLUME DELTA');
  const cvdColor = ind.signal.includes('BUY') ? C.green : ind.signal.includes('SELL') ? C.red : C.text4;

  return (
    <div style={{ padding: '7px 10px', borderRadius: 10, marginBottom: 2, transition: 'background 150ms' }}
      onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.025)'}
      onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = 'transparent'}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: dotColor, boxShadow: `0 0 6px ${dotColor}80` }} />
          <div>
            <span style={{ fontSize: 12, color: isCVD ? cvdColor : C.text2, fontWeight: isCVD ? 700 : 400 }}>{ind.name}</span>
            {isCVD && (
              <span style={{ fontSize: 10, marginLeft: 6 }} title={ind.signal.includes('BUY') ? 'Institutional flow: Buying' : 'Hidden selling pressure'}>
                {ind.signal.includes('BUY') ? '📊' : '📉'}
              </span>
            )}
            {ind.description && (
              <span style={{ fontSize: 9, color: C.text4, marginLeft: 6 }}>{ind.description}</span>
            )}
            <span style={{ fontSize: 9, color: C.amber, marginLeft: 6, letterSpacing: '0.1em' }} title={`Weight: ${w.toFixed(2)}x`}>{stars}</span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          <span style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 12, fontWeight: 600, color: C.text1, minWidth: 56, textAlign: 'right' }}>{val}</span>
          <SignalBadge signal={ind.signal} />
        </div>
      </div>
      {/* Range bar */}
      <div className="range-bar-track" style={{ marginTop: 5 }}>
        <div className="range-bar-fill" style={{ width: `${fillPct}%`, background: `${fillColor}40` }} />
      </div>
    </div>
  );
}

function IndicatorGroup({ title, items }: { title: string; items: IndicatorSignal[] }) {
  if (!items?.length) return null;
  const buyCount = items.filter(i => i.signal.includes('BUY')).length;
  const sellCount = items.filter(i => i.signal.includes('SELL')).length;
  const neutralCount = items.length - buyCount - sellCount;

  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: C.text4, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6, paddingLeft: 10, borderLeft: `2px solid ${C.violet}40` }}>
        {title} <span style={{ textTransform: 'none', color: C.text4, fontWeight: 600 }}>({buyCount} Buy / {sellCount} Sell / {neutralCount} Neutral)</span>
      </div>
      {items.map((ind, i) => <IndicatorRow key={i} ind={ind} />)}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// DirectionBanner — with glow on strong signals
// ══════════════════════════════════════════════════════════════════════════════
function DirectionBanner({ direction, score, confidence }: { direction: string; score: number; confidence: string }) {
  const color  = directionColor(direction);
  const icon   = direction === 'STRONG_BUY' ? '▲▲' : direction === 'BUY' ? '▲' : direction === 'NEUTRAL' ? '◆' : direction === 'SELL' ? '▼' : '▼▼';
  const confColor = confidence === 'HIGH' ? C.green : confidence === 'MEDIUM' ? C.amber : C.text3;
  const isStrong = direction.includes('STRONG');

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div className={isStrong ? 'glow-pulse' : ''} style={{
          background: `${color}15`,
          border: `1px solid ${color}35`,
          borderRadius: 10,
          padding: '8px 16px',
          display: 'flex', alignItems: 'center', gap: 8,
          ['--glow-color' as string]: `${color}40`,
        }}>
          <span style={{ color, fontSize: 14, lineHeight: 1 }}>{icon}</span>
          <span style={{ color, fontSize: 14, fontWeight: 800, letterSpacing: '0.03em' }}>{direction.replace('_', ' ')}</span>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 9, color: C.text4, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em' }}>Score</div>
          <div className="count-up" style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 22, fontWeight: 800, color, lineHeight: 1 }}>
            {score > 0 ? '+' : ''}{score.toFixed(0)}
          </div>
        </div>
      </div>
      <div style={{ textAlign: 'right' }}>
        <div style={{ fontSize: 9, color: C.text4, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 4 }}>Confidence</div>
        <div style={{
          background: `${confColor}15`,
          border: `1px solid ${confColor}35`,
          borderRadius: 6,
          padding: '3px 12px',
          fontSize: 11, fontWeight: 700, color: confColor,
          letterSpacing: '0.06em',
        }}>{confidence}</div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// SignalBar
// ══════════════════════════════════════════════════════════════════════════════
function SignalBar({ buyCount, neutralCount, sellCount }: { buyCount: number; neutralCount: number; sellCount: number }) {
  const total = buyCount + neutralCount + sellCount || 1;
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{ fontFamily: 'var(--font-mono), monospace', color: C.green, fontWeight: 800, fontSize: 15 }}>{buyCount} <span style={{ fontSize: 9, fontWeight: 600 }}>BUY</span></span>
        <span style={{ fontFamily: 'var(--font-mono), monospace', color: C.amber, fontWeight: 800, fontSize: 15 }}>{neutralCount} <span style={{ fontSize: 9, fontWeight: 600 }}>NEUTRAL</span></span>
        <span style={{ fontFamily: 'var(--font-mono), monospace', color: C.red, fontWeight: 800, fontSize: 15 }}>{sellCount} <span style={{ fontSize: 9, fontWeight: 600 }}>SELL</span></span>
      </div>
      <div style={{ height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.04)', overflow: 'hidden', display: 'flex' }}>
        <div style={{ width: `${(buyCount / total) * 100}%`, background: C.green, transition: 'width 0.8s ease' }} />
        <div style={{ width: `${(neutralCount / total) * 100}%`, background: C.amber, transition: 'width 0.8s ease' }} />
        <div style={{ width: `${(sellCount / total) * 100}%`, background: C.red, transition: 'width 0.8s ease' }} />
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// CircularProgress — ring gauge for backtest stats
// ══════════════════════════════════════════════════════════════════════════════
function CircularProgress({ value, color, label, size = 90 }: { value: number; color: string; label: string; size?: number }) {
  const sw = 6;
  const r = (size - sw) / 2;
  const circ = 2 * Math.PI * r;
  const offs = circ * (1 - Math.min(value, 100) / 100);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle className="ring-track" cx={size/2} cy={size/2} r={r} strokeWidth={sw} />
        <circle className="ring-progress" cx={size/2} cy={size/2} r={r} strokeWidth={sw}
          stroke={color} strokeDasharray={circ} strokeDashoffset={offs}
          style={{ color }}
        />
      </svg>
      <div style={{ marginTop: -size/2 - 4, fontFamily: 'var(--font-mono), monospace', fontSize: 16, fontWeight: 800, color, textAlign: 'center', lineHeight: 1 }}>
        {value.toFixed(1)}%
      </div>
      <div style={{ fontSize: 9, color: C.text4, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: size/2 - 20 }}>{label}</div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// BacktestPanel
// ══════════════════════════════════════════════════════════════════════════════
function BacktestPanel({ symbol, tf }: { symbol: string; tf: Timeframe }) {
  const { data: bt } = useSWR(
    symbol ? `/api/backtest?symbol=${encodeURIComponent(symbol)}&timeframe=${tf}` : null,
    fetcher,
    { refreshInterval: 0, revalidateOnFocus: false, dedupingInterval: 300000 }
  );
  if (!bt || !bt.totalSignals || bt.totalSignals === 0) return null;

  const grade = bt.hitRate > 65 ? 'A+' : bt.hitRate > 55 ? 'A' : bt.hitRate > 45 ? 'B' : bt.hitRate > 35 ? 'C' : 'D';
  const gradeColor = bt.hitRate > 55 ? C.green : bt.hitRate > 45 ? C.amber : C.red;

  const sharpeColor = bt.sharpeRatio > 2.0 ? '#86efac' : bt.sharpeRatio > 1.0 ? C.green : C.red;

  return (
    <div className="fade-in fade-in-d3" style={{ ...GLASS, padding: '20px 24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
        <span style={{ color: C.violet, fontSize: 14 }}>⟐</span>
        <span style={{ fontSize: 11, fontWeight: 700, color: C.text3, textTransform: 'uppercase', letterSpacing: '0.1em' }}>Signal Backtest Verification</span>
        <span style={{ marginLeft: 'auto', fontSize: 10, color: C.text4 }}>{bt.totalSignals} signals tested</span>
        <span style={{
          background: `${gradeColor}18`, border: `1px solid ${gradeColor}40`,
          borderRadius: 6, padding: '2px 10px', fontSize: 13, fontWeight: 800,
          color: gradeColor, fontFamily: 'var(--font-mono), monospace',
        }}>{grade}</span>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-around', marginBottom: 18 }}>
        <div style={{ position: 'relative' }}>
          <CircularProgress value={bt.hitRate} color={bt.hitRate > 55 ? C.green : bt.hitRate > 45 ? C.amber : C.red} label="Hit Rate" />
          {bt.confidenceInterval && (
            <div style={{ position: 'absolute', bottom: -12, left: 0, right: 0, textAlign: 'center', fontSize: 8, color: C.text4, whiteSpace: 'nowrap' }}>
              CI: {bt.confidenceInterval.lower.toFixed(1)}% - {bt.confidenceInterval.upper.toFixed(1)}%
            </div>
          )}
        </div>
        <CircularProgress value={bt.buyHitRate} color={bt.buyHitRate > 55 ? C.green : bt.buyHitRate > 45 ? C.amber : C.red} label="Buy Accuracy" />
        <CircularProgress value={bt.sellHitRate} color={bt.sellHitRate > 55 ? C.green : bt.sellHitRate > 45 ? C.amber : C.red} label="Sell Accuracy" />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: 'rgba(255,255,255,0.02)', borderRadius: 10, gap: 10 }}>
        <div>
          <div style={{ fontSize: 9, color: C.text4, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Exp Value</div>
          <div style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 16, fontWeight: 800, color: bt.expectedValue > 0 ? C.green : bt.expectedValue > -0.1 ? C.amber : C.red }}>
            {bt.expectedValue > 0 ? '+' : ''}{bt.expectedValue.toFixed(2)}%
          </div>
        </div>
        {bt.sharpeRatio !== undefined && (
          <div>
            <div style={{ fontSize: 9, color: C.text4, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Sharpe</div>
            <div style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 16, fontWeight: 800, color: sharpeColor }}>
              {bt.sharpeRatio.toFixed(2)}
            </div>
          </div>
        )}
        {bt.profitFactor !== undefined && (
          <div>
            <div style={{ fontSize: 9, color: C.text4, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Profit Factor</div>
            <div style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 16, fontWeight: 800, color: bt.profitFactor > 1 ? C.green : C.red }}>
              {bt.profitFactor.toFixed(2)}
            </div>
          </div>
        )}
        {bt.maxDrawdown !== undefined && (
          <div>
            <div style={{ fontSize: 9, color: C.text4, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Max DD</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 14, fontWeight: 800, color: C.red }}>
                {bt.maxDrawdown.toFixed(1)}%
              </div>
              <div style={{ width: 30, height: 4, background: 'rgba(255,255,255,0.1)', borderRadius: 2, overflow: 'hidden' }}>
                <div style={{ width: `${Math.min(100, bt.maxDrawdown)}%`, height: '100%', background: C.red }} />
              </div>
            </div>
          </div>
        )}
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 9, color: C.text4, fontWeight: 600, textTransform: 'uppercase' }}>Avg Bars</div>
          <div style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 16, fontWeight: 700, color: C.text2 }}>{bt.avgBarsToTarget.toFixed(0)}</div>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// SignalHistoryPanel — shows recent logged signals
// ══════════════════════════════════════════════════════════════════════════════
function SignalHistoryPanel({ symbol }: { symbol: string }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const init = setTimeout(() => setNow(Date.now()), 0);
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => { clearTimeout(init); clearInterval(id); };
  }, []);

  const { data } = useSWR<{ signals: Array<{ id: string; timestamp: string; timeframe: string; direction: string; score: number; confidence: string; regime: string; price: number }> }>(
    `/api/signals?symbol=${encodeURIComponent(symbol)}&limit=10`,
    fetcher,
    { refreshInterval: 30000, revalidateOnFocus: false }
  );

  if (!data?.signals?.length) return null;

  return (
    <div className="fade-in" style={{ ...GLASS, padding: 14, borderRadius: 12 }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: C.text3, marginBottom: 10, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
        📜 Signal History
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {data.signals.map((s) => {
          const color = s.direction.includes('BUY') ? C.green : s.direction.includes('SELL') ? C.red : C.text4;
          const age = now !== null ? Math.max(0, Math.round((now - new Date(s.timestamp).getTime()) / 60000)) : 0;
          const ageLabel = now === null ? 'just now' : age < 60 ? `${age}m ago` : age < 1440 ? `${Math.round(age / 60)}h ago` : `${Math.round(age / 1440)}d ago`;
          return (
            <div key={s.id} style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px',
              borderRadius: 8, background: 'rgba(255,255,255,0.02)',
              borderLeft: `3px solid ${color}`,
            }}>
              <span style={{ fontSize: 10, fontWeight: 700, color, minWidth: 70 }}>{s.direction}</span>
              <span style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 11, fontWeight: 700, color: C.text2 }}>
                {s.score > 0 ? '+' : ''}{s.score.toFixed(0)}
              </span>
              <span style={{ fontSize: 9, padding: '1px 6px', borderRadius: 4, background: `${color}15`, color }}>{s.confidence}</span>
              <span style={{ fontSize: 9, color: C.text4 }}>{TIMEFRAME_LABELS[s.timeframe as Timeframe] || s.timeframe}</span>
              <span style={{ fontSize: 9, color: C.text4, marginLeft: 'auto' }}>{ageLabel}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// MultiTimeframeSummary — 7 compact cards
// ══════════════════════════════════════════════════════════════════════════════
function MultiTimeframeSummary({ symbol, currentTf, onSelect }: { symbol: string; currentTf: Timeframe; onSelect: (tf: Timeframe) => void }) {
  const tfs: Timeframe[] = ['15Min', '1Hour', '4Hour', '1Day', '3Day', '1Week', '1Month'];
  const tfWeights = [0.05, 0.10, 0.15, 0.25, 0.15, 0.20, 0.10]; // Weekly+Daily highest
  const results = tfs.map(tf => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const { data } = useSWR<Analysis>(
      `/api/analysis?symbol=${encodeURIComponent(symbol)}&timeframe=${tf}`,
      fetcher,
      { refreshInterval: 120000, revalidateOnFocus: false, dedupingInterval: 60000 }
    );
    return data;
  });

  // P0 #1: Multi-TF Confluence
  const loaded = results.filter((a): a is Analysis => Boolean(a && typeof a.score === 'number' && typeof a.direction === 'string'));
  let masterScore = 0;
  let agreementCount = 0;
  let masterDirection: 'BUY' | 'SELL' | 'NEUTRAL' = 'NEUTRAL';

  if (loaded.length > 0) {
    let totalW = 0;
    loaded.forEach((a) => {
      const idx = tfs.indexOf(a.timeframe);
      const w = idx >= 0 ? tfWeights[idx] : 0.1;
      masterScore += a.score * w;
      totalW += w;
    });
    if (totalW > 0) masterScore = masterScore / totalW;

    // Count agreement
    const dirs = loaded.map(a => a.direction.includes('BUY') ? 'B' : a.direction.includes('SELL') ? 'S' : 'N');
    const buys = dirs.filter(d => d === 'B').length;
    const sells = dirs.filter(d => d === 'S').length;
    agreementCount = Math.max(buys, sells);
    masterDirection = buys > sells ? 'BUY' : sells > buys ? 'SELL' : 'NEUTRAL';
  }

  const confluenceColor = masterDirection === 'BUY' ? C.green : masterDirection === 'SELL' ? C.red : C.amber;
  const confluenceLabel = agreementCount >= 3 ? 'STRONG' : agreementCount >= 2 ? 'MODERATE' : 'WEAK';

  const regimeIcon = (r?: string) => {
    if (!r) return '';
    if (r === 'TRENDING_UP') return '📈';
    if (r === 'TRENDING_DOWN') return '📉';
    if (r === 'RANGING') return '↔️';
    if (r === 'VOLATILE') return '⚡';
    return '💥';
  };

  return (
    <div style={{ padding: '10px 24px' }}>
      {/* Confluence Master Score */}
      {loaded.length >= 2 && (
        <div className="fade-in" style={{
          display: 'flex', alignItems: 'center', gap: 12, padding: '8px 14px',
          marginBottom: 10, borderRadius: 10,
          background: `${confluenceColor}10`, border: `1px solid ${confluenceColor}30`,
        }}>
          <span style={{ fontSize: 10, fontWeight: 700, color: C.text3, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Confluence</span>
          <span style={{
            fontFamily: 'var(--font-mono), monospace', fontSize: 16, fontWeight: 800,
            color: confluenceColor,
          }}>{masterScore > 0 ? '+' : ''}{masterScore.toFixed(1)}</span>
          <span style={{
            fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 6,
            background: `${confluenceColor}20`, color: confluenceColor,
          }}>{confluenceLabel}</span>
          <span style={{ fontSize: 10, color: C.text4, marginLeft: 'auto' }}>
            {agreementCount}/{loaded.length} TFs agree
          </span>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
        {tfs.map((tf, i) => {
          const a = results[i];
          const isActive = tf === currentTf;
          const color = a ? directionColor(a.direction) : C.text4;
          const arrow = a ? (a.direction.includes('BUY') ? '▲' : a.direction.includes('SELL') ? '▼' : '◆') : '·';
          return (
            <button key={tf} onClick={() => onSelect(tf)} className="hover-lift" style={{
              ...GLASS,
              padding: '10px 12px',
              cursor: 'pointer',
              border: isActive ? `1px solid ${C.cyan}50` : `1px solid ${C.border}`,
              boxShadow: isActive ? `0 0 16px ${C.cyanGlow}, 0 4px 24px rgba(0,0,0,0.2)` : '0 4px 24px rgba(0,0,0,0.2)',
              transition: 'all 200ms',
              textAlign: 'center',
            }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: isActive ? C.cyan : C.text3, letterSpacing: '0.06em', marginBottom: 4 }}>{TIMEFRAME_LABELS[tf]}</div>
              {a ? (
                <>
                  {a.regime && <div style={{ fontSize: 9, marginBottom: 2 }}>{regimeIcon(a.regime)}</div>}
                  <div style={{ fontSize: 18, color, lineHeight: 1, marginBottom: 4 }}>{arrow}</div>
                  <div style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 14, fontWeight: 800, color }}>{a.score > 0 ? '+' : ''}{a.score.toFixed(0)}</div>
                  <div style={{ height: 3, borderRadius: 2, display: 'flex', overflow: 'hidden', marginTop: 6, background: 'rgba(255,255,255,0.04)' }}>
                    <div style={{ width: `${(a.buyCount / (a.buyCount + a.neutralCount + a.sellCount || 1)) * 100}%`, background: C.green }} />
                    <div style={{ width: `${(a.neutralCount / (a.buyCount + a.neutralCount + a.sellCount || 1)) * 100}%`, background: C.amber }} />
                    <div style={{ width: `${(a.sellCount / (a.buyCount + a.neutralCount + a.sellCount || 1)) * 100}%`, background: C.red }} />
                  </div>
                </>
              ) : (
                <div style={{ width: 16, height: 16, borderRadius: '50%', border: `2px solid ${C.text4}30`, borderTopColor: C.cyan, animation: 'spin 0.8s linear infinite', margin: '8px auto' }} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ScanAllHeatmap
// ══════════════════════════════════════════════════════════════════════════════
function ScanAllHeatmap({ onSelect, onClose }: { onSelect: (s: string) => void; onClose: () => void }) {
  const [results, setResults] = useState<Record<string, Analysis>>({});
  const [scanning, setScanning] = useState(true);
  const [done, setDone] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function scan() {
      setScanning(true);
      // Process in batches of 4 to avoid memory spikes and rate-limit storms
      const batchSize = 4;
      for (let i = 0; i < ALL_INSTRUMENTS.length; i += batchSize) {
        if (cancelled) break;
        const batch = ALL_INSTRUMENTS.slice(i, i + batchSize);
        await Promise.allSettled(batch.map(async (inst) => {
          try {
            const r = await fetch(`/api/analysis?symbol=${encodeURIComponent(inst.symbol)}&timeframe=1Day`);
            if (r.ok) {
              const data = await r.json();
              if (!cancelled) {
                setResults(prev => ({ ...prev, [inst.symbol]: data }));
                setDone(prev => prev + 1);
              }
            }
          } catch { /* skip */ }
        }));
        // Small pause between batches to let GC breathe
        if (i + batchSize < ALL_INSTRUMENTS.length) {
          await new Promise(r => setTimeout(r, 300));
        }
      }
      if (!cancelled) setScanning(false);
    }
    scan();
    return () => { cancelled = true; };
  }, []);

  return (
    <div style={{ height: '100%', overflow: 'auto', padding: '20px 28px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 18, color: C.violet }}>⬡</span>
          <span style={{ fontSize: 16, fontWeight: 800, color: C.text1 }}>Scan All Instruments</span>
          {scanning && (
            <span style={{ fontSize: 12, color: C.text3, fontFamily: 'var(--font-mono), monospace' }}>
              {done}/{ALL_INSTRUMENTS.length}
            </span>
          )}
          {scanning && (
            <div style={{ width: 14, height: 14, borderRadius: '50%', border: `2px solid ${C.violet}30`, borderTopColor: C.violet, animation: 'spin 0.8s linear infinite' }} />
          )}
        </div>
        <button onClick={onClose} style={{
          background: 'rgba(255,255,255,0.05)', border: `1px solid ${C.border}`,
          borderRadius: 8, padding: '6px 14px', color: C.text3, fontSize: 12,
          cursor: 'pointer', fontWeight: 600, transition: 'all 150ms',
        }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = C.text1; }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = C.text3; }}
        >✕ Close</button>
      </div>

      {CATEGORIES.map(([cat, instruments]) => (
        <div key={cat} style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: C.text4, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8, paddingLeft: 2 }}>
            {cat} <span style={{ color: C.text4, fontWeight: 600 }}>({instruments.length})</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8 }}>
            {instruments.map((inst, idx) => {
              const a = results[inst.symbol];
              const color = a ? directionColor(a.direction) : C.text4;
              return (
                <button key={inst.symbol} onClick={() => { onSelect(inst.symbol); onClose(); }}
                  className="scan-cell hover-lift"
                  style={{
                    ...GLASS, padding: '12px', cursor: 'pointer', textAlign: 'center',
                    animationDelay: `${idx * 0.06}s`,
                    borderColor: a ? `${color}25` : C.border,
                    transition: 'all 200ms',
                  }}
                  onMouseEnter={e => (e.currentTarget as HTMLElement).style.borderColor = a ? `${color}60` : C.borderLit}
                  onMouseLeave={e => (e.currentTarget as HTMLElement).style.borderColor = a ? `${color}25` : C.border}
                >
                  <div style={{ fontFamily: 'var(--font-mono), monospace', fontWeight: 700, fontSize: 12, color: C.text1, marginBottom: 4 }}>{inst.symbol}</div>
                  {a ? (
                    <>
                      <div style={{ fontSize: 16, color, marginBottom: 2 }}>
                        {a.direction.includes('BUY') ? '▲' : a.direction.includes('SELL') ? '▼' : '◆'}
                      </div>
                      <div style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 14, fontWeight: 800, color, marginBottom: 4 }}>
                        {a.score > 0 ? '+' : ''}{a.score.toFixed(0)}
                      </div>
                      {a.regime && (() => {
                        const r = a.regime;
                        const isUp = r === 'TRENDING_UP';
                        const isDown = r === 'TRENDING_DOWN';
                        const isRanging = r === 'RANGING';
                        const isVolatile = r === 'VOLATILE';
                        return (
                          <div style={{
                            display: 'inline-block', fontSize: 8, fontWeight: 700, padding: '2px 6px', borderRadius: 4,
                            background: isUp ? `${C.green}20` : isDown ? `${C.red}20` : isRanging ? '#64748b30' : isVolatile ? `${C.amber}20` : `${C.cyan}20`,
                            color: isUp ? C.green : isDown ? C.red : isRanging ? '#94a3b8' : isVolatile ? C.amber : C.cyan,
                          }}>
                            {isUp ? '📈 UP' : isDown ? '📉 DOWN' : isRanging ? '↔️ RNG' : isVolatile ? '⚡ VOL' : '💥 BRK'}
                          </div>
                        );
                      })()}
                    </>
                  ) : (
                    <div className="skeleton" style={{ height: 32, margin: '4px 0' }} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// InstrumentDetail
// ══════════════════════════════════════════════════════════════════════════════
function InstrumentDetail({ symbol }: { symbol: string }) {
  const [tf, setTf] = useState<Timeframe>('1Hour');
  const { quote, isLoading: qLoad } = useQuote(symbol);
  const { analysis, isLoading: aLoad } = useAnalysis(symbol, tf);
  const inst      = findInst(symbol);
  const prevPrice = useRef<number | undefined>(undefined);
  const [tick, setTick] = useState('');
  const quotePrice = quote?.price;

  useEffect(() => {
    if (quotePrice !== undefined) {
      if (prevPrice.current !== undefined && quotePrice !== prevPrice.current) {
        const nextTick = quotePrice > prevPrice.current ? 'tick-up' : 'tick-down';
        const startT = setTimeout(() => setTick(nextTick), 0);
        const endT = setTimeout(() => setTick(''), 700);
        prevPrice.current = quotePrice;
        return () => { clearTimeout(startT); clearTimeout(endT); };
      }
      prevPrice.current = quotePrice;
    }
  }, [quotePrice]);

  // Log signal to history when analysis loads (MEDIUM/HIGH confidence only)
  useEffect(() => {
    if (analysis && analysis.confidence !== 'LOW' && analysis.direction !== 'NEUTRAL') {
      fetch('/api/signals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol: analysis.symbol, timeframe: analysis.timeframe,
          direction: analysis.direction, score: analysis.score,
          confidence: analysis.confidence, regime: analysis.regime,
          price: analysis.price, buyCount: analysis.buyCount,
          sellCount: analysis.sellCount, neutralCount: analysis.neutralCount,
        }),
      }).catch(() => {});
    }
  }, [analysis]);

  // CSV export
  const exportCSV = () => {
    if (!analysis) return;
    const allIndicators = [...analysis.oscillators, ...analysis.movingAverages, ...analysis.trend];
    const header = 'Indicator,Value,Signal,Description';
    const rows = allIndicators.map(i => `${csvCell(i.name)},${Number.isFinite(i.value) ? i.value : ''},${csvCell(i.signal)},${csvCell(i.description)}`);
    const meta = [
      `Symbol,${csvCell(analysis.symbol)}`, `Timeframe,${csvCell(analysis.timeframe)}`,
      `Direction,${csvCell(analysis.direction)}`, `Score,${analysis.score}`,
      `Confidence,${csvCell(analysis.confidence)}`, `Regime,${csvCell(analysis.regime)}`,
      `Price,${analysis.price}`, `Timestamp,${csvCell(analysis.timestamp)}`, '',
    ];
    const csv = [...meta, header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${analysis.symbol}_${analysis.timeframe}_${new Date().toISOString().slice(0,10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  const change    = quote?.change ?? 0;
  const changePct = quote?.changePercent ?? 0;
  const isPos     = change > 0;
  const isNeg     = change < 0;
  const priceColor = isPos ? C.green : isNeg ? C.red : C.text2;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>

      {/* ── Price Header ── */}
      <div className="glass-strong" style={{ padding: '18px 24px 14px', borderBottom: `1px solid ${C.border}`, flexShrink: 0, borderRadius: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <span style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 11, fontWeight: 700, color: C.cyan, background: C.cyanDim, border: `1px solid ${C.cyan}33`, borderRadius: 6, padding: '3px 9px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            {symbol}
          </span>
          <span style={{ fontSize: 15, fontWeight: 700, color: C.text1 }}>{inst?.name ?? symbol}</span>
          {inst?.type && (
            <span style={{ fontSize: 9, fontWeight: 700, color: C.text3, background: `${C.text3}15`, border: `1px solid ${C.text3}25`, borderRadius: 5, padding: '2px 8px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              {inst.type}
            </span>
          )}
          <span style={{ marginLeft: 'auto', fontSize: 9, fontWeight: 600, color: C.text4, background: 'rgba(255,255,255,0.04)', borderRadius: 4, padding: '2px 8px' }}>
            {quote?.source?.toUpperCase() ?? ''}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
          {qLoad ? (
            <div className="skeleton" style={{ width: 160, height: 46 }} />
          ) : (
            <>
              <span className={tick} style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 44, fontWeight: 900, letterSpacing: '-0.02em', color: C.text1, lineHeight: 1 }}>
                ${quote?.price ? fmtPrice(quote.price) : '—'}
              </span>
              {quote?.price != null && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 16, fontWeight: 700, color: priceColor }}>{fmtChange(change)}</span>
                  <span style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 13, color: priceColor, opacity: 0.75 }}>{fmtPct(changePct)}</span>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ── Multi-TF Summary ── */}
      <MultiTimeframeSummary symbol={symbol} currentTf={tf} onSelect={setTf} />

      {/* ── Analysis Body ── */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 24px 24px' }}>
        {aLoad && !analysis ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="skeleton" style={{ height: 200 }} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div className="skeleton" style={{ height: 280 }} />
              <div className="skeleton" style={{ height: 280 }} />
            </div>
          </div>
        ) : analysis ? (
          <div key={symbol + tf} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

            {/* Gauge + Indicators */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div className="fade-in" style={{ ...GLASS, padding: '20px' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: C.text3, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>Prediction</span>
                  {analysis.regime && (() => {
                    const r = analysis.regime;
                    const isUp = r === 'TRENDING_UP';
                    const isDown = r === 'TRENDING_DOWN';
                    const isRanging = r === 'RANGING';
                    const isVolatile = r === 'VOLATILE';
                    
                    const adx = analysis.trend?.find((i) => i.name.includes('ADX'))?.value;
                    const adxText = typeof adx === 'number' ? ` (ADX ${adx.toFixed(1)})` : '';
                    
                    let bg = '';
                    let anim = '';
                    let col = '';
                    if (isUp) { bg = `linear-gradient(135deg, ${C.green}40, transparent)`; anim = 'regime-up 3s ease infinite'; col = C.green; }
                    else if (isDown) { bg = `linear-gradient(135deg, ${C.red}40, transparent)`; anim = 'regime-down 3s ease infinite'; col = C.red; }
                    else if (isRanging) { bg = `linear-gradient(90deg, #64748b40, transparent)`; anim = 'regime-ranging 4s ease-in-out infinite'; col = '#94a3b8'; }
                    else if (isVolatile) { bg = `linear-gradient(135deg, ${C.amber}50, transparent)`; anim = 'regime-pulse 2s infinite'; col = C.amber; }
                    else { bg = `linear-gradient(135deg, ${C.cyan}50, transparent)`; anim = 'regime-lightning 2s infinite'; col = C.cyan; }
                    
                    return (
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', gap: 4,
                        fontSize: 10, fontWeight: 700, padding: '4px 10px', borderRadius: 8, textTransform: 'none', letterSpacing: 0,
                        background: bg, backgroundSize: '200% 200%',
                        animation: anim,
                        color: '#fff',
                        border: `1px solid ${col}60`,
                        boxShadow: `0 0 10px ${col}30`,
                      }}>
                        {isUp ? '📈 Trending Up' : isDown ? '📉 Trending Down' : isRanging ? '↔️ Ranging' : isVolatile ? '⚡ Volatile' : '💥 Breakout'}
                        {adxText && <span style={{ opacity: 0.8, fontWeight: 600, fontSize: 9 }}>{adxText}</span>}
                      </span>
                    );
                  })()}
                </div>
                <DirectionBanner direction={analysis.direction} score={analysis.score} confidence={analysis.confidence} />
                <div style={{ display: 'flex', justifyContent: 'center', margin: '4px 0' }}>
                  <Gauge score={analysis.score} confidence={analysis.confidence} />
                </div>
                <SignalBar buyCount={analysis.buyCount} neutralCount={analysis.neutralCount} sellCount={analysis.sellCount} />
              </div>

              <div className="fade-in fade-in-d1" style={{ ...GLASS, padding: '20px', maxHeight: 440, overflowY: 'auto' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: C.text3, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 14 }}>
                  Indicator Breakdown <span style={{ textTransform: 'none', color: C.text4, fontWeight: 600 }}>({analysis.totalIndicators ?? 20} indicators)</span>
                </div>
                <IndicatorGroup title="Oscillators"     items={analysis.oscillators} />
                <IndicatorGroup title="Moving Averages" items={analysis.movingAverages} />
                <IndicatorGroup title="Trend"           items={analysis.trend} />
              </div>
            </div>

            {/* Analyst Summary */}
            {analysis.summary && (
              <div className="fade-in fade-in-d2" style={{
                ...GLASS,
                borderLeft: `3px solid ${C.cyan}`,
                padding: '18px 22px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                  <span style={{ color: C.cyan, fontSize: 14 }}>✦</span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: C.text3, textTransform: 'uppercase', letterSpacing: '0.1em' }}>Analyst Summary</span>
                  <span style={{ marginLeft: 'auto', fontSize: 10, color: C.text4 }}>{new Date(analysis.timestamp).toLocaleTimeString([], { hour12: false })}</span>
                </div>
                <div style={{ fontSize: 13, color: C.text2, lineHeight: 1.8 }}>
                  {analysis.summary.split('\n').map((line: string, i: number) => {
                    if (!line.trim()) return <div key={i} style={{ height: 8 }} />;
                    // Headline (first line) - make it bold and prominent
                    if (i === 0) return <div key={i} style={{ fontWeight: 700, color: C.text1, fontSize: 14, marginBottom: 4 }}>{line}</div>;
                    // Risk line
                    if (line.startsWith('⚠')) return <div key={i} style={{ color: C.amber, fontSize: 12, fontWeight: 600, padding: '6px 10px', background: C.amberDim, borderRadius: 8, marginTop: 4 }}>{line}</div>;
                    // Regime context line
                    if (line.startsWith('Market regime:')) return <div key={i} style={{ color: C.violet, fontSize: 12, fontWeight: 600, padding: '6px 10px', background: `${C.violet}10`, border: `1px solid ${C.violet}25`, borderRadius: 8, marginTop: 4 }}>{line}</div>;
                    // Trading bias line
                    if (line.startsWith('📋')) return <div key={i} style={{ color: C.cyan, fontSize: 13, fontWeight: 600, padding: '8px 12px', background: C.cyanDim, border: `1px solid ${C.cyan}20`, borderRadius: 8, marginTop: 4 }}>{line}</div>;
                    // VWAP line
                    if (line.startsWith('VWAP')) return <div key={i} style={{ color: C.text2, fontSize: 12, fontStyle: 'italic', marginBottom: 2 }}>📊 {line}</div>;
                    // Normal lines
                    return <div key={i} style={{ marginBottom: 2 }}>{line}</div>;
                  })}
                </div>
              </div>
            )}

            {/* Key Levels */}
            <div className="fade-in fade-in-d3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
              {[
                { label: 'RSI(14)', value: analysis.oscillators?.find(o => o.name.startsWith('RSI'))?.value, warn: (v: number) => v > 70 ? 'Overbought' : v < 30 ? 'Oversold' : 'Normal', color: (v: number) => v > 70 || v < 30 ? C.amber : C.text2 },
                { label: 'MACD Line', value: analysis.oscillators?.find(o => o.name.startsWith('MACD'))?.value, warn: (v: number) => v > 0 ? 'Bullish' : v < 0 ? 'Bearish' : 'Flat', color: (v: number) => v > 0 ? C.green : v < 0 ? C.red : C.text2 },
                { label: 'ADX(14)', value: analysis.trend?.find(t => t.name.startsWith('ADX'))?.value, warn: (v: number) => v > 25 ? 'Trending' : v < 20 ? 'Ranging' : 'Weak', color: (v: number) => v > 25 ? C.cyan : C.text2 },
              ].map(({ label, value, warn, color }) => (
                <div key={label} style={{ ...GLASS, padding: '12px 14px' }}>
                  <div style={{ fontSize: 9, color: C.text4, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>{label}</div>
                  <div style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 22, fontWeight: 800, color: typeof value === 'number' && !isNaN(value) ? color(value) : C.text3 }}>
                    {typeof value === 'number' && !isNaN(value) ? value.toFixed(1) : '—'}
                  </div>
                  <div style={{ fontSize: 10, color: C.text3, marginTop: 2 }}>
                    {typeof value === 'number' && !isNaN(value) ? warn(value) : ''}
                  </div>
                </div>
              ))}
            </div>

            {/* Backtest */}
            <BacktestPanel symbol={symbol} tf={tf} />

            {/* Export & Signal History */}
            <div style={{ display: 'flex', gap: 8, padding: '12px 0' }}>
              <button onClick={exportCSV} className="hover-lift" style={{
                ...GLASS, padding: '8px 16px', cursor: 'pointer', border: `1px solid ${C.cyan}30`,
                color: C.cyan, fontSize: 11, fontWeight: 700, borderRadius: 8,
                display: 'flex', alignItems: 'center', gap: 6,
              }}>
                📥 Export CSV
              </button>
              <button onClick={() => {
                if (!analysis) return;
                const text = `${analysis.symbol} ${TIMEFRAME_LABELS[analysis.timeframe]} - ${analysis.direction} (${analysis.confidence})\nScore: ${analysis.score.toFixed(1)} | Regime: ${analysis.regime}\nPrice: $${analysis.price.toFixed(2)}\n${analysis.buyCount} Buy / ${analysis.sellCount} Sell / ${analysis.neutralCount} Neutral\n\nGenerated by Infinity Signal v2.2.0`;
                navigator.clipboard.writeText(text).catch(() => {});
              }} className="hover-lift" style={{
                ...GLASS, padding: '8px 16px', cursor: 'pointer', border: `1px solid ${C.border}`,
                color: C.text3, fontSize: 11, fontWeight: 700, borderRadius: 8,
                display: 'flex', alignItems: 'center', gap: 6,
              }}>
                📋 Copy Summary
              </button>
            </div>

            {/* Signal History */}
            <SignalHistoryPanel symbol={symbol} />
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200, color: C.text4, fontSize: 13 }}>
            No analysis available for this timeframe
          </div>
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Search
// ══════════════════════════════════════════════════════════════════════════════
function Search({ onSelect }: { onSelect: (s: string) => void }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Instrument[]>([]);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!q.trim()) return;
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        if (r.ok) { const d = await r.json(); setResults(Array.isArray(d) ? d.slice(0, 10) : []); setOpen(true); }
      } catch { /**/ }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  return (
    <div ref={ref} style={{ position: 'relative', width: 260 }}>
      <input
        value={q}
        onChange={e => {
          const val = e.target.value;
          setQ(val);
          if (!val.trim()) {
            setResults([]);
            setOpen(false);
          }
        }}
        onFocus={() => results.length > 0 && setOpen(true)}
        placeholder="🔍  Search ticker..."
        style={{
          width: '100%', padding: '7px 14px',
          background: 'rgba(255,255,255,0.04)', border: `1px solid ${C.border}`,
          borderRadius: 10, fontSize: 12, color: C.text1, outline: 'none',
          fontFamily: 'var(--font-mono), monospace',
          boxSizing: 'border-box',
          transition: 'border-color 200ms, box-shadow 200ms',
        }}
        onFocusCapture={e => { e.currentTarget.style.borderColor = `${C.cyan}50`; e.currentTarget.style.boxShadow = `0 0 12px ${C.cyanGlow}`; }}
        onBlurCapture={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.boxShadow = 'none'; }}
      />
      {open && results.length > 0 && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 4,
          ...GLASS, overflow: 'hidden', zIndex: 100,
        }}>
          {results.map(r => (
            <button key={r.symbol} onClick={() => { onSelect(r.symbol); setQ(''); setOpen(false); }}
              style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'transparent', border: 'none', borderBottom: `1px solid ${C.border}`, cursor: 'pointer', transition: 'background 150ms' }}
              onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = C.cardHover}
              onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = 'transparent'}
            >
              <span style={{ fontFamily: 'var(--font-mono), monospace', fontWeight: 700, fontSize: 12, color: C.cyan }}>{r.symbol}</span>
              <span style={{ fontSize: 11, color: C.text3, marginLeft: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 140 }}>{r.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Main App
// ══════════════════════════════════════════════════════════════════════════════
export default function App() {
  const [selected, setSelected] = useState<string | null>(null);
  const [showScan, setShowScan] = useState(false);
  const [clock, setClock] = useState('');

  useEffect(() => {
    const t = () => setClock(new Date().toLocaleTimeString([], { hour12: false }));
    t();
    const id = setInterval(t, 1000);
    return () => clearInterval(id);
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      const allSymbols = ALL_INSTRUMENTS.map(i => i.symbol);
      const currentIdx = selected ? allSymbols.indexOf(selected) : -1;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const next = currentIdx < allSymbols.length - 1 ? currentIdx + 1 : 0;
        setSelected(allSymbols[next]);
        setShowScan(false);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prev = currentIdx > 0 ? currentIdx - 1 : allSymbols.length - 1;
        setSelected(allSymbols[prev]);
        setShowScan(false);
      } else if (e.key === 'Escape') {
        setSelected(null);
        setShowScan(false);
      } else if ((e.key === 's' || e.key === 'S') && !e.ctrlKey && !e.metaKey) {
        setShowScan(prev => !prev);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [selected]);

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: C.bg, color: C.text1, fontFamily: 'Inter, system-ui, sans-serif', overflow: 'hidden' }}>

      {/* ── Navbar ── */}
      <nav className="glass-strong" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 20px', height: 52, borderBottom: `1px solid ${C.border}`, flexShrink: 0, zIndex: 10, borderRadius: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 32, height: 32, borderRadius: 10, background: 'linear-gradient(135deg, #06d6e0, #8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 20px rgba(6,214,224,0.25)' }}>
            <span style={{ color: '#fff', fontSize: 16, fontWeight: 900 }}>∞</span>
          </div>
          <div>
            <div className="gradient-text" style={{ fontSize: 14, fontWeight: 800, letterSpacing: '-0.01em' }}>InfinityPulse</div>
            <div style={{ fontSize: 9, color: C.text4, letterSpacing: '0.15em', textTransform: 'uppercase', fontWeight: 600, marginTop: -1 }}>Technical Analysis</div>
          </div>
        </div>

        <Search onSelect={s => { setSelected(s); setShowScan(false); }} />

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* Scan All Button */}
          <button onClick={() => setShowScan(prev => !prev)} style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '6px 14px', borderRadius: 8,
            background: showScan ? C.violetDim : 'rgba(255,255,255,0.03)',
            border: `1px solid ${showScan ? `${C.violet}40` : C.border}`,
            color: showScan ? C.violet : C.text3,
            fontSize: 11, fontWeight: 700, cursor: 'pointer',
            transition: 'all 200ms',
            fontFamily: 'var(--font-mono), monospace',
          }}
            onMouseEnter={e => { if (!showScan) { (e.currentTarget as HTMLElement).style.color = C.violet; (e.currentTarget as HTMLElement).style.borderColor = `${C.violet}30`; }}}
            onMouseLeave={e => { if (!showScan) { (e.currentTarget as HTMLElement).style.color = C.text3; (e.currentTarget as HTMLElement).style.borderColor = C.border; }}}
          >
            <span style={{ fontSize: 13 }}>⬡</span> Scan All
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '5px 12px', background: `${C.green}08`, border: `1px solid ${C.green}25`, borderRadius: 20 }}>
            <span className="pulse-dot" style={{ width: 6, height: 6, borderRadius: '50%', background: C.green, boxShadow: `0 0 8px ${C.green}`, display: 'inline-block' }} />
            <span style={{ fontSize: 10, fontFamily: 'var(--font-mono), monospace', fontWeight: 700, color: C.green, letterSpacing: '0.12em' }}>LIVE</span>
          </div>
          <span style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 12, color: C.text3, minWidth: 60, textAlign: 'right' }}>{clock}</span>
        </div>
      </nav>

      {/* ── Body ── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

        {/* Sidebar */}
        <aside style={{ width: 272, flexShrink: 0, background: C.sidebar, borderRight: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{ padding: '12px 16px 10px', borderBottom: `1px solid ${C.border}` }}>
            <div style={{ fontSize: 9, fontWeight: 700, color: C.text4, textTransform: 'uppercase', letterSpacing: '0.12em' }}>Watchlist</div>
          </div>
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {(() => { let globalIdx = 0; return CATEGORIES.map(([cat, instruments]) => (
              <div key={cat}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 16px 6px' }}>
                  <span style={{ fontSize: 9, fontWeight: 700, color: C.text4, textTransform: 'uppercase', letterSpacing: '0.1em', whiteSpace: 'nowrap' }}>{cat}</span>
                  <span style={{ fontSize: 9, fontWeight: 600, color: C.text4, background: 'rgba(255,255,255,0.04)', borderRadius: 4, padding: '1px 6px' }}>{instruments.length}</span>
                  <div style={{ flex: 1, height: 1, background: C.border }} />
                </div>
                {instruments.map((inst) => (
                  <WatchlistRow key={inst.symbol} instrument={inst} isSelected={selected === inst.symbol} onClick={() => { setSelected(inst.symbol); setShowScan(false); }} index={globalIdx++} />
                ))}
              </div>
            )); })()}
          </div>
        </aside>

        {/* Main Panel */}
        <main style={{ flex: 1, overflow: 'hidden', background: C.bg }}>
          {showScan ? (
            <ScanAllHeatmap onSelect={s => { setSelected(s); setShowScan(false); }} onClose={() => setShowScan(false)} />
          ) : selected ? (
            <InstrumentDetail key={selected} symbol={selected} />
          ) : (
            /* ── Landing Page ── */
            <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ textAlign: 'center', maxWidth: 420, padding: 32 }}>
                <div className="logo-float" style={{
                  width: 72, height: 72, borderRadius: 18,
                  background: 'linear-gradient(135deg, rgba(6,214,224,0.12), rgba(139,92,246,0.12))',
                  border: `1px solid ${C.cyan}15`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  margin: '0 auto 28px',
                  boxShadow: `0 0 50px rgba(6,214,224,0.06)`,
                }}>
                  <span style={{ fontSize: 32, background: 'linear-gradient(135deg, #06d6e0, #8b5cf6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>∞</span>
                </div>
                <h2 className="gradient-text" style={{ fontSize: 22, fontWeight: 800, margin: '0 0 12px' }}>Select an Instrument</h2>
                <p className="fade-in" style={{ fontSize: 13, color: C.text3, lineHeight: 1.7, margin: '0 0 28px' }}>
                  Choose from the watchlist or search any ticker to see real-time multi-timeframe technical analysis, predictions, and backtest verification.
                </p>
                <div className="fade-in fade-in-d1" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                  {['SPY', 'NVDA', 'GLD', 'QQQ', 'TSLA', 'BTC-USD', 'ETH-USD', 'SOL-USD', 'AAPL'].map(s => (
                    <button key={s} onClick={() => setSelected(s)} className="hover-lift" style={{
                      padding: '7px 16px', borderRadius: 10,
                      ...GLASS,
                      fontSize: 12, fontFamily: 'var(--font-mono), monospace', fontWeight: 700,
                      color: C.text2, cursor: 'pointer', transition: 'all 200ms',
                    }}
                      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = C.cyan; (e.currentTarget as HTMLElement).style.borderColor = `${C.cyan}35`; (e.currentTarget as HTMLElement).style.boxShadow = `0 0 16px ${C.cyanGlow}`; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = C.text2; (e.currentTarget as HTMLElement).style.borderColor = C.border; (e.currentTarget as HTMLElement).style.boxShadow = '0 4px 24px rgba(0,0,0,0.2)'; }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <div className="fade-in fade-in-d3" style={{ marginTop: 24, fontSize: 11, color: C.text4 }}>
                  Press <span style={{ fontFamily: 'var(--font-mono), monospace', color: C.text3, background: 'rgba(255,255,255,0.04)', padding: '2px 6px', borderRadius: 4 }}>S</span> to scan all instruments • <span style={{ fontFamily: 'var(--font-mono), monospace', color: C.text3, background: 'rgba(255,255,255,0.04)', padding: '2px 6px', borderRadius: 4 }}>↑↓</span> to navigate
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

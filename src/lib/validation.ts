import type { Timeframe, SignalDirection, MarketRegime } from './types';

export const VALID_TIMEFRAMES: readonly Timeframe[] = [
  '15Min',
  '1Hour',
  '4Hour',
  '1Day',
  '3Day',
  '1Week',
  '1Month',
] as const;

export const VALID_DIRECTIONS: readonly SignalDirection[] = [
  'STRONG_BUY',
  'BUY',
  'NEUTRAL',
  'SELL',
  'STRONG_SELL',
] as const;

export const VALID_CONFIDENCES = ['LOW', 'MEDIUM', 'HIGH'] as const;

export const VALID_REGIMES: readonly MarketRegime[] = [
  'TRENDING_UP',
  'TRENDING_DOWN',
  'RANGING',
  'VOLATILE',
  'BREAKOUT',
] as const;

const STOCK_SYMBOL_RE = /^[A-Z0-9]{1,10}(?:\.[A-Z0-9]{1,3})?$/;
const CRYPTO_SYMBOL_RE = /^[A-Z0-9]{2,10}(?:-|\/)USD$/;

/**
 * Validates and normalizes an equity or crypto ticker symbol.
 * Prevents path traversal, query injection, and invalid characters in upstream API URLs.
 */
export function validateSymbol(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed || trimmed.length > 16) return null;
  if (trimmed.includes('..') || /[\s?#&%\\]/.test(trimmed)) return null;
  if (STOCK_SYMBOL_RE.test(trimmed) || CRYPTO_SYMBOL_RE.test(trimmed)) {
    return trimmed;
  }
  return null;
}

/**
 * Validates a timeframe query parameter against the strict Timeframe allowlist.
 */
export function validateTimeframe(
  raw: string | null | undefined,
  fallback: Timeframe = '1Hour'
): Timeframe | null {
  if (raw == null || raw.trim() === '') return fallback;
  const trimmed = raw.trim();
  if ((VALID_TIMEFRAMES as readonly string[]).includes(trimmed)) {
    return trimmed as Timeframe;
  }
  return null;
}

/**
 * Parses and bounds an integer parameter safely.
 */
export function parseBoundedInt(
  raw: string | null | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  if (raw == null || raw.trim() === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

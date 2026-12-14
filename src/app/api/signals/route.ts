import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import {
  validateSymbol,
  validateTimeframe,
  parseBoundedInt,
  VALID_DIRECTIONS,
  VALID_CONFIDENCES,
  VALID_REGIMES,
} from '@/lib/validation';

const HISTORY_FILE = path.join(process.cwd(), 'data', 'signal-history.json');

export interface SignalRecord {
  id: string;
  timestamp: string;
  symbol: string;
  timeframe: string;
  direction: string;
  score: number;
  confidence: string;
  regime: string;
  price: number;
  buyCount: number;
  sellCount: number;
  neutralCount: number;
}

let writeQueue: Promise<void> = Promise.resolve();

async function ensureDir() {
  const dir = path.dirname(HISTORY_FILE);
  try { await fs.mkdir(dir, { recursive: true }); } catch {}
}

async function readHistory(): Promise<SignalRecord[]> {
  try {
    const data = await fs.readFile(HISTORY_FILE, 'utf-8');
    const parsed = JSON.parse(data);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeHistory(records: SignalRecord[]) {
  await ensureDir();
  // Keep last 2000 records max
  const trimmed = records.slice(-2000);
  await fs.writeFile(HISTORY_FILE, JSON.stringify(trimmed, null, 2));
}

// GET — read signal history (optional ?symbol= filter)
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawSymbol = searchParams.get('symbol');
  let symbol: string | null = null;
  if (rawSymbol !== null && rawSymbol.trim() !== '') {
    symbol = validateSymbol(rawSymbol);
    if (!symbol) {
      return NextResponse.json({ error: 'Invalid symbol filter' }, { status: 400 });
    }
  }

  const limit = parseBoundedInt(searchParams.get('limit'), 100, 1, 500);

  let records = await readHistory();
  if (symbol) records = records.filter(r => r.symbol === symbol);
  records = records.slice(-limit).reverse(); // newest first

  return NextResponse.json({ signals: records, total: records.length });
}

// POST — log a new signal
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }

    const symbol = validateSymbol(body.symbol);
    const timeframe = validateTimeframe(body.timeframe, '1Hour');
    if (!symbol || !timeframe) {
      return NextResponse.json({ error: 'Invalid symbol or timeframe' }, { status: 400 });
    }

    if (
      !(VALID_DIRECTIONS as readonly string[]).includes(body.direction) ||
      !(VALID_CONFIDENCES as readonly string[]).includes(body.confidence) ||
      !(VALID_REGIMES as readonly string[]).includes(body.regime)
    ) {
      return NextResponse.json({ error: 'Invalid signal classification' }, { status: 400 });
    }

    if (
      typeof body.score !== 'number' || !Number.isFinite(body.score) ||
      typeof body.price !== 'number' || !Number.isFinite(body.price) || body.price < 0 ||
      typeof body.buyCount !== 'number' || !Number.isInteger(body.buyCount) || body.buyCount < 0 ||
      typeof body.sellCount !== 'number' || !Number.isInteger(body.sellCount) || body.sellCount < 0 ||
      typeof body.neutralCount !== 'number' || !Number.isInteger(body.neutralCount) || body.neutralCount < 0
    ) {
      return NextResponse.json({ error: 'Invalid numeric fields' }, { status: 400 });
    }

    const record: SignalRecord = {
      id: `${symbol}-${timeframe}-${Date.now()}`,
      timestamp: new Date().toISOString(),
      symbol,
      timeframe,
      direction: body.direction,
      score: body.score,
      confidence: body.confidence,
      regime: body.regime,
      price: body.price,
      buyCount: body.buyCount,
      sellCount: body.sellCount,
      neutralCount: body.neutralCount,
    };

    let responsePayload: { logged: boolean; reason?: string; record?: SignalRecord } = { logged: false };

    const op = writeQueue.then(async () => {
      const history = await readHistory();
      // Don't log duplicate signals within 5 minutes
      const recent = history.filter(r => r.symbol === record.symbol && r.timeframe === record.timeframe);
      const lastSame = recent[recent.length - 1];
      if (lastSame) {
        const elapsed = Date.now() - new Date(lastSame.timestamp).getTime();
        if (elapsed < 5 * 60 * 1000 && lastSame.direction === record.direction) {
          responsePayload = { logged: false, reason: 'duplicate' };
          return;
        }
      }

      history.push(record);
      await writeHistory(history);
      responsePayload = { logged: true, record };
    });

    writeQueue = op.catch(() => {});
    await op;

    return NextResponse.json(responsePayload);
  } catch {
    return NextResponse.json({ error: 'Failed to log signal' }, { status: 500 });
  }
}

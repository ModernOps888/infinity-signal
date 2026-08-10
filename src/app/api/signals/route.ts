import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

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

async function ensureDir() {
  const dir = path.dirname(HISTORY_FILE);
  try { await fs.mkdir(dir, { recursive: true }); } catch {}
}

async function readHistory(): Promise<SignalRecord[]> {
  try {
    const data = await fs.readFile(HISTORY_FILE, 'utf-8');
    return JSON.parse(data);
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
  const symbol = searchParams.get('symbol');
  const limit = parseInt(searchParams.get('limit') || '100');

  let records = await readHistory();
  if (symbol) records = records.filter(r => r.symbol === symbol);
  records = records.slice(-limit).reverse(); // newest first

  return NextResponse.json({ signals: records, total: records.length });
}

// POST — log a new signal
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const record: SignalRecord = {
      id: `${body.symbol}-${body.timeframe}-${Date.now()}`,
      timestamp: new Date().toISOString(),
      symbol: body.symbol,
      timeframe: body.timeframe,
      direction: body.direction,
      score: body.score,
      confidence: body.confidence,
      regime: body.regime,
      price: body.price,
      buyCount: body.buyCount,
      sellCount: body.sellCount,
      neutralCount: body.neutralCount,
    };

    const history = await readHistory();
    // Don't log duplicate signals within 5 minutes
    const recent = history.filter(r => r.symbol === record.symbol && r.timeframe === record.timeframe);
    const lastSame = recent[recent.length - 1];
    if (lastSame) {
      const elapsed = Date.now() - new Date(lastSame.timestamp).getTime();
      if (elapsed < 5 * 60 * 1000 && lastSame.direction === record.direction) {
        return NextResponse.json({ logged: false, reason: 'duplicate' });
      }
    }

    history.push(record);
    await writeHistory(history);

    return NextResponse.json({ logged: true, record });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to log signal' }, { status: 500 });
  }
}

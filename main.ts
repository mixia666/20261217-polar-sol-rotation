// Polar Night SOL Hourly Sprint — a defensive cross-sectional rotation bot.
//
// Idea: over a 3-day hourly window, raw buy-and-hold is beaten not by
// predicting tops but by (a) concentrating in the few assets already
// trending, and (b) stepping aside when nothing trends. Every 9 bars
// each symbol is scored by a blend of its 9-bar and 18-bar returns
// (short momentum weighted more, so the bot reacts within the window),
// and must also sit above its own 18-bar mean — a cheap trend filter
// that keeps falling knives out. The top 3 positive scorers are held
// in equal slices; if none qualify, the bot holds cash. Positions
// that drop out of the target are sold whole; buys go out on the next
// bar, once the sale proceeds are actually in cash. A market-wide
// guard also parks everything in cash when the median symbol is down
// more than 8% over 18 bars (a broad sell-off, not a rotation).
//
// Deterministic: no clock, no randomness, no environment reads.

import { BPS, runBars, type BarsState, type BuyInput, type OrderInput } from './vendor/makefun-bars.ts';

const REBALANCE_EVERY = 9;
const SHORT_LOOKBACK = 9;
const LONG_LOOKBACK = 18;
const MEAN_WINDOW = 18;
const TOP_N = 3;
const MAX_SLIPPAGE_BPS = 1000;
const CRASH_MEDIAN_BPS = -800; // median 18-bar return below -8% => cash

const history = new Map<string, (bigint | null)[]>();
let nextRebalance = LONG_LOOKBACK;
let entering: string[] | null = null;

const slots = (state: BarsState) =>
  Math.min(TOP_N, state.hello.caps.max_open_positions, state.hello.caps.max_orders_per_bar);

/** Return in bps between two closes, as a float for ranking only. */
function retBps(now: bigint, then: bigint): number {
  return Number(((now - then) * 1_000_000n) / then) / 100;
}

function scoreAt(symbol: string, seq: number): number | null {
  const closes = history.get(symbol)!;
  const now = closes[seq];
  const shortThen = closes[seq - SHORT_LOOKBACK];
  const longThen = closes[seq - LONG_LOOKBACK];
  if (now == null || shortThen == null || longThen == null) return null;
  // Trend filter: latest close above the 18-bar mean.
  let sum = 0n;
  let count = 0;
  for (let i = seq - MEAN_WINDOW + 1; i <= seq; i++) {
    const c = closes[i];
    if (c != null) {
      sum += c;
      count++;
    }
  }
  if (count < MEAN_WINDOW / 2) return null;
  if (now * BigInt(count) <= sum) return null;
  return 0.65 * retBps(now, shortThen) + 0.35 * retBps(now, longThen);
}

function medianCrash(seq: number, state: BarsState): boolean {
  const rets: number[] = [];
  for (const { symbol } of state.hello.symbols) {
    const closes = history.get(symbol)!;
    const now = closes[seq];
    const then = closes[seq - MEAN_WINDOW];
    if (now != null && then != null) rets.push(retBps(now, then));
  }
  if (rets.length === 0) return false;
  rets.sort((a, b) => a - b);
  const median = rets[Math.floor(rets.length / 2)];
  return median < CRASH_MEDIAN_BPS;
}

function target(state: BarsState, seq: number): string[] {
  if (medianCrash(seq, state)) return [];
  const scored: { symbol: string; score: number }[] = [];
  for (const { symbol } of state.hello.symbols) {
    const score = scoreAt(symbol, seq);
    if (score !== null && score > 0) scored.push({ symbol, score });
  }
  scored.sort((a, b) => b.score - a.score || (a.symbol < b.symbol ? -1 : 1));
  return scored.slice(0, slots(state)).map((x) => x.symbol);
}

function buys(state: BarsState, symbols: readonly string[]): BuyInput[] {
  const { caps, fees } = state.hello;
  const room = slots(state) - state.positions.size;
  const coming = symbols
    .filter((s) => !state.positions.has(s) && state.close(s) !== null)
    .slice(0, room > 0 ? room : 0);
  if (coming.length === 0) return [];
  const even = state.cash / BigInt(coming.length);
  const byWeight = (BigInt(caps.max_weight_bps) * state.equity) / BPS;
  const slice = even < byWeight ? even : byWeight;
  if (slice === 0n || slice < BigInt(fees.min_notional_quote_units)) return [];
  return coming.map((symbol) => ({
    side: 'buy' as const,
    symbol,
    notional_quote_units: slice,
    max_slippage_bps: MAX_SLIPPAGE_BPS,
  }));
}

await runBars({
  onHello(state) {
    nextRebalance = Math.max(LONG_LOOKBACK, state.warmupBars);
  },
  onBatch(state, batch) {
    for (const { symbol } of state.hello.symbols) {
      const closes = history.get(symbol) ?? [];
      closes.push(state.close(symbol));
      history.set(symbol, closes);
    }
    if (entering !== null) {
      const orders = buys(state, entering);
      entering = null;
      return orders;
    }
    if (batch.seq < nextRebalance) return [];
    nextRebalance = batch.seq + REBALANCE_EVERY;
    const want = target(state, batch.seq);
    const sells: OrderInput[] = [...state.positions]
      .filter(([symbol]) => !want.includes(symbol))
      .map(([symbol, p]) => ({
        side: 'sell' as const,
        symbol,
        qty: p.qty,
        max_slippage_bps: MAX_SLIPPAGE_BPS,
      }));
    if (sells.length === 0) return buys(state, want);
    entering = want;
    return sells;
  },
});

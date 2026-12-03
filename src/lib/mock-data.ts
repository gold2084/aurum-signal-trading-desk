import type { ChatMessage, Market, Opportunity } from "./trading-types";
import { liquidationPrice } from "./trading-engine";

export const INITIAL_MARKETS: Market[] = [
  { symbol: "BTCUSDT", name: "Bitcoin", price: 97284.42, change24h: 2.41, volume: 38_420_000_000, high: 98642.1, low: 94220.4, kind: "CRYPTO", precision: 2 },
  { symbol: "ETHUSDT", name: "Ethereum", price: 3418.76, change24h: 1.86, volume: 18_250_000_000, high: 3492.3, low: 3298.5, kind: "CRYPTO", precision: 2 },
  { symbol: "SOLUSDT", name: "Solana", price: 214.38, change24h: -1.24, volume: 5_840_000_000, high: 221.7, low: 208.4, kind: "CRYPTO", precision: 2 },
  { symbol: "PAXGUSDT", name: "PAX Gold", price: 4186.24, change24h: 0.64, volume: 84_200_000, high: 4212.8, low: 4134.6, kind: "GOLD", precision: 2 },
  { symbol: "XAUTUSDT", name: "Tether Gold", price: 4191.08, change24h: 0.58, volume: 42_600_000, high: 4219.4, low: 4140.2, kind: "GOLD", precision: 2 },
  { symbol: "GC=F", name: "Gold Futures", price: 4204.7, change24h: 0.71, volume: 192_400_000, high: 4231.5, low: 4158.3, kind: "GOLD", precision: 1 },
];

const scannerSeeds = [
  ["ETHUSDT", "LONG", 9.2, 84, 78, 50, 10, -1.8, 4.6],
  ["SOLUSDT", "SHORT", 8.8, 81, 74, 25, 10, 2.4, -5.2],
  ["PAXGUSDT", "LONG", 8.6, 79, 82, 40, 5, -0.9, 2.2],
  ["BTCUSDT", "LONG", 8.4, 77, 76, 100, 5, -1.4, 3.8],
  ["XAUTUSDT", "LONG", 8.1, 75, 80, 40, 5, -0.8, 1.9],
  ["GC=F", "SHORT", 7.7, 72, 69, 40, 5, 1.1, -2.4],
] as const;

export function createOpportunities(markets: Market[]): Opportunity[] {
  return scannerSeeds.map(([symbol, side, score, kronos, winRate, margin, leverage, slPct, tpPct]) => {
    const market = markets.find((item) => item.symbol === symbol) ?? markets[0]!;
    const price = market.price;
    const sl = price * (1 + slPct / 100);
    const tp = price * (1 + tpPct / 100);
    return {
      id: `opp-${symbol}-${side}`,
      symbol,
      side,
      score,
      kronos,
      winRate,
      change24h: market.change24h,
      price,
      margin,
      leverage,
      sl,
      tp,
      selected: false,
    };
  });
}

export const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content: "Desk initialized. I’m monitoring MEXC perpetuals and tokenized gold across momentum, regime, sentiment, and 60-day pattern models.\n\nAsk for a market scan, a regime check, or a risk-reviewed trade plan. All execution is paper-only.",
  time: Date.now(),
};

export function copilotReply(prompt: string): string {
  const lower = prompt.toLowerCase();
  if (lower.includes("regime")) {
    return "## Crypto regime: risk-on, selectively\n\nBTC is holding above its 20-day value area while breadth improves across large caps. Volatility is elevated but orderly; gold remains in a separate defensive uptrend.\n\n| Signal | Reading | Desk bias |\n| --- | --- | --- |\n| BTC trend | +2.41% / 24h | LONG above $95,900 |\n| Market breadth | 68% positive | Constructive |\n| Volatility | 61st percentile | Normal risk |\n| Gold correlation | 0.18 | Diversifying |\n\n**Execution note:** Favor pullbacks over chasing. Keep isolated leverage at or below 10x and risk no more than 2% of equity per idea.";
  }
  if (lower.includes("sentiment") || lower.includes("30-day")) {
    return "## 30-day sentiment ledger\n\nAggregate sentiment is **constructive, not euphoric**. Developer activity and spot-led flows support majors, while funding remains below crowded levels.\n\n- **BTC:** 72/100 — accumulation, positive spot premium\n- **ETH:** 76/100 — improving breadth and staking inflows\n- **SOL:** 58/100 — high beta with elevated intraday risk\n- **Gold:** 81/100 — persistent safe-haven and real-rate support\n\nThe desk should avoid late entries after vertical moves and wait for model-confirmed retests.";
  }
  return "## Highest-conviction paper setups\n\nModels align on two liquid setups. Both use isolated margin and invalidation before entry.\n\n| Side | Market | Entry zone | Stop | Target | R:R |\n| --- | --- | --- | --- | --- | --- |\n| LONG | ETHUSDT | $3,405 – $3,425 | $3,357 | $3,576 | 2.5:1 |\n| SHORT | SOLUSDT | $214 – $217 | $219.52 | $203.21 | 2.2:1 |\n\n**Sizing:** $50 margin at 10x per position caps notional at $500. Kronos 12h agreement is 84% for ETH and 81% for SOL; 60-day analog win rates are 78% and 74%.\n\nPaper setups only — not financial advice.";
}

export function makeCandles(symbol: string, price: number, count = 48) {
  let seed = symbol.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const random = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const candles = [];
  let previous = price * 0.974;
  for (let index = 0; index < count; index += 1) {
    const drift = (price - previous) / (count - index);
    const open = previous;
    const close = index === count - 1 ? price : open + drift + (random() - 0.47) * price * 0.0032;
    const high = Math.max(open, close) + random() * price * 0.0016;
    const low = Math.min(open, close) - random() * price * 0.0016;
    candles.push({ time: Date.now() - (count - index) * 300_000, open, high, low, close, volume: 300 + random() * 1400 });
    previous = close;
  }
  return candles;
}

export function estimatedLiquidationFor(symbol: string, side: "LONG" | "SHORT", leverage: number, markets: Market[]) {
  const market = markets.find((item) => item.symbol === symbol);
  return market ? liquidationPrice(market.price, side, leverage) : 0;
}

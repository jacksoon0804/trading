import type { Signal } from "@/types";

const TICKERS = [
  "BTCUSDT", "ETHUSDT", "SOLUSDT", "NVDA", "AAPL", "TSLA",
  "AMD", "MSFT", "GOOGL", "AMZN", "META", "COIN",
];

const SIGNAL_TYPES: Signal["type"][] = ["BUY", "SELL", "SHORT"];

function randomBetween(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

function generatePrice(ticker: string): number {
  if (ticker.includes("BTC")) return randomBetween(62000, 68000);
  if (ticker.includes("ETH")) return randomBetween(3200, 3800);
  if (ticker.includes("SOL")) return randomBetween(140, 180);
  return randomBetween(100, 500);
}

export function generateSignal(ticker: string): Signal {
  const price = generatePrice(ticker);
  const type = SIGNAL_TYPES[Math.floor(Math.random() * SIGNAL_TYPES.length)];
  const slPct = randomBetween(0.015, 0.03);
  const tpPct = randomBetween(0.03, 0.08);

  let stopLoss: number;
  let takeProfit: number;

  if (type === "BUY") {
    stopLoss = price * (1 - slPct);
    takeProfit = price * (1 + tpPct);
  } else {
    stopLoss = price * (1 + slPct);
    takeProfit = price * (1 - tpPct);
  }

  return {
    id: `sig_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ticker,
    type,
    price: Math.round(price * 100) / 100,
    stopLoss: Math.round(stopLoss * 100) / 100,
    takeProfit: Math.round(takeProfit * 100) / 100,
    confidence: Math.round(randomBetween(72, 97)),
    timestamp: new Date().toISOString(),
    status: "active",
  };
}

export function generateSignalHistory(count = 12): Signal[] {
  const signals: Signal[] = [];
  const now = Date.now();

  for (let i = 0; i < count; i++) {
    const ticker = TICKERS[Math.floor(Math.random() * TICKERS.length)];
    const signal = generateSignal(ticker);
    signal.timestamp = new Date(now - i * 3600000 * randomBetween(1, 4)).toISOString();
    signal.status = i < 2 ? "active" : ["closed", "hit_tp", "hit_sl"][Math.floor(Math.random() * 3)] as Signal["status"];
    signals.push(signal);
  }

  return signals;
}

export function getLiveConfidence(): number {
  return Math.round(75 + Math.sin(Date.now() / 10000) * 12 + Math.random() * 8);
}

export function getOnlineUsersCount(min: number, max: number): number {
  const base = (min + max) / 2;
  const variance = (max - min) / 2;
  return Math.round(base + Math.sin(Date.now() / 30000) * variance * 0.6 + Math.random() * variance * 0.4);
}

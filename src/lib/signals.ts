import type { Signal } from "@/types";
import { getMarketCandles, getMarketQuote, normalizeMarketSymbol } from "@/lib/market-data";

type TradeStyle = "day" | "swing";

interface SignalOptions {
  interval?: string;
  tradeStyle?: TradeStyle;
}

const HISTORY_TICKERS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "AAPL", "NVDA", "TSLA"];

function roundPrice(value: number) {
  if (value >= 1000) return Math.round(value * 100) / 100;
  if (value >= 1) return Math.round(value * 10000) / 10000;
  return Math.round(value * 100000000) / 100000000;
}

function getSignalType(price: number, closes: number[]): Signal["type"] {
  if (closes.length < 4) return "BUY";

  const recent = closes.slice(-4);
  const first = recent[0];
  const last = recent[recent.length - 1];
  const movePct = first > 0 ? (last - first) / first : 0;

  if (movePct > 0.0025) return "BUY";
  if (movePct < -0.0025) return price > 0 ? "SHORT" : "SELL";
  return "SELL";
}

function getVolatilityPct(closes: number[], tradeStyle: TradeStyle) {
  if (closes.length < 2) return tradeStyle === "day" ? 0.012 : 0.025;

  const moves = closes.slice(1).map((close, index) => {
    const previous = closes[index];
    return previous > 0 ? Math.abs(close - previous) / previous : 0;
  });
  const averageMove = moves.reduce((sum, move) => sum + move, 0) / moves.length;
  const base = tradeStyle === "day" ? 0.009 : 0.02;
  const cap = tradeStyle === "day" ? 0.035 : 0.08;

  return Math.min(Math.max(averageMove * 2.5, base), cap);
}

function getConfidence(closes: number[]) {
  if (closes.length < 4) return 76;

  const recent = closes.slice(-6);
  const direction = recent[recent.length - 1] - recent[0];
  const alignedMoves = recent.slice(1).filter((close, index) => {
    const delta = close - recent[index];
    return direction >= 0 ? delta >= 0 : delta <= 0;
  }).length;

  return Math.min(96, Math.max(68, Math.round(68 + alignedMoves * 5)));
}

function buildSignalFromPrice(
  ticker: string,
  price: number,
  timestamp: string,
  closes: number[],
  tradeStyle: TradeStyle,
  status: Signal["status"] = "active"
): Signal {
  const normalized = normalizeMarketSymbol(ticker);
  const roundedPrice = roundPrice(price);
  const type = getSignalType(roundedPrice, closes);
  const volatilityPct = getVolatilityPct(closes, tradeStyle);
  const stopMultiplier = type === "BUY" ? 1 - volatilityPct : 1 + volatilityPct;
  const targetMultiplier =
    type === "BUY" ? 1 + volatilityPct * 1.8 : 1 - volatilityPct * 1.8;

  return {
    id: `sig_${Date.now()}_${normalized.displaySymbol}`,
    ticker: normalized.displaySymbol,
    type,
    price: roundedPrice,
    stopLoss: roundPrice(roundedPrice * stopMultiplier),
    takeProfit: roundPrice(roundedPrice * targetMultiplier),
    confidence: getConfidence(closes),
    timestamp,
    status,
  };
}

export async function generateSignal(
  ticker: string,
  options: SignalOptions = {}
): Promise<Signal> {
  const tradeStyle = options.tradeStyle || "day";
  const quote = await getMarketQuote(ticker);
  const candles = await getMarketCandles(ticker, options.interval || "1", 20).catch(() => []);
  const closes = candles
    .map((candle) => candle.close)
    .filter((close) => Number.isFinite(close) && close > 0);

  return {
    ...buildSignalFromPrice(ticker, quote.price, quote.timestamp, closes, tradeStyle),
    ticker: quote.symbol,
  };
}

export async function generateSignalHistory(
  count = 12,
  ticker?: string,
  options: SignalOptions = {}
): Promise<Signal[]> {
  const candidates = ticker ? [ticker] : HISTORY_TICKERS;
  const signals: Signal[] = [];

  for (const candidate of candidates) {
    if (signals.length >= count) break;

    try {
      const tradeStyle = options.tradeStyle || "day";
      const candles = await getMarketCandles(candidate, options.interval || "1", count).catch(
        () => []
      );

      if (candles.length > 0) {
        candles.slice(-count).forEach((candle, index, rows) => {
          const closes = rows
            .slice(0, index + 1)
            .map((row) => row.close)
            .filter((close) => Number.isFinite(close) && close > 0);
          const signal = buildSignalFromPrice(
            candidate,
            candle.close,
            new Date(candle.closeTime).toISOString(),
            closes,
            tradeStyle,
            index >= rows.length - 2 ? "active" : "closed"
          );
          signal.id = `sig_${candle.closeTime}_${signal.ticker}`;
          signals.unshift(signal);
        });
      } else {
        const signal = await generateSignal(candidate, options);
        signals.push(signal);
      }
    } catch {
      /* Ignore unavailable symbols so one provider failure does not blank the panel. */
    }
  }

  return signals.slice(0, count);
}

export function getLiveConfidence(): number {
  return Math.round(75 + Math.sin(Date.now() / 10000) * 12);
}

export function getOnlineUsersCount(min: number, max: number): number {
  const base = (min + max) / 2;
  const variance = (max - min) / 2;
  return Math.round(base + Math.sin(Date.now() / 30000) * variance * 0.6);
}

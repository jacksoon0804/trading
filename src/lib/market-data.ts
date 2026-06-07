export type MarketProvider = "mexc" | "stock";

export interface MarketQuote {
  symbol: string;
  provider: MarketProvider;
  price: number;
  timestamp: string;
}

export interface MarketCandle {
  openTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  closeTime: number;
}

const MEXC_BASE_URL = "https://api.mexc.com";
const YAHOO_BASE_URL = "https://query1.finance.yahoo.com";

const CRYPTO_PREFIXES = ["MEXC:", "BINANCE:", "CRYPTO:"];
const STOCK_PREFIXES = ["NASDAQ:", "NYSE:", "AMEX:"];

const MEXC_INTERVALS: Record<string, string> = {
  "1": "1m",
  "5": "5m",
  "15": "15m",
  "30": "30m",
  "60": "60m",
  "240": "4h",
  D: "1d",
  W: "1W",
  M: "1M",
};

export function normalizeMarketSymbol(symbol: string) {
  const upper = symbol.trim().toUpperCase();
  const matchingPrefix = [...CRYPTO_PREFIXES, ...STOCK_PREFIXES].find((prefix) =>
    upper.startsWith(prefix)
  );
  const raw = matchingPrefix ? upper.slice(matchingPrefix.length) : upper;
  const compact = raw.replace("/", "").replace("-", "");

  const provider: MarketProvider =
    CRYPTO_PREFIXES.some((prefix) => upper.startsWith(prefix)) ||
    compact.endsWith("USDT") ||
    compact.endsWith("USDC")
      ? "mexc"
      : "stock";

  return {
    provider,
    raw: compact,
    displaySymbol: provider === "mexc" ? compact : compact.replace(/[^A-Z.]/g, ""),
  };
}

export async function getMarketQuote(symbol: string): Promise<MarketQuote> {
  const normalized = normalizeMarketSymbol(symbol);

  if (normalized.provider === "mexc") {
    const params = new URLSearchParams({ symbol: normalized.raw });
    const res = await fetch(`${MEXC_BASE_URL}/api/v3/ticker/price?${params}`, {
      next: { revalidate: 10 },
    });

    if (!res.ok) {
      throw new Error(`MEXC quote failed for ${normalized.raw}: ${res.status}`);
    }

    const data = (await res.json()) as { symbol: string; price: string };
    const price = Number(data.price);

    if (!Number.isFinite(price) || price <= 0) {
      throw new Error(`MEXC returned an invalid quote for ${normalized.raw}`);
    }

    return {
      symbol: data.symbol || normalized.raw,
      provider: "mexc",
      price,
      timestamp: new Date().toISOString(),
    };
  }

  const params = new URLSearchParams({
    interval: "1m",
    range: "1d",
  });
  const res = await fetch(
    `${YAHOO_BASE_URL}/v8/finance/chart/${normalized.displaySymbol}?${params}`,
    { next: { revalidate: 10 } }
  );

  if (!res.ok) {
    throw new Error(`Stock quote failed for ${normalized.displaySymbol}: ${res.status}`);
  }

  const data = await res.json();
  const result = data?.chart?.result?.[0];
  const metaPrice = Number(result?.meta?.regularMarketPrice);
  const close = result?.indicators?.quote?.[0]?.close as Array<number | null> | undefined;
  const lastClose = close?.findLast((value) => typeof value === "number" && value > 0);
  const price = Number.isFinite(metaPrice) && metaPrice > 0 ? metaPrice : Number(lastClose);

  if (!Number.isFinite(price) || price <= 0) {
    throw new Error(`Stock provider returned an invalid quote for ${normalized.displaySymbol}`);
  }

  return {
    symbol: normalized.displaySymbol,
    provider: "stock",
    price,
    timestamp: new Date().toISOString(),
  };
}

export async function getMarketCandles(
  symbol: string,
  interval = "1",
  limit = 100
): Promise<MarketCandle[]> {
  const normalized = normalizeMarketSymbol(symbol);

  if (normalized.provider !== "mexc") {
    return [];
  }

  const params = new URLSearchParams({
    symbol: normalized.raw,
    interval: MEXC_INTERVALS[interval] || interval,
    limit: String(Math.min(Math.max(limit, 1), 1000)),
  });

  const res = await fetch(`${MEXC_BASE_URL}/api/v3/klines?${params}`, {
    next: { revalidate: 10 },
  });

  if (!res.ok) {
    throw new Error(`MEXC candles failed for ${normalized.raw}: ${res.status}`);
  }

  const rows = (await res.json()) as Array<
    [number, string, string, string, string, string, number, string]
  >;

  return rows.map((row) => ({
    openTime: row[0],
    open: Number(row[1]),
    high: Number(row[2]),
    low: Number(row[3]),
    close: Number(row[4]),
    volume: Number(row[5]),
    closeTime: row[6],
  }));
}

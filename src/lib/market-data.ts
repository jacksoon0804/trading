import { readFile } from "fs/promises";
import path from "path";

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

export interface MarketSymbol {
  symbol: string;
  rawSymbol?: string;
  label: string;
  baseAsset?: string;
  quoteAsset?: string;
  exchange?: string;
  name?: string;
  type: "crypto" | "stock";
}

const MEXC_BASE_URL = "https://api.mexc.com";
const YAHOO_BASE_URL = "https://query1.finance.yahoo.com";
const MARKET_SYMBOL_CACHE_PATH = path.join(process.cwd(), "data", "market-symbols.json");
let marketSymbolCache: MarketSymbol[] | null = null;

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

const MEXC_QUOTE_ASSETS = [
  "USDT",
  "USDC",
  "BTC",
  "ETH",
  "MX",
  "EUR",
  "BRL",
  "TRY",
  "TUSD",
  "FDUSD",
];

const FEATURED_STOCKS = [
  { symbol: "NVDA", name: "Nvidia Corp.", exchange: "NASDAQ" },
  { symbol: "AAPL", name: "Apple Inc.", exchange: "NASDAQ" },
  { symbol: "MSFT", name: "Microsoft Corp.", exchange: "NASDAQ" },
  { symbol: "AMZN", name: "Amazon.com Inc.", exchange: "NASDAQ" },
  { symbol: "GOOGL", name: "Alphabet Inc.", exchange: "NASDAQ" },
  { symbol: "GOOG", name: "Alphabet Inc.", exchange: "NASDAQ" },
  { symbol: "META", name: "Meta Platforms, Inc.", exchange: "NASDAQ" },
  { symbol: "TSLA", name: "Tesla, Inc.", exchange: "NASDAQ" },
  { symbol: "AMD", name: "Advanced Micro Devices", exchange: "NASDAQ" },
  { symbol: "AVGO", name: "Broadcom Inc.", exchange: "NASDAQ" },
  { symbol: "MU", name: "Micron Technology, Inc.", exchange: "NASDAQ" },
  { symbol: "PLTR", name: "Palantir Technologies Inc.", exchange: "NASDAQ" },
  { symbol: "COIN", name: "Coinbase Global, Inc.", exchange: "NASDAQ" },
  { symbol: "HOOD", name: "Robinhood Markets, Inc.", exchange: "NASDAQ" },
  { symbol: "BRK.A", name: "Berkshire Hathaway Inc.", exchange: "NYSE" },
  { symbol: "BRK.B", name: "Berkshire Hathaway Inc.", exchange: "NYSE" },
  { symbol: "JPM", name: "JPMorgan Chase & Co.", exchange: "NYSE" },
  { symbol: "BAC", name: "Bank of America Corporation", exchange: "NYSE" },
  { symbol: "V", name: "Visa Inc.", exchange: "NYSE" },
  { symbol: "MA", name: "Mastercard Incorporated", exchange: "NYSE" },
];

async function fetchWithTimeout(
  url: string,
  init: Parameters<typeof fetch>[1],
  timeoutMs: number
) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeStockExchange(exchange: string, symbol: string) {
  const value = exchange.toUpperCase();
  if (["Q", "NMS", "NGM", "NCM", "NAS", "NASDAQ"].includes(value)) return "NASDAQ";
  if (["N", "NYQ", "NYQGM", "NYS", "NYSE"].includes(value)) return "NYSE";
  if (["A", "P", "Z", "V", "ASE", "AMEX", "PCX", "ARCA", "BATS", "IEXG"].includes(value)) {
    return "AMEX";
  }
  return symbol.includes(".") ? "NYSE" : "NASDAQ";
}

function toStockMarketSymbol(symbol: string, exchange = ""): MarketSymbol {
  const upperSymbol = symbol.toUpperCase();
  const normalizedExchange = normalizeStockExchange(exchange, upperSymbol);

  return {
    symbol: `${normalizedExchange}:${upperSymbol}`,
    label: upperSymbol,
    name: upperSymbol,
    exchange: normalizedExchange,
    type: "stock",
  };
}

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

export async function getMexcSymbols(): Promise<MarketSymbol[]> {
  const [exchangeInfoResult, defaultSymbolsResult] = await Promise.allSettled([
    fetchWithTimeout(`${MEXC_BASE_URL}/api/v3/exchangeInfo`, {
      next: { revalidate: 3600 },
    }, 5000),
    fetchWithTimeout(`${MEXC_BASE_URL}/api/v3/defaultSymbols`, {
      next: { revalidate: 3600 },
    }, 5000),
  ]);

  if (
    exchangeInfoResult.status === "rejected" &&
    defaultSymbolsResult.status === "rejected"
  ) {
    throw new Error("MEXC symbols failed");
  }

  const symbolsByRaw = new Map<string, MarketSymbol>();

  if (exchangeInfoResult.status === "fulfilled" && exchangeInfoResult.value.ok) {
    const data = (await exchangeInfoResult.value.json()) as {
      symbols?: Array<{
        symbol: string;
        status?: string;
        baseAsset?: string;
        quoteAsset?: string;
        isSpotTradingAllowed?: boolean;
      }>;
    };

    for (const item of data.symbols || []) {
      const raw = item.symbol?.toUpperCase();
      const baseAsset = item.baseAsset?.toUpperCase();
      const quoteAsset = item.quoteAsset?.toUpperCase();

      if (!raw || !baseAsset || !quoteAsset) continue;
      if (item.isSpotTradingAllowed === false) continue;

      symbolsByRaw.set(raw, {
        symbol: `MEXC:${raw}`,
        label: `${baseAsset}/${quoteAsset}`,
        baseAsset,
        quoteAsset,
        type: "crypto",
      });
    }
  }

  if (defaultSymbolsResult.status === "fulfilled" && defaultSymbolsResult.value.ok) {
    const data = await defaultSymbolsResult.value.json();
    const rawSymbols = Array.isArray(data)
      ? data
      : Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data?.symbols)
      ? data.symbols
      : [];

    for (const value of rawSymbols) {
      const raw = String(value || "").toUpperCase();
      if (!raw || symbolsByRaw.has(raw)) continue;

      const quoteAsset =
        MEXC_QUOTE_ASSETS.find((quote) => raw.endsWith(quote)) || "USDT";
      const baseAsset = raw.endsWith(quoteAsset)
        ? raw.slice(0, -quoteAsset.length)
        : raw;

      symbolsByRaw.set(raw, {
        symbol: `MEXC:${raw}`,
        label: baseAsset ? `${baseAsset}/${quoteAsset}` : raw,
        baseAsset,
        quoteAsset,
        type: "crypto",
      });
    }
  }

  if (symbolsByRaw.size === 0) {
    throw new Error("MEXC returned no symbols");
  }

  return Array.from(symbolsByRaw.values())
    .sort((a, b) => {
      if (a.quoteAsset === "USDT" && b.quoteAsset !== "USDT") return -1;
      if (a.quoteAsset !== "USDT" && b.quoteAsset === "USDT") return 1;
      return a.label.localeCompare(b.label);
    });
}

export async function getCachedMarketSymbols(): Promise<MarketSymbol[]> {
  if (marketSymbolCache) return marketSymbolCache;

  try {
    const raw = await readFile(MARKET_SYMBOL_CACHE_PATH, "utf8");
    const data = JSON.parse(raw) as { symbols?: MarketSymbol[] };
    marketSymbolCache = Array.isArray(data.symbols) ? data.symbols : [];
    return marketSymbolCache;
  } catch {
    return [];
  }
}

export async function getStockSymbols(
  query = "",
  limit = 25
): Promise<MarketSymbol[]> {
  const trimmed = query.trim();

  if (!trimmed) {
    return FEATURED_STOCKS.slice(0, limit).map((item) => ({
      ...toStockMarketSymbol(item.symbol, item.exchange),
      name: item.name,
    }));
  }

  const params = new URLSearchParams({
    q: trimmed,
    quotesCount: String(Math.min(Math.max(limit, 1), 50)),
    newsCount: "0",
    enableFuzzyQuery: "true",
    quotesQueryId: "tss_match_phrase_query",
  });

  const res = await fetchWithTimeout(`${YAHOO_BASE_URL}/v1/finance/search?${params}`, {
    next: { revalidate: 300 },
  }, 3500);

  if (!res.ok) {
    return [];
  }

  const data = await res.json();
  const quotes = (data?.quotes || []) as Array<{
    symbol?: string;
    shortname?: string;
    longname?: string;
    exchange?: string;
    exchDisp?: string;
    quoteType?: string;
  }>;

  return quotes
    .filter((quote) => {
      const type = quote.quoteType?.toUpperCase();
      return quote.symbol && ["EQUITY", "ETF"].includes(type || "");
    })
    .map((quote) => {
      const item = toStockMarketSymbol(
        quote.symbol || "",
        quote.exchange || quote.exchDisp || ""
      );
      return {
        ...item,
        name: quote.shortname || quote.longname || item.label,
      };
    })
    .filter((item, index, rows) => {
      return rows.findIndex((row) => row.symbol === item.symbol) === index;
    })
    .slice(0, limit);
}

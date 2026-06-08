export type TrendingAssetType = "stock" | "crypto";
export type TrendingPeriod = "day" | "week";

export interface TrendingMarket {
  symbol: string;
  label: string;
  name: string;
  assetType: TrendingAssetType;
  price: number;
  changePercent: number;
  volume: number;
  volumeLabel: string;
  reason: string;
}

const MEXC_BASE_URL = "https://api.mexc.com";
const YAHOO_BASE_URL = "https://query1.finance.yahoo.com";
const STOCK_UNIVERSE = [
  "NVDA",
  "TSLA",
  "AAPL",
  "AMD",
  "PLTR",
  "COIN",
  "MARA",
  "RIOT",
  "SMCI",
  "MSFT",
  "META",
  "AMZN",
  "GOOGL",
  "NFLX",
  "AVGO",
  "INTC",
  "SOFI",
  "RIVN",
  "F",
  "BAC",
  "JPM",
  "NIO",
  "BABA",
  "SHOP",
  "UBER",
  "HOOD",
  "SNOW",
  "CRWD",
  "ARM",
  "MU",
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

function formatVolume(value: number) {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(Math.round(value));
}

function round(value: number, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function toStockSymbol(symbol: string) {
  const upper = symbol.toUpperCase();
  if (["BABA", "NIO"].includes(upper)) return `NYSE:${upper}`;
  return `NASDAQ:${upper}`;
}

function toCryptoLabel(symbol: string) {
  return symbol.endsWith("USDT")
    ? `${symbol.slice(0, -4)}/USDT`
    : symbol;
}

async function getDayCryptoTrending(limit: number): Promise<TrendingMarket[]> {
  const res = await fetchWithTimeout(`${MEXC_BASE_URL}/api/v3/ticker/24hr`, {
    next: { revalidate: 60 },
  }, 5000);

  if (!res.ok) throw new Error(`MEXC trending failed: ${res.status}`);

  const rows = (await res.json()) as Array<{
    symbol: string;
    lastPrice: string;
    priceChangePercent: string;
    quoteVolume: string;
  }>;

  return rows
    .filter((row) => row.symbol.endsWith("USDT"))
    .map((row) => ({
      symbol: `MEXC:${row.symbol}`,
      label: toCryptoLabel(row.symbol),
      name: toCryptoLabel(row.symbol),
      assetType: "crypto" as const,
      price: Number(row.lastPrice),
      changePercent: Number(row.priceChangePercent),
      volume: Number(row.quoteVolume),
      volumeLabel: `$${formatVolume(Number(row.quoteVolume))}`,
      reason: "Top 24h USDT volume",
    }))
    .filter((row) => Number.isFinite(row.price) && Number.isFinite(row.volume))
    .sort((a, b) => b.volume - a.volume)
    .slice(0, limit);
}

async function getWeekCryptoTrending(limit: number): Promise<TrendingMarket[]> {
  const dayLeaders = await getDayCryptoTrending(24);
  const rows = await Promise.allSettled(
    dayLeaders.map(async (item) => {
      const raw = item.symbol.replace("MEXC:", "");
      const params = new URLSearchParams({
        symbol: raw,
        interval: "1d",
        limit: "7",
      });
      const res = await fetchWithTimeout(`${MEXC_BASE_URL}/api/v3/klines?${params}`, {
        next: { revalidate: 300 },
      }, 4000);
      if (!res.ok) throw new Error(`MEXC weekly failed: ${raw}`);
      const candles = (await res.json()) as Array<
        [number, string, string, string, string, string, number, string]
      >;
      const firstOpen = Number(candles[0]?.[1]);
      const lastClose = Number(candles[candles.length - 1]?.[4]);
      const volume = candles.reduce((sum, candle) => sum + Number(candle[7]), 0);

      return {
        ...item,
        price: lastClose,
        changePercent: firstOpen > 0 ? round(((lastClose - firstOpen) / firstOpen) * 100) : 0,
        volume,
        volumeLabel: `$${formatVolume(volume)}`,
        reason: "Top 7d quote volume",
      };
    })
  );

  return rows
    .filter((row): row is PromiseFulfilledResult<TrendingMarket> => row.status === "fulfilled")
    .map((row) => row.value)
    .sort((a, b) => b.volume - a.volume)
    .slice(0, limit);
}

async function getYahooMostActiveStocks(limit: number): Promise<TrendingMarket[]> {
  const params = new URLSearchParams({
    formatted: "false",
    scrIds: "most_actives",
    count: String(limit),
  });
  const res = await fetchWithTimeout(
    `${YAHOO_BASE_URL}/v1/finance/screener/predefined/saved?${params}`,
    { next: { revalidate: 120 } },
    4500
  );

  if (!res.ok) throw new Error(`Yahoo screener failed: ${res.status}`);

  const data = await res.json();
  const quotes = data?.finance?.result?.[0]?.quotes as Array<Record<string, unknown>>;

  return (quotes || [])
    .map((quote) => {
      const symbol = String(quote.symbol || "");
      const volume = Number(quote.regularMarketVolume || 0);
      return {
        symbol: toStockSymbol(symbol),
        label: symbol,
        name: String(quote.shortName || quote.longName || symbol),
        assetType: "stock" as const,
        price: Number(quote.regularMarketPrice || 0),
        changePercent: Number(quote.regularMarketChangePercent || 0),
        volume,
        volumeLabel: formatVolume(volume),
        reason: "Most active by volume",
      };
    })
    .filter((row) => row.label && Number.isFinite(row.price) && row.volume > 0)
    .slice(0, limit);
}

async function getStockChartTrend(symbol: string): Promise<TrendingMarket> {
  const params = new URLSearchParams({
    interval: "1d",
    range: "5d",
  });
  const res = await fetchWithTimeout(`${YAHOO_BASE_URL}/v8/finance/chart/${symbol}?${params}`, {
    next: { revalidate: 300 },
  }, 3500);

  if (!res.ok) throw new Error(`Yahoo chart failed: ${symbol}`);

  const data = await res.json();
  const result = data?.chart?.result?.[0];
  const quote = result?.indicators?.quote?.[0];
  const closes = (quote?.close || []).filter((value: number | null) => value !== null);
  const volumes = (quote?.volume || []).filter((value: number | null) => value !== null);
  const first = Number(closes[0]);
  const last = Number(closes[closes.length - 1] || result?.meta?.regularMarketPrice);
  const volume = volumes.reduce((sum: number, value: number) => sum + value, 0);

  return {
    symbol: toStockSymbol(symbol),
    label: symbol,
    name: result?.meta?.shortName || symbol,
    assetType: "stock",
    price: last,
    changePercent: first > 0 ? round(((last - first) / first) * 100) : 0,
    volume,
    volumeLabel: formatVolume(volume),
    reason: "Top 5d volume watchlist",
  };
}

async function getWeekStockTrending(limit: number): Promise<TrendingMarket[]> {
  const results = await Promise.allSettled(STOCK_UNIVERSE.map(getStockChartTrend));

  return results
    .filter((row): row is PromiseFulfilledResult<TrendingMarket> => row.status === "fulfilled")
    .map((row) => row.value)
    .filter((row) => row.volume > 0)
    .sort((a, b) => b.volume - a.volume)
    .slice(0, limit);
}

export async function getTrendingMarkets(
  asset: "all" | TrendingAssetType = "all",
  period: TrendingPeriod = "day",
  limit = 8
) {
  const [stockResult, cryptoResult] = await Promise.allSettled([
    asset === "crypto"
      ? Promise.resolve([])
      : period === "week"
      ? getWeekStockTrending(limit)
      : getYahooMostActiveStocks(limit),
    asset === "stock"
      ? Promise.resolve([])
      : period === "week"
      ? getWeekCryptoTrending(limit)
      : getDayCryptoTrending(limit),
  ]);
  const stocks = stockResult.status === "fulfilled" ? stockResult.value : [];
  const crypto = cryptoResult.status === "fulfilled" ? cryptoResult.value : [];

  if (asset === "stock") return stocks;
  if (asset === "crypto") return crypto;

  return [...stocks.slice(0, Math.ceil(limit / 2)), ...crypto.slice(0, Math.floor(limit / 2))]
    .sort((a, b) => b.volume - a.volume)
    .slice(0, limit);
}

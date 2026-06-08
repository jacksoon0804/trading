import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const OUT_FILE = path.join(ROOT, "data", "market-symbols.json");
const MEXC_BASE_URL = "https://api.mexc.com";
const MEXC_STOCK_URLS = [
  process.env.MEXC_STOCKS_URL,
  "https://www.mexc.fm/stocks",
  "https://www.mexc.com/stocks",
].filter(Boolean);
const NASDAQ_LISTING_URLS = [
  "https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqlisted.txt",
  "https://www.nasdaqtrader.com/dynamic/SymDir/otherlisted.txt",
];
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
  ["NVDA", "Nvidia Corp.", "NASDAQ"],
  ["AAPL", "Apple Inc.", "NASDAQ"],
  ["MSFT", "Microsoft Corp.", "NASDAQ"],
  ["AMZN", "Amazon.com Inc.", "NASDAQ"],
  ["GOOGL", "Alphabet Inc.", "NASDAQ"],
  ["META", "Meta Platforms, Inc.", "NASDAQ"],
  ["TSLA", "Tesla, Inc.", "NASDAQ"],
  ["AMD", "Advanced Micro Devices", "NASDAQ"],
  ["BRK.B", "Berkshire Hathaway Inc.", "NYSE"],
  ["JPM", "JPMorgan Chase & Co.", "NYSE"],
];

async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125 Safari/537.36",
        accept: "application/json,text/plain,text/html,*/*",
        ...(options.headers || {}),
      },
    });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    return res;
  } finally {
    clearTimeout(timeout);
  }
}

function quoteFromRawSymbol(raw) {
  return MEXC_QUOTE_ASSETS.find((quote) => raw.endsWith(quote)) || "USDT";
}

function normalizeStockExchange(exchange, symbol) {
  const value = String(exchange || "").toUpperCase();
  if (["Q", "NMS", "NGM", "NCM", "NAS", "NASDAQ"].includes(value)) return "NASDAQ";
  if (["N", "NYQ", "NYS", "NYSE"].includes(value)) return "NYSE";
  if (["A", "P", "Z", "V", "ASE", "AMEX", "PCX", "ARCA", "BATS", "IEXG"].includes(value)) {
    return "AMEX";
  }
  return symbol.includes(".") ? "NYSE" : "NASDAQ";
}

function normalizeStockSymbol(symbol) {
  return String(symbol || "")
    .trim()
    .toUpperCase()
    .replace(/[$\s]/g, "")
    .replace(/-/g, ".");
}

function addCrypto(map, rawSymbol, baseAsset, quoteAsset, source) {
  const raw = String(rawSymbol || "").trim().toUpperCase();
  if (!raw) return;

  const quote = String(quoteAsset || quoteFromRawSymbol(raw)).toUpperCase();
  const base = String(
    baseAsset || (raw.endsWith(quote) ? raw.slice(0, -quote.length) : raw)
  ).toUpperCase();
  if (!base || !quote) return;

  map.set(`crypto:${raw}`, {
    symbol: `MEXC:${raw}`,
    rawSymbol: raw,
    label: `${base}/${quote}`,
    baseAsset: base,
    quoteAsset: quote,
    exchange: "MEXC",
    type: "crypto",
    source,
  });
}

function addStock(map, symbol, name, exchange, source) {
  const normalized = normalizeStockSymbol(symbol);
  if (!/^[A-Z][A-Z0-9.]{0,9}$/.test(normalized)) return;

  const normalizedExchange = normalizeStockExchange(exchange, normalized);
  map.set(`stock:${normalizedExchange}:${normalized}`, {
    symbol: `${normalizedExchange}:${normalized}`,
    rawSymbol: normalized,
    label: normalized,
    name: String(name || normalized).trim(),
    exchange: normalizedExchange,
    type: "stock",
    source,
  });
}

async function downloadMexcCrypto() {
  const map = new Map();

  const [exchangeInfoResult, defaultSymbolsResult] = await Promise.allSettled([
    fetchWithTimeout(`${MEXC_BASE_URL}/api/v3/exchangeInfo`, {}, 15000).then((res) =>
      res.json()
    ),
    fetchWithTimeout(`${MEXC_BASE_URL}/api/v3/defaultSymbols`, {}, 15000).then((res) =>
      res.json()
    ),
  ]);

  if (exchangeInfoResult.status === "fulfilled") {
    for (const item of exchangeInfoResult.value?.symbols || []) {
      if (item?.isSpotTradingAllowed === false) continue;
      addCrypto(
        map,
        item?.symbol,
        item?.baseAsset,
        item?.quoteAsset,
        "mexc:exchangeInfo"
      );
    }
  }

  if (defaultSymbolsResult.status === "fulfilled") {
    const data = defaultSymbolsResult.value;
    const symbols = Array.isArray(data)
      ? data
      : Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data?.symbols)
      ? data.symbols
      : [];

    for (const symbol of symbols) {
      addCrypto(map, symbol, "", "", "mexc:defaultSymbols");
    }
  }

  return [...map.values()].sort((a, b) => {
    if (a.quoteAsset === "USDT" && b.quoteAsset !== "USDT") return -1;
    if (a.quoteAsset !== "USDT" && b.quoteAsset === "USDT") return 1;
    return a.label.localeCompare(b.label);
  });
}

function extractJsonScript(html) {
  const match = html.match(
    /<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i
  );
  if (!match) return null;
  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
}

function walk(value, visitor, seen = new Set()) {
  if (!value || typeof value !== "object") return;
  if (seen.has(value)) return;
  seen.add(value);
  visitor(value);
  if (Array.isArray(value)) {
    for (const item of value) walk(item, visitor, seen);
    return;
  }
  for (const item of Object.values(value)) walk(item, visitor, seen);
}

async function scrapeMexcStocks() {
  const map = new Map();

  for (const url of MEXC_STOCK_URLS) {
    try {
      const html = await fetchWithTimeout(url, {}, 20000).then((res) => res.text());
      const data = extractJsonScript(html);
      if (!data) continue;

      walk(data, (node) => {
        const record = node;
        const symbol =
          record.symbol ||
          record.stockSymbol ||
          record.ticker ||
          record.code ||
          record.displaySymbol;
        const name =
          record.name ||
          record.stockName ||
          record.shortName ||
          record.longName ||
          record.companyName;
        if (!symbol || !name) return;
        addStock(
          map,
          symbol,
          name,
          record.exchange || record.market || record.exchangeName,
          "mexc:stocks-page"
        );
      });

      const visibleTextMatches = html.matchAll(
        /([A-Z][A-Za-z0-9.,&' -]{2,80?})<\/[^>]+>\s*<[^>]+[^>]*>([A-Z]{1,5}(?:\.[A-Z])?)/g
      );
      for (const match of visibleTextMatches) {
        addStock(map, match[2], match[1], "", "mexc:stocks-page-html");
      }

      if (map.size > 0) break;
    } catch (error) {
      console.warn(`MEXC stock scrape failed for ${url}: ${error.message}`);
    }
  }

  return [...map.values()].sort((a, b) => a.label.localeCompare(b.label));
}

async function downloadUsListings() {
  const map = new Map();

  for (const url of NASDAQ_LISTING_URLS) {
    try {
      const text = await fetchWithTimeout(url, {}, 20000).then((res) => res.text());
      const lines = text.split(/\r?\n/).filter(Boolean);
      const headers = lines.shift()?.split("|") || [];
      for (const line of lines) {
        if (line.startsWith("File Creation Time")) continue;
        const cells = line.split("|");
        const row = Object.fromEntries(headers.map((key, index) => [key, cells[index]]));
        const symbol = row["Symbol"] || row["ACT Symbol"];
        const name = row["Security Name"] || row["Company Name"];
        const exchange = row["Exchange"] || (url.includes("nasdaqlisted") ? "NASDAQ" : "");
        const testIssue = row["Test Issue"];
        if (testIssue === "Y") continue;
        addStock(map, symbol, name, exchange, "nasdaqtrader:symbol-directory");
      }
    } catch (error) {
      console.warn(`US listing download failed for ${url}: ${error.message}`);
    }
  }

  return [...map.values()].sort((a, b) => a.label.localeCompare(b.label));
}

function mergeStocks(...lists) {
  const map = new Map();
  for (const item of lists.flat()) {
    const key = `stock:${item.exchange}:${item.label}`;
    if (!map.has(key)) map.set(key, item);
  }
  for (const [symbol, name, exchange] of FEATURED_STOCKS) {
    addStock(map, symbol, name, exchange, "seed:featured");
  }
  return [...map.values()].sort((a, b) => a.label.localeCompare(b.label));
}

const crypto = await downloadMexcCrypto();
const mexcStocks = await scrapeMexcStocks();
const fallbackStocks = mexcStocks.length > 200 ? [] : await downloadUsListings();
const stocks = mergeStocks(mexcStocks, fallbackStocks);

const payload = {
  generatedAt: new Date().toISOString(),
  sources: {
    crypto: ["mexc:exchangeInfo", "mexc:defaultSymbols"],
    stocks: [
      ...(mexcStocks.length > 0 ? ["mexc:stocks-page"] : []),
      ...(fallbackStocks.length > 0 ? ["nasdaqtrader:symbol-directory"] : []),
      ...(stocks.length === FEATURED_STOCKS.length ? ["seed:featured"] : []),
    ],
  },
  counts: {
    crypto: crypto.length,
    stocks: stocks.length,
    total: crypto.length + stocks.length,
  },
  symbols: [...stocks, ...crypto],
};

await mkdir(path.dirname(OUT_FILE), { recursive: true });
await writeFile(OUT_FILE, `${JSON.stringify(payload, null, 2)}\n`, "utf8");

console.log(
  `Wrote ${payload.counts.total} symbols (${payload.counts.crypto} crypto, ${payload.counts.stocks} stocks) to ${path.relative(
    ROOT,
    OUT_FILE
  )}`
);

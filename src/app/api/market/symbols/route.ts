import { NextRequest, NextResponse } from "next/server";
import { getSession, subscriptionRequiredResponse } from "@/lib/auth";
import {
  getCachedMarketSymbols,
  getMexcSymbols,
  getStockSymbols,
  type MarketSymbol,
} from "@/lib/market-data";

function normalizeSearch(value: string) {
  return value.trim().toUpperCase().replace("/", "").replace("-", "");
}

function searchSymbols(symbols: MarketSymbol[], query: string) {
  const unique = new Map<string, MarketSymbol>();
  const source = query ? symbols : symbols;

  for (const item of source) {
    if (unique.has(item.symbol)) continue;
    const compactSymbol = item.symbol.replace(/^[A-Z]+:/, "").replace("/", "");
    const compactLabel = item.label.replace("/", "");
    const matches =
      !query ||
      compactSymbol.includes(query) ||
      compactLabel.includes(query) ||
      item.rawSymbol?.replace(".", "").includes(query) ||
      item.baseAsset?.includes(query) ||
      item.quoteAsset?.includes(query) ||
      item.name?.toUpperCase().includes(query);

    if (matches) unique.set(item.symbol, item);
  }

  return Array.from(unique.values()).sort((a, b) => {
    if (!query) return 0;
    return rankSymbol(a, query) - rankSymbol(b, query);
  });
}

function rankSymbol(item: MarketSymbol, query: string) {
  const raw = item.rawSymbol || item.symbol.replace(/^[A-Z]+:/, "");
  const compactRaw = raw.replace(".", "");
  const compactLabel = item.label.replace(".", "");

  if (item.type === "crypto" && item.baseAsset === query && item.quoteAsset === "USDT") {
    return 0;
  }
  if (item.type === "crypto" && raw === `${query}USDT`) return 1;
  if (item.label === query || compactLabel === query) return 2;
  if (raw === query || compactRaw === query) return 3;
  if (item.type === "stock" && item.label.startsWith(query)) return 4;
  if (item.type === "crypto" && item.baseAsset?.startsWith(query)) return 5;
  if (raw.startsWith(query) || compactRaw.startsWith(query)) return 6;
  if (item.name?.toUpperCase().startsWith(query)) return 7;
  return 20;
}

export async function GET(req: NextRequest) {
  const session = await getSession();
  const guard = subscriptionRequiredResponse(session);
  if (guard) return guard;

  const query = normalizeSearch(req.nextUrl.searchParams.get("q") || "");
  const limitParam = req.nextUrl.searchParams.get("limit");
  const limit =
    limitParam && limitParam !== "all" && Number.isFinite(Number(limitParam))
      ? Math.max(Math.round(Number(limitParam)), 1)
      : 80;

  try {
    const cachedSymbols = await getCachedMarketSymbols();
    if (cachedSymbols.length > 0) {
      const filtered = searchSymbols(cachedSymbols, query);
      return NextResponse.json({
        symbols: limitParam === "all" ? filtered : filtered.slice(0, limit),
        total: filtered.length,
        source: "cache",
      });
    }

    const [mexcResult, stockResult] = await Promise.allSettled([
      getMexcSymbols(),
      getStockSymbols(req.nextUrl.searchParams.get("q") || "", query ? 30 : 20),
    ]);
    const mexcSymbols = mexcResult.status === "fulfilled" ? mexcResult.value : [];
    const stockSymbols = stockResult.status === "fulfilled" ? stockResult.value : [];

    const filteredMexc = searchSymbols(mexcSymbols, query);

    const filteredStocks = query
      ? stockSymbols
      : stockSymbols.filter((stock) => {
          return !filteredMexc.some(
            (crypto) => crypto.baseAsset === stock.label && crypto.quoteAsset === "USDT"
          );
        });

    const filtered = [...filteredStocks, ...filteredMexc];

    if (filtered.length === 0 && mexcResult.status === "rejected" && stockResult.status === "rejected") {
      throw new Error("Unable to fetch market symbols");
    }

    return NextResponse.json({
      symbols: limitParam === "all" ? filtered : filtered.slice(0, limit),
      total: filtered.length,
      source: "live",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unable to fetch MEXC symbols",
      },
      { status: 502 }
    );
  }
}

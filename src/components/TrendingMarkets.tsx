"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Flame,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

type AssetFilter = "all" | "stock" | "crypto";
type PeriodFilter = "day" | "week";

interface TrendingMarket {
  symbol: string;
  label: string;
  name: string;
  assetType: "stock" | "crypto";
  price: number;
  changePercent: number;
  volumeLabel: string;
  reason: string;
}

interface TrendingMarketsProps {
  onSelect: (symbol: string, label: string) => void;
  currentTicker: string;
}

const ASSET_FILTERS: Array<{ value: AssetFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "stock", label: "Stocks" },
  { value: "crypto", label: "Crypto" },
];

const PERIOD_FILTERS: Array<{ value: PeriodFilter; label: string }> = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
];

function formatPrice(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "--";
  if (value >= 1000) {
    return value.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 2,
    });
  }
  if (value >= 1) {
    return value.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    });
  }
  return `$${value.toPrecision(4)}`;
}

export default function TrendingMarkets({
  onSelect,
  currentTicker,
}: TrendingMarketsProps) {
  const [asset, setAsset] = useState<AssetFilter>("all");
  const [period, setPeriod] = useState<PeriodFilter>("day");
  const [markets, setMarkets] = useState<TrendingMarket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshNonce, setRefreshNonce] = useState(0);

  const query = useMemo(() => {
    const params = new URLSearchParams({
      asset,
      period,
      limit: "8",
    });
    return params.toString();
  }, [asset, period]);

  useEffect(() => {
    let alive = true;

    async function fetchTrending() {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(`/api/market/trending?${query}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Unable to load market trends");
        if (alive) setMarkets(data.markets || []);
      } catch (err) {
        if (alive) {
          setMarkets([]);
          setError(err instanceof Error ? err.message : "Unable to load market trends");
        }
      } finally {
        if (alive) setLoading(false);
      }
    }

    fetchTrending();
    return () => {
      alive = false;
    };
  }, [query, refreshNonce]);

  return (
    <section className="glass-card min-w-0 p-4 sm:p-5">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 flex-none text-neon" />
            <h2 className="font-display text-base font-bold uppercase text-white">
              What&apos;s Hot
            </h2>
          </div>
          <p className="mt-1 text-xs text-cyber-silver">
            Highest volume markets traders are watching now.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-cyber-border bg-cyber-dark/60 p-1">
            {ASSET_FILTERS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setAsset(item.value)}
                className={`min-h-9 rounded-md px-3 text-xs font-semibold transition-colors ${
                  asset === item.value
                    ? "bg-neon text-cyber-darker"
                    : "text-cyber-silver hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex rounded-lg border border-cyber-border bg-cyber-dark/60 p-1">
            {PERIOD_FILTERS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setPeriod(item.value)}
                className={`min-h-9 rounded-md px-3 text-xs font-semibold transition-colors ${
                  period === item.value
                    ? "bg-neon/15 text-neon"
                    : "text-cyber-silver hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setRefreshNonce((value) => value + 1)}
            disabled={loading}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-cyber-border text-cyber-silver transition-colors hover:border-neon/60 hover:text-neon disabled:cursor-not-allowed disabled:opacity-60"
            aria-label="Refresh trending markets"
            title="Refresh trending markets"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      ) : (
        <div className="grid min-w-0 gap-2 md:grid-cols-2 xl:grid-cols-4">
          {loading && markets.length === 0
            ? Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  className="h-28 animate-pulse rounded-lg border border-cyber-border bg-cyber-dark/70"
                />
              ))
            : markets.length === 0
            ? (
                <div className="col-span-full rounded-lg border border-cyber-border bg-cyber-dark/70 px-4 py-3 text-sm text-cyber-silver">
                  No trending markets available right now.
                </div>
              )
            : markets.map((market) => {
                const isActive = currentTicker === market.symbol;
                const isUp = market.changePercent >= 0;
                const TrendIcon = isUp ? TrendingUp : TrendingDown;

                return (
                  <button
                    key={market.symbol}
                    type="button"
                    onClick={() => onSelect(market.symbol, market.label)}
                    className={`min-w-0 rounded-lg border p-3 text-left transition-all hover:-translate-y-0.5 hover:border-neon/60 hover:bg-neon/5 ${
                      isActive
                        ? "border-neon/70 bg-neon/10"
                        : "border-cyber-border bg-cyber-dark/70"
                    }`}
                  >
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="truncate font-display text-base font-bold text-white">
                            {market.label}
                          </span>
                          <span className="flex-none rounded bg-cyber-border px-2 py-0.5 text-[10px] font-semibold uppercase text-cyber-silver">
                            {market.assetType}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs text-cyber-silver">
                          {market.name}
                        </p>
                      </div>
                      <span
                        className={`flex flex-none items-center gap-1 text-sm font-bold ${
                          isUp ? "text-neon" : "text-red-400"
                        }`}
                      >
                        <TrendIcon className="h-4 w-4" />
                        {isUp ? "+" : ""}
                        {market.changePercent.toFixed(2)}%
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                      <div className="min-w-0 rounded-md bg-black/25 px-3 py-2">
                        <p className="text-cyber-silver">Price</p>
                        <p className="truncate font-mono font-semibold text-white">
                          {formatPrice(market.price)}
                        </p>
                      </div>
                      <div className="min-w-0 rounded-md bg-black/25 px-3 py-2">
                        <p className="flex items-center gap-1 text-cyber-silver">
                          <BarChart3 className="h-3.5 w-3.5" />
                          Volume
                        </p>
                        <p className="truncate font-mono font-semibold text-white">
                          {market.volumeLabel}
                        </p>
                      </div>
                    </div>

                    <p className="mt-3 truncate text-xs text-cyber-silver">
                      {market.reason}
                    </p>
                  </button>
                );
              })}
        </div>
      )}
    </section>
  );
}

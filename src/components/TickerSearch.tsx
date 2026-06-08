"use client";

import { useState, useRef, useEffect } from "react";
import { Search } from "lucide-react";

interface SearchTicker {
  symbol: string;
  label: string;
  type: "crypto" | "stock";
  name?: string;
  exchange?: string;
  baseAsset?: string;
  quoteAsset?: string;
}

interface TickerSearchProps {
  onSelect: (symbol: string, label: string) => void;
  currentTicker: string;
}

export default function TickerSearch({ onSelect, currentTicker }: TickerSearchProps) {
  const [query, setQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [tickers, setTickers] = useState<SearchTicker[]>([]);
  const [loading, setLoading] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  useEffect(() => {
    if (!showDropdown) return;

    const controller = new AbortController();
    const timeout = window.setTimeout(
      () => {
        fetchMarkets();
      },
      query.trim() ? 180 : 0
    );

    async function fetchMarkets() {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          limit: query.trim() ? "80" : "60",
        });
        if (query.trim()) params.set("q", query.trim());

        const res = await fetch(`/api/market/symbols?${params}`, {
          signal: controller.signal,
        });
        const data = await res.json();
        if (res.ok) {
          setTickers(data.symbols || []);
        }
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          setTickers([]);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query, showDropdown]);

  const handleSelect = (symbol: string, label: string) => {
    onSelect(symbol, label);
    setQuery(label);
    setShowDropdown(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tickers.length > 0) {
      handleSelect(tickers[0].symbol, tickers[0].label);
    } else if (query.trim()) {
      const upper = query.toUpperCase().replace("/", "").replace("-", "");
      handleSelect(`NASDAQ:${upper}`, upper);
    }
  };

  return (
    <div ref={ref} className="relative w-full">
      <form onSubmit={handleSubmit} className="relative">
        <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-cyber-silver" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShowDropdown(true);
          }}
          onFocus={() => setShowDropdown(true)}
          placeholder="Search ticker (e.g. BTC, AAPL, NVDA)..."
          className="input-field pl-11 font-mono"
        />
      </form>

      {showDropdown && (
        <div className="absolute z-20 mt-2 w-full rounded-xl border border-cyber-border bg-cyber-card shadow-card max-h-60 overflow-y-auto">
          {loading && tickers.length === 0 ? (
            <div className="px-4 py-3 text-sm text-cyber-silver">
              Loading markets...
            </div>
          ) : tickers.length === 0 ? (
            <div className="px-4 py-3 text-sm text-cyber-silver">
              No symbols found
            </div>
          ) : (
            <>
              <div className="border-b border-cyber-border px-4 py-2 text-xs text-cyber-silver">
                Showing {tickers.length.toLocaleString()} markets
              </div>
              {tickers.map((ticker) => (
                <button
                  key={ticker.symbol}
                  onClick={() => handleSelect(ticker.symbol, ticker.label)}
                  className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm transition-colors hover:bg-neon/10 ${
                    currentTicker === ticker.symbol ? "bg-neon/5 text-neon" : "text-white"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-mono font-semibold">
                      {ticker.label}
                    </span>
                    {ticker.name && ticker.name !== ticker.label ? (
                      <span className="block truncate text-xs text-cyber-silver">
                        {ticker.name}
                      </span>
                    ) : null}
                  </span>
                  <span className="ml-3 flex-none text-xs text-cyber-silver">
                    {ticker.type === "stock"
                      ? ticker.exchange || "Stock"
                      : `MEXC ${ticker.quoteAsset || "spot"}`}
                  </span>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

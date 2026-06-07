"use client";

import { useState, useRef, useEffect } from "react";
import { Search } from "lucide-react";

const POPULAR_TICKERS = [
  { symbol: "BINANCE:BTCUSDT", label: "BTC/USDT", type: "crypto" },
  { symbol: "BINANCE:ETHUSDT", label: "ETH/USDT", type: "crypto" },
  { symbol: "BINANCE:SOLUSDT", label: "SOL/USDT", type: "crypto" },
  { symbol: "NASDAQ:NVDA", label: "NVDA", type: "stock" },
  { symbol: "NASDAQ:AAPL", label: "AAPL", type: "stock" },
  { symbol: "NASDAQ:TSLA", label: "TSLA", type: "stock" },
  { symbol: "NASDAQ:AMD", label: "AMD", type: "stock" },
  { symbol: "NASDAQ:MSFT", label: "MSFT", type: "stock" },
  { symbol: "NASDAQ:GOOGL", label: "GOOGL", type: "stock" },
  { symbol: "NASDAQ:COIN", label: "COIN", type: "stock" },
  { symbol: "BINANCE:BNBUSDT", label: "BNB/USDT", type: "crypto" },
  { symbol: "BINANCE:XRPUSDT", label: "XRP/USDT", type: "crypto" },
];

interface TickerSearchProps {
  onSelect: (symbol: string, label: string) => void;
  currentTicker: string;
}

export default function TickerSearch({ onSelect, currentTicker }: TickerSearchProps) {
  const [query, setQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const filtered = POPULAR_TICKERS.filter(
    (t) =>
      t.label.toLowerCase().includes(query.toLowerCase()) ||
      t.symbol.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleSelect = (symbol: string, label: string) => {
    onSelect(symbol, label);
    setQuery(label);
    setShowDropdown(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (filtered.length > 0) {
      handleSelect(filtered[0].symbol, filtered[0].label);
    } else if (query.trim()) {
      const upper = query.toUpperCase();
      const symbol = upper.includes("USDT")
        ? `BINANCE:${upper}`
        : `NASDAQ:${upper}`;
      handleSelect(symbol, upper);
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
          placeholder="Search ticker (e.g. BTC, NVDA, AAPL)..."
          className="input-field pl-11 font-mono"
        />
      </form>

      {showDropdown && filtered.length > 0 && (
        <div className="absolute z-20 mt-2 w-full rounded-xl border border-cyber-border bg-cyber-card shadow-card max-h-60 overflow-y-auto">
          {filtered.map((ticker) => (
            <button
              key={ticker.symbol}
              onClick={() => handleSelect(ticker.symbol, ticker.label)}
              className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm transition-colors hover:bg-neon/10 ${
                currentTicker === ticker.symbol ? "bg-neon/5 text-neon" : "text-white"
              }`}
            >
              <span className="font-mono font-semibold">{ticker.label}</span>
              <span className="text-xs text-cyber-silver capitalize">{ticker.type}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

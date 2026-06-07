"use client";

import { useState } from "react";
import type { Signal } from "@/types";
import { TrendingUp, TrendingDown, ArrowDownRight, Power } from "lucide-react";

interface SignalPanelProps {
  signal: Signal | null;
  aiEnabled: boolean;
  onToggleAi: (enabled: boolean) => void;
  onRefresh: () => void;
  loading?: boolean;
}

const signalStyles = {
  BUY: { class: "signal-buy", icon: TrendingUp, label: "BUY" },
  SELL: { class: "signal-sell", icon: TrendingDown, label: "SELL" },
  SHORT: { class: "signal-short", icon: ArrowDownRight, label: "SHORT" },
};

export default function SignalPanel({
  signal,
  aiEnabled,
  onToggleAi,
  onRefresh,
  loading,
}: SignalPanelProps) {
  const [animating, setAnimating] = useState(false);

  const handleRefresh = () => {
    setAnimating(true);
    onRefresh();
    setTimeout(() => setAnimating(false), 600);
  };

  const formatPrice = (price: number) =>
    price.toLocaleString(undefined, {
      maximumFractionDigits: price >= 1000 ? 2 : 6,
    });

  return (
    <div className="glass-card min-w-0 p-4 sm:p-5 lg:p-6">
      <div className="mb-5 flex flex-col gap-3 min-[380px]:flex-row min-[380px]:items-center min-[380px]:justify-between">
        <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white sm:text-[13px]">
          AI Signal Panel
        </h3>
        <button
          onClick={() => onToggleAi(!aiEnabled)}
          className={`inline-flex w-fit shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
            aiEnabled
              ? "bg-neon/20 text-neon border border-neon/40"
              : "bg-cyber-border text-cyber-silver border border-cyber-border"
          }`}
        >
          <Power className="h-3.5 w-3.5" />
          AI {aiEnabled ? "ON" : "OFF"}
        </button>
      </div>

      {!aiEnabled ? (
        <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-cyber-border">
          <p className="text-sm text-cyber-silver">Enable AI to receive signals</p>
        </div>
      ) : loading ? (
        <div className="flex h-48 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-neon border-t-transparent" />
        </div>
      ) : signal ? (
        <div
          className={`min-w-0 rounded-xl border p-4 transition-all sm:p-5 ${signalStyles[signal.type].class} ${
            animating ? "scale-95 opacity-50" : "scale-100"
          }`}
        >
          <div className="flex min-w-0 flex-col gap-2 min-[380px]:flex-row min-[380px]:items-center min-[380px]:justify-between">
            <div className="flex min-w-0 items-center gap-2">
              {(() => {
                const Icon = signalStyles[signal.type].icon;
                return <Icon className="h-5 w-5 shrink-0" />;
              })()}
              <span className="font-display text-lg font-bold sm:text-xl">
                {signalStyles[signal.type].label}
              </span>
            </div>
            <span className="break-all font-mono text-xs opacity-70 sm:text-sm">
              {signal.ticker}
            </span>
          </div>

          <div className="mt-4 grid min-w-0 grid-cols-1 gap-3 min-[420px]:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3">
            <div className="min-w-0 rounded-lg bg-black/20 p-3 text-center">
              <p className="text-xs opacity-60">Entry</p>
              <p className="break-words font-mono text-sm font-bold leading-tight">
                ${formatPrice(signal.price)}
              </p>
            </div>
            <div className="min-w-0 rounded-lg bg-black/20 p-3 text-center">
              <p className="text-xs opacity-60">Stop Loss</p>
              <p className="break-words font-mono text-sm font-bold leading-tight">
                ${formatPrice(signal.stopLoss)}
              </p>
            </div>
            <div className="min-w-0 rounded-lg bg-black/20 p-3 text-center">
              <p className="text-xs opacity-60">Take Profit</p>
              <p className="break-words font-mono text-sm font-bold leading-tight">
                ${formatPrice(signal.takeProfit)}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-cyber-border">
          <p className="text-sm text-cyber-silver">Search a ticker to get signals</p>
        </div>
      )}

      {aiEnabled && (
        <button
          onClick={handleRefresh}
          className="btn-secondary mt-4 w-full text-sm"
          disabled={loading}
        >
          Refresh Signal
        </button>
      )}
    </div>
  );
}

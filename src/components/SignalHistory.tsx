"use client";

import type { Signal } from "@/types";

interface SignalHistoryProps {
  signals: Signal[];
}

const statusColors: Record<Signal["status"], string> = {
  active: "text-neon bg-neon/10",
  closed: "text-cyber-silver bg-cyber-border/50",
  hit_tp: "text-emerald-400 bg-emerald-500/10",
  hit_sl: "text-red-400 bg-red-500/10",
};

const typeColors: Record<Signal["type"], string> = {
  BUY: "text-emerald-400",
  SELL: "text-red-400",
  SHORT: "text-orange-400",
};

export default function SignalHistory({ signals }: SignalHistoryProps) {
  return (
    <div className="glass-card min-w-0 p-4 sm:p-6">
      <h3 className="mb-4 font-display text-sm font-bold uppercase tracking-wider text-white">
        Recent Signals
      </h3>

      <div className="-mx-1 overflow-x-auto px-1">
        <table className="min-w-[560px] w-full text-sm">
          <thead>
            <tr className="border-b border-cyber-border text-left text-xs uppercase tracking-wider text-cyber-silver">
              <th className="pb-3 pr-4">Ticker</th>
              <th className="pb-3 pr-4">Type</th>
              <th className="pb-3 pr-4 hidden sm:table-cell">Entry</th>
              <th className="pb-3 pr-4 hidden md:table-cell">TP</th>
              <th className="pb-3 pr-4">Conf.</th>
              <th className="pb-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {signals.map((signal) => (
              <tr
                key={signal.id}
                className="border-b border-cyber-border/50 transition-colors hover:bg-neon/5"
              >
                <td className="py-3 pr-4 font-mono font-semibold text-white">
                  {signal.ticker}
                </td>
                <td className={`py-3 pr-4 font-bold ${typeColors[signal.type]}`}>
                  {signal.type}
                </td>
                <td className="py-3 pr-4 hidden sm:table-cell font-mono text-cyber-silver">
                  ${signal.price.toLocaleString()}
                </td>
                <td className="py-3 pr-4 hidden md:table-cell font-mono text-cyber-silver">
                  ${signal.takeProfit.toLocaleString()}
                </td>
                <td className="py-3 pr-4 font-mono text-neon">
                  {signal.confidence}%
                </td>
                <td className="py-3">
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[signal.status]}`}
                  >
                    {signal.status.replace("_", " ")}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

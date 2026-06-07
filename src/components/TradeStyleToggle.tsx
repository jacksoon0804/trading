"use client";

import { Sun, Moon } from "lucide-react";

interface TradeStyleToggleProps {
  style: "day" | "swing";
  onChange: (style: "day" | "swing") => void;
}

export default function TradeStyleToggle({ style, onChange }: TradeStyleToggleProps) {
  return (
    <div className="flex items-center gap-1 rounded-xl border border-cyber-border bg-cyber-dark p-1">
      <button
        onClick={() => onChange("day")}
        className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
          style === "day"
            ? "bg-neon/20 text-neon shadow-neon-sm"
            : "text-cyber-silver hover:text-white"
        }`}
      >
        <Sun className="h-3.5 w-3.5" />
        Day Trade
      </button>
      <button
        onClick={() => onChange("swing")}
        className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
          style === "swing"
            ? "bg-neon/20 text-neon shadow-neon-sm"
            : "text-cyber-silver hover:text-white"
        }`}
      >
        <Moon className="h-3.5 w-3.5" />
        Swing Trade
      </button>
    </div>
  );
}

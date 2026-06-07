"use client";

import { Sun, Moon } from "lucide-react";

interface TradeStyleToggleProps {
  style: "day" | "swing";
  onChange: (style: "day" | "swing") => void;
}

export default function TradeStyleToggle({ style, onChange }: TradeStyleToggleProps) {
  return (
    <div className="grid w-full grid-cols-2 gap-1 rounded-xl border border-cyber-border bg-cyber-dark p-1 min-[420px]:w-auto">
      <button
        onClick={() => onChange("day")}
        className={`flex min-w-0 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all sm:px-4 ${
          style === "day"
            ? "bg-neon/20 text-neon shadow-neon-sm"
            : "text-cyber-silver hover:text-white"
        }`}
      >
        <Sun className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">Day Trade</span>
      </button>
      <button
        onClick={() => onChange("swing")}
        className={`flex min-w-0 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all sm:px-4 ${
          style === "swing"
            ? "bg-neon/20 text-neon shadow-neon-sm"
            : "text-cyber-silver hover:text-white"
        }`}
      >
        <Moon className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">Swing Trade</span>
      </button>
    </div>
  );
}

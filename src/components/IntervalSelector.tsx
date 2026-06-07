"use client";

const INTERVALS = [
  { value: "1", label: "1m" },
  { value: "5", label: "5m" },
  { value: "15", label: "15m" },
  { value: "60", label: "1h" },
  { value: "D", label: "1D" },
  { value: "W", label: "1W" },
  { value: "M", label: "1M" },
];

interface IntervalSelectorProps {
  interval: string;
  onChange: (interval: string) => void;
}

export default function IntervalSelector({ interval, onChange }: IntervalSelectorProps) {
  return (
    <div className="grid grid-cols-4 gap-1 min-[420px]:flex min-[420px]:flex-wrap">
      {INTERVALS.map((iv) => (
        <button
          key={iv.value}
          onClick={() => onChange(iv.value)}
          className={`rounded-lg px-3 py-1.5 text-center font-mono text-xs font-semibold transition-all ${
            interval === iv.value
              ? "bg-neon text-cyber-black shadow-neon-sm"
              : "bg-cyber-dark text-cyber-silver hover:text-neon border border-cyber-border"
          }`}
        >
          {iv.label}
        </button>
      ))}
    </div>
  );
}

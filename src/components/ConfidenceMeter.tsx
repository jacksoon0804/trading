"use client";

import { useEffect, useState } from "react";
import { Brain } from "lucide-react";

export default function ConfidenceMeter() {
  const [confidence, setConfidence] = useState(85);

  useEffect(() => {
    const fetchConfidence = async () => {
      try {
        const res = await fetch("/api/live-stats");
        const data = await res.json();
        setConfidence(data.confidence);
      } catch {
        setConfidence((prev) => {
          const delta = Math.floor(Math.random() * 7) - 3;
          return Math.max(70, Math.min(98, prev + delta));
        });
      }
    };

    fetchConfidence();
    const interval = setInterval(fetchConfidence, 5000);
    return () => clearInterval(interval);
  }, []);

  const circumference = 2 * Math.PI * 54;
  const offset = circumference - (confidence / 100) * circumference;

  const getColor = () => {
    if (confidence >= 85) return "#00ff9d";
    if (confidence >= 70) return "#facc15";
    return "#ef4444";
  };

  return (
    <div className="glass-card min-w-0 p-4 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <Brain className="h-5 w-5 shrink-0 text-neon" />
        <h3 className="font-display text-sm font-bold uppercase tracking-wider">
          AI Confidence
        </h3>
      </div>

      <div className="relative mx-auto h-32 w-32 sm:h-36 sm:w-36">
        <svg className="h-full w-full -rotate-90 rounded-full" viewBox="0 0 120 120">
          <circle
            cx="60"
            cy="60"
            r="54"
            fill="none"
            stroke="#1e1e2e"
            strokeWidth="8"
          />
          <circle
            cx="60"
            cy="60"
            r="54"
            fill="none"
            stroke={getColor()}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-1000"
            style={{ filter: `drop-shadow(0 0 6px ${getColor()})` }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="font-mono text-3xl font-bold transition-colors duration-500"
            style={{ color: getColor() }}
          >
            {confidence}%
          </span>
          <span className="text-xs text-cyber-silver">confidence</span>
        </div>
      </div>

      <p className="mt-4 text-center text-xs text-cyber-silver">
        {confidence >= 85
          ? "High confidence - strong signal"
          : confidence >= 70
          ? "Moderate confidence - use caution"
          : "Low confidence - wait for better setup"}
      </p>
    </div>
  );
}

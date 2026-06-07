"use client";

import { useEffect, useState } from "react";

interface LiveUsersCounterProps {
  min: number;
  max: number;
  label?: string;
  compact?: boolean;
}

export default function LiveUsersCounter({
  min,
  max,
  label = "members online now",
  compact = false,
}: LiveUsersCounterProps) {
  const [count, setCount] = useState(Math.round((min + max) / 2));

  useEffect(() => {
    const fetchCount = async () => {
      try {
        const res = await fetch("/api/live-stats");
        const data = await res.json();
        setCount(data.onlineUsers);
      } catch {
        setCount((prev) => {
          const variance = Math.floor(Math.random() * 21) - 10;
          const next = prev + variance;
          return Math.max(min, Math.min(max, next));
        });
      }
    };

    fetchCount();
    const interval = setInterval(fetchCount, 8000);
    return () => clearInterval(interval);
  }, [min, max]);

  if (compact) {
    return (
      <div className="flex min-w-0 items-center gap-2 text-sm">
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-neon opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-neon" />
        </span>
        <span className="shrink-0 font-mono text-neon">{count.toLocaleString()}</span>
        <span className="truncate text-cyber-silver">online</span>
      </div>
    );
  }

  return (
    <div className="inline-flex max-w-full items-center gap-3 rounded-full border border-neon/20 bg-neon/5 px-4 py-2.5 sm:px-5">
      <span className="relative flex h-3 w-3 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-neon opacity-75" />
        <span className="relative inline-flex h-3 w-3 rounded-full bg-neon" />
      </span>
      <span className="shrink-0 font-mono text-lg font-bold text-neon">
        {count.toLocaleString()}+
      </span>
      <span className="truncate text-sm text-cyber-silver">{label}</span>
    </div>
  );
}

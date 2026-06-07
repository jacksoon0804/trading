"use client";

import { MessageCircle } from "lucide-react";

interface Testimonial {
  user: string;
  message: string;
  time: string;
}

interface TestimonialChatProps {
  testimonials: Testimonial[];
}

export default function TestimonialChat({ testimonials }: TestimonialChatProps) {
  const doubled = [...testimonials, ...testimonials];

  return (
    <div className="glass-card neon-border overflow-hidden">
      <div className="flex items-center gap-2 border-b border-cyber-border px-4 py-3">
        <MessageCircle className="h-4 w-4 text-neon" />
        <span className="text-sm font-semibold text-white">Live Member Chat</span>
        <span className="ml-auto flex items-center gap-1.5 text-xs text-neon">
          <span className="h-1.5 w-1.5 rounded-full bg-neon animate-pulse" />
          Live
        </span>
      </div>
      <div className="relative h-64 overflow-hidden">
        <div className="animate-scroll space-y-3 p-4">
          {doubled.map((t, i) => (
            <div
              key={`${t.user}-${i}`}
              className="rounded-lg border border-cyber-border/50 bg-cyber-dark/60 p-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-neon">{t.user}</span>
                <span className="text-xs text-cyber-silver/60">{t.time}</span>
              </div>
              <p className="mt-1 text-sm text-cyber-silver">{t.message}</p>
            </div>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-cyber-card to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-cyber-card to-transparent" />
      </div>
    </div>
  );
}

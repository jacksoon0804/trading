import { TrendingUp, BarChart3 } from "lucide-react";

interface PerformanceStatsProps {
  monthlyRange: string;
  monthlyLabel: string;
  yearlyRange: string;
  yearlyLabel: string;
  period: string;
}

export default function PerformanceStats({
  monthlyRange,
  monthlyLabel,
  yearlyRange,
  yearlyLabel,
  period,
}: PerformanceStatsProps) {
  return (
    <section className="py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Proven <span className="neon-text">Performance</span>
          </h2>
          <p className="mt-2 text-cyber-silver">
            Track record over the past {period}
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          <div className="stat-card group">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium uppercase tracking-wider text-cyber-silver">
                  Monthly Average
                </p>
                <p className="mt-2 font-display text-4xl font-bold text-neon sm:text-5xl">
                  {monthlyRange}
                </p>
                <p className="mt-2 text-sm text-cyber-silver">{monthlyLabel}</p>
              </div>
              <div className="rounded-xl bg-neon/10 p-3">
                <TrendingUp className="h-6 w-6 text-neon" />
              </div>
            </div>
            <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-cyber-border">
              <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-neon/50 to-neon animate-pulse-neon" />
            </div>
          </div>

          <div className="stat-card group">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium uppercase tracking-wider text-cyber-silver">
                  Annual Outcome
                </p>
                <p className="mt-2 font-display text-4xl font-bold text-neon sm:text-5xl">
                  {yearlyRange}
                </p>
                <p className="mt-2 text-sm text-cyber-silver">{yearlyLabel}</p>
              </div>
              <div className="rounded-xl bg-neon/10 p-3">
                <BarChart3 className="h-6 w-6 text-neon" />
              </div>
            </div>
            <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-cyber-border">
              <div className="h-full w-[90%] rounded-full bg-gradient-to-r from-neon/50 to-neon animate-pulse-neon" />
            </div>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-amber-400/70">
          * Past performance is not indicative of future results. Trading involves substantial risk.
        </p>
      </div>
    </section>
  );
}

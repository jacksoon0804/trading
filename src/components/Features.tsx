import {
  Brain,
  BarChart3,
  Globe,
  Rocket,
  Zap,
  Shield,
  Clock,
  LineChart,
} from "lucide-react";

const features = [
  {
    icon: Brain,
    title: "AI Analytics",
    description: "Advanced neural networks analyze market patterns across crypto and equities in real-time.",
  },
  {
    icon: BarChart3,
    title: "Smart Trading",
    description: "5-minute candle analysis with instant buy, sell, and short signal generation.",
  },
  {
    icon: Zap,
    title: "Fastest Reaction",
    description: "Sub-second signal delivery. Be first to react when markets move.",
  },
  {
    icon: Globe,
    title: "Market Insights",
    description: "Coverage across major crypto pairs and daily stock movers.",
  },
  {
    icon: Rocket,
    title: "Maximum Profits",
    description: "Optimized entry, stop-loss, and take-profit levels on every signal.",
  },
  {
    icon: Clock,
    title: "Day & Swing Modes",
    description: "Toggle between day trade and swing trade strategies to match your style.",
  },
  {
    icon: LineChart,
    title: "TradingView Charts",
    description: "Embedded professional charts with multiple timeframes from 1m to 1y.",
  },
  {
    icon: Shield,
    title: "Risk Management",
    description: "Every signal includes suggested stop-loss and take-profit levels.",
  },
];

export default function Features() {
  return (
    <section id="features" className="py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Why <span className="neon-text">AI Tradeify</span>?
          </h2>
          <p className="mt-3 max-w-2xl mx-auto text-cyber-silver">
            Professional-grade AI signals built for serious traders who demand speed and accuracy.
          </p>
        </div>

        <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="glass-card group p-6 transition-all duration-300 hover:border-neon/30 hover:shadow-neon-sm"
            >
              <div className="mb-4 inline-flex rounded-xl bg-neon/10 p-3 transition-colors group-hover:bg-neon/20">
                <feature.icon className="h-6 w-6 text-neon" />
              </div>
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white">
                {feature.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-cyber-silver">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import LiveUsersCounter from "./LiveUsersCounter";

interface HeroProps {
  onlineMin: number;
  onlineMax: number;
}

export default function Hero({ onlineMin, onlineMax }: HeroProps) {
  return (
    <section className="relative overflow-hidden pt-24 pb-16 sm:pt-32 sm:pb-24">
      <div className="absolute inset-0 bg-gradient-radial" />
      <div className="absolute top-1/4 left-1/4 h-96 w-96 rounded-full bg-neon/5 blur-3xl" />
      <div className="absolute bottom-1/4 right-1/4 h-64 w-64 rounded-full bg-neon/3 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div className="animate-slide-up">
            <LiveUsersCounter min={onlineMin} max={onlineMax} />

            <h1 className="mt-6 font-display text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
              Telling you when to{" "}
              <span className="text-gradient">buy and sell!</span>
            </h1>

            <p className="mt-6 text-lg leading-relaxed text-cyber-silver sm:text-xl">
              Fastest reaction times to the markets. Crypto and Daily stocks!
              Real-time AI-powered signals with 5-minute chart precision.
            </p>

            <div className="mt-8 flex flex-col gap-4 sm:flex-row">
              <Link href="/register" className="btn-primary group">
                Start Trading Smarter
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link href="#pricing" className="btn-secondary">
                <Play className="h-4 w-4" />
                View Plans
              </Link>
            </div>

            <p className="mt-6 text-xs text-amber-400/60">
              Trading involves substantial risk of loss. Past performance is not indicative of future results.
            </p>
          </div>

          <div className="relative flex justify-center lg:justify-end">
            <div className="relative animate-float">
              <div className="absolute -inset-4 rounded-3xl bg-neon/10 blur-2xl" />
              <Image
                src="/logo.png"
                alt="AI Tradeify - AI Powered Trading Amplified"
                width={500}
                height={500}
                className="relative rounded-2xl shadow-neon"
                priority
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

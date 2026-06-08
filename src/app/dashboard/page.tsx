"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import TickerSearch from "@/components/TickerSearch";
import TradingViewChart from "@/components/TradingViewChart";
import SignalPanel from "@/components/SignalPanel";
import SignalHistory from "@/components/SignalHistory";
import ConfidenceMeter from "@/components/ConfidenceMeter";
import TradeStyleToggle from "@/components/TradeStyleToggle";
import IntervalSelector from "@/components/IntervalSelector";
import LiveUsersCounter from "@/components/LiveUsersCounter";
import TrendingMarkets from "@/components/TrendingMarkets";
import type { Signal } from "@/types";
import { getSocialProof } from "@/lib/config";

const social = getSocialProof();

export default function DashboardPage() {
  const router = useRouter();
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [userName, setUserName] = useState("");
  const [ticker, setTicker] = useState("MEXC:BTCUSDT");
  const [tickerLabel, setTickerLabel] = useState("BTC/USDT");
  const [interval, setInterval] = useState("5");
  const [tradeStyle, setTradeStyle] = useState<"day" | "swing">("day");
  const [aiEnabled, setAiEnabled] = useState(true);
  const [currentSignal, setCurrentSignal] = useState<Signal | null>(null);
  const [signalHistory, setSignalHistory] = useState<Signal[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (!data.user) {
          router.push("/login");
          return;
        }

        if (data.user.subscriptionStatus !== "active" || !data.user.subscription) {
          router.push("/register?payment=required");
          return;
        }

        setAuthenticated(true);
        setUserName(data.user.name);
      })
      .catch(() => router.push("/login"));
  }, [router]);

  useEffect(() => {
    if (!authenticated) return;

    const params = new URLSearchParams({
      ticker,
      interval,
      tradeStyle,
    });

    fetch(`/api/signals/history?${params}`)
      .then((res) => res.json())
      .then((data) => setSignalHistory(data.signals || []))
      .catch(() => {});
  }, [ticker, interval, tradeStyle, authenticated]);

  const fetchSignal = useCallback(async (symbol: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        ticker: symbol,
        interval,
        tradeStyle,
      });
      const res = await fetch(`/api/signals/generate?${params}`);
      const data = await res.json();
      if (data.signal) {
        setCurrentSignal(data.signal);
        setSignalHistory((prev) => [data.signal, ...prev.slice(0, 11)]);
      }
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [interval, tradeStyle]);

  useEffect(() => {
    if (authenticated && aiEnabled) {
      fetchSignal(ticker);
    }
  }, [ticker, authenticated, aiEnabled, fetchSignal]);

  const handleTickerSelect = (symbol: string, label: string) => {
    setTicker(symbol);
    setTickerLabel(label);
  };

  if (authenticated === null) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-neon border-t-transparent" />
      </div>
    );
  }

  return (
    <>
      <Navbar isLoggedIn userName={userName} />
      <main className="min-h-screen pt-20 pb-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Header bar */}
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="font-display text-2xl font-bold text-white">
                Trading <span className="neon-text">Dashboard</span>
              </h1>
              <p className="text-sm text-cyber-silver">
                Viewing: <span className="font-mono text-neon">{tickerLabel}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <LiveUsersCounter
                min={social.onlineUsersMin}
                max={social.onlineUsersMax}
                compact
              />
              <TradeStyleToggle style={tradeStyle} onChange={setTradeStyle} />
            </div>
          </div>

          {/* Search + Intervals */}
          <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="w-full xl:max-w-xl">
              <TickerSearch onSelect={handleTickerSelect} currentTicker={ticker} />
            </div>
            <IntervalSelector interval={interval} onChange={setInterval} />
          </div>

          <div className="mb-6">
            <TrendingMarkets
              onSelect={handleTickerSelect}
              currentTicker={ticker}
            />
          </div>

          {/* Main grid */}
          <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
            <section className="order-2 min-w-0 xl:col-start-1 xl:row-start-1 xl:order-none">
              <TradingViewChart symbol={ticker} interval={interval} />
            </section>

            <aside className="order-1 min-w-0 space-y-6 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:order-none">
              <SignalPanel
                signal={currentSignal}
                aiEnabled={aiEnabled}
                onToggleAi={setAiEnabled}
                onRefresh={() => fetchSignal(ticker)}
                loading={loading}
              />
              <ConfidenceMeter />
            </aside>

            <section className="order-3 min-w-0 xl:col-start-1 xl:row-start-2 xl:order-none">
              <SignalHistory signals={signalHistory} />
            </section>

            {/* Disclaimer */}
            {/* <div className="col-span-full min-w-0 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
              <p className="max-w-full break-words text-xs leading-relaxed text-amber-200/70">
                <strong className="text-amber-300">Risk Disclaimer:</strong> Trading involves
                substantial risk of loss and is not suitable for every investor. Past performance
                is not indicative of future results. AI Tradeify signals are informational only
                and do not constitute financial advice.
              </p>
            </div> */}
          </div>
        </div>
      </main>
    </>
  );
}

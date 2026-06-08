"use client";

import { Check, Crown, Zap } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { SubscriptionPlan } from "@/types";

interface Plan {
  price: number;
  label: string;
  period: string;
  savings?: string;
  features: string[];
}

interface PricingCardsProps {
  monthly: Plan;
  yearly: Plan;
}

function formatSubscriptionDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function PricingCards({ monthly, yearly }: PricingCardsProps) {
  const [activePlan, setActivePlan] = useState<SubscriptionPlan>(null);
  const [subscriptionEndsAt, setSubscriptionEndsAt] = useState<string | undefined>();
  const [subscriptionExpired, setSubscriptionExpired] = useState(false);

  useEffect(() => {
    let mounted = true;

    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (!mounted || !data.user) return;
        setActivePlan(data.user.subscription || null);
        setSubscriptionEndsAt(data.user.subscriptionEndsAt);
        setSubscriptionExpired(Boolean(data.user.subscriptionExpired));
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  const activePlanLabel =
    activePlan && !subscriptionExpired
      ? `Current plan${subscriptionEndsAt ? ` - ends ${formatSubscriptionDate(subscriptionEndsAt)}` : ""}`
      : "";

  return (
    <section id="pricing" className="py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Choose Your <span className="neon-text">Plan</span>
          </h2>
          <p className="mt-3 text-cyber-silver">
            Premium AI signals. Cancel anytime.
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-2 lg:gap-12">
          {/* Monthly */}
          <div
            className={`glass-card relative flex flex-col p-8 transition-all hover:border-neon/30 ${
              activePlan === "monthly" && !subscriptionExpired
                ? "border-neon/70 shadow-neon"
                : ""
            }`}
          >
            {activePlan === "monthly" && !subscriptionExpired && (
              <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                <span className="inline-flex rounded-full bg-neon px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-cyber-black">
                  Current Plan
                </span>
              </div>
            )}
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-neon/10 p-3">
                <Zap className="h-6 w-6 text-neon" />
              </div>
              <div>
                <h3 className="font-display text-xl font-bold">{monthly.label}</h3>
                <p className="text-sm text-cyber-silver">Flexible monthly billing</p>
              </div>
            </div>
            <div className="mt-6">
              <span className="font-display text-5xl font-bold text-white">
                ${monthly.price.toLocaleString()}
              </span>
              <span className="text-cyber-silver">{monthly.period}</span>
            </div>
            <ul className="mt-8 flex-1 space-y-3">
              {monthly.features.map((f) => (
                <li key={f} className="flex items-start gap-3 text-sm text-cyber-silver">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-neon" />
                  {f}
                </li>
              ))}
            </ul>
            <Link
              href={activePlan === "monthly" && !subscriptionExpired ? "/dashboard" : "/register?plan=monthly"}
              className={`mt-8 w-full text-center ${
                activePlan === "monthly" && !subscriptionExpired ? "btn-primary" : "btn-secondary"
              }`}
            >
              {activePlan === "monthly" && !subscriptionExpired
                ? activePlanLabel || "Current Plan"
                : "Start Monthly Plan"}
            </Link>
          </div>

          {/* Yearly - Best Value */}
          <div
            className={`glass-card relative flex flex-col p-8 ${
              activePlan === "yearly" && !subscriptionExpired
                ? "border-neon/70 shadow-neon"
                : "border-neon/40 shadow-neon"
            }`}
          >
            <div className="absolute -top-4 left-1/2 -translate-x-1/2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-neon px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-cyber-black">
                <Crown className="h-3.5 w-3.5" />
                {activePlan === "yearly" && !subscriptionExpired ? "Current Plan" : "Best Value"}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-neon/20 p-3">
                <Crown className="h-6 w-6 text-neon" />
              </div>
              <div>
                <h3 className="font-display text-xl font-bold">{yearly.label}</h3>
                <p className="text-sm text-neon">{yearly.savings}</p>
              </div>
            </div>
            <div className="mt-6">
              <span className="font-display text-5xl font-bold text-neon">
                ${yearly.price.toLocaleString()}
              </span>
              <span className="text-cyber-silver">{yearly.period}</span>
            </div>
            <ul className="mt-8 flex-1 space-y-3">
              {yearly.features.map((f) => (
                <li key={f} className="flex items-start gap-3 text-sm text-cyber-silver">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-neon" />
                  {f}
                </li>
              ))}
            </ul>
            <Link
              href={activePlan === "yearly" && !subscriptionExpired ? "/dashboard" : "/register?plan=yearly"}
              className="btn-primary mt-8 w-full text-center"
            >
              {activePlan === "yearly" && !subscriptionExpired
                ? activePlanLabel || "Current Plan"
                : "Get Yearly Access"}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

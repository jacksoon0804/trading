"use client";

import { useState, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { UserPlus, AlertCircle, CreditCard, Bitcoin } from "lucide-react";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const defaultPlan = searchParams.get("plan") as "monthly" | "yearly" | null;

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [plan, setPlan] = useState<"monthly" | "yearly">(defaultPlan || "yearly");
  const [paymentMethod, setPaymentMethod] = useState<"stripe" | "crypto">("stripe");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, plan, paymentMethod }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Registration failed");
        return;
      }

      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }

      router.push("/dashboard");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative w-full max-w-lg">
      <div className="mb-8 text-center">
        <Link href="/" className="inline-flex items-center gap-3">
          <Image src="/logo.png" alt="AI Tradeify" width={48} height={48} className="rounded-lg" />
          <span className="font-display text-xl font-bold">
            AI<span className="text-neon">TRADEIFY</span>
          </span>
        </Link>
      </div>

      <div className="glass-card neon-border p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-neon/10 p-2.5">
            <UserPlus className="h-5 w-5 text-neon" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold">Create Account</h1>
            <p className="text-sm text-cyber-silver">Start receiving AI signals today</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm text-cyber-silver">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field"
              placeholder="John Doe"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm text-cyber-silver">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field"
              placeholder="you@example.com"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm text-cyber-silver">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field"
              placeholder="Min. 8 characters"
              minLength={8}
              required
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-cyber-silver">Select Plan</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPlan("monthly")}
                className={`rounded-xl border p-4 text-left transition-all ${
                  plan === "monthly"
                    ? "border-neon bg-neon/10"
                    : "border-cyber-border hover:border-neon/30"
                }`}
              >
                <p className="font-display font-bold">Monthly</p>
                <p className="font-mono text-neon">$500/mo</p>
              </button>
              <button
                type="button"
                onClick={() => setPlan("yearly")}
                className={`rounded-xl border p-4 text-left transition-all ${
                  plan === "yearly"
                    ? "border-neon bg-neon/10"
                    : "border-cyber-border hover:border-neon/30"
                }`}
              >
                <p className="font-display font-bold">Yearly</p>
                <p className="font-mono text-neon">$3,000/yr</p>
                <p className="text-xs text-neon/70">Best value</p>
              </button>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm text-cyber-silver">Payment Method</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMethod("stripe")}
                className={`flex items-center gap-2 rounded-xl border p-3 text-sm transition-all ${
                  paymentMethod === "stripe"
                    ? "border-neon bg-neon/10 text-neon"
                    : "border-cyber-border text-cyber-silver hover:border-neon/30"
                }`}
              >
                <CreditCard className="h-4 w-4" />
                Card / Apple Pay
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod("crypto")}
                className={`flex items-center gap-2 rounded-xl border p-3 text-sm transition-all ${
                  paymentMethod === "crypto"
                    ? "border-neon bg-neon/10 text-neon"
                    : "border-cyber-border text-cyber-silver hover:border-neon/30"
                }`}
              >
                <Bitcoin className="h-4 w-4" />
                Cryptocurrency
              </button>
            </div>
          </div>

          {paymentMethod === "crypto" && (
            <div className="rounded-xl border border-cyber-border bg-cyber-dark p-4 text-center">
              <p className="text-sm text-cyber-silver mb-3">
                Crypto payment via QR code (Coinbase Commerce)
              </p>
              <div className="mx-auto h-32 w-32 rounded-lg bg-cyber-border/50 flex items-center justify-center">
                <Bitcoin className="h-12 w-12 text-neon/50" />
              </div>
              <p className="mt-2 text-xs text-cyber-silver/60">
                QR code will be generated after account creation
              </p>
            </div>
          )}

          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading
              ? "Processing..."
              : paymentMethod === "stripe"
              ? "Continue to Payment"
              : "Create Account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-cyber-silver">
          Already have an account?{" "}
          <Link href="/login" className="text-neon hover:underline">
            Sign In
          </Link>
        </p>
      </div>

      <p className="mt-6 text-center text-xs text-amber-400/60">
        Trading involves substantial risk of loss. Past performance is not indicative of future results.
      </p>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="absolute inset-0 bg-gradient-radial" />
      <Suspense fallback={<div className="text-neon">Loading...</div>}>
        <RegisterForm />
      </Suspense>
    </div>
  );
}

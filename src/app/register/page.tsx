"use client";

import { useEffect, useRef, useState, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { UserPlus, AlertCircle, CreditCard, Bitcoin, ExternalLink } from "lucide-react";

declare global {
  interface Window {
    Stripe?: (publishableKey: string) => StripeClient;
  }
}

type StripeClient = {
  elements: () => StripeElements;
  confirmCardPayment: (
    clientSecret: string,
    options: {
      payment_method: {
        card: StripeCardElement;
        billing_details: { name: string; email: string };
      };
    }
  ) => Promise<{
    error?: { message?: string };
    paymentIntent?: { id: string; status: string };
  }>;
};

type StripeElements = {
  create: (type: "card", options?: Record<string, unknown>) => StripeCardElement;
};

type StripeCardElement = {
  mount: (selector: string) => void;
  destroy: () => void;
  on: (event: "change", handler: (event: { error?: { message?: string } }) => void) => void;
};

type CardBrand = "visa" | "mastercard";

const CARD_BRANDS: Array<{ value: CardBrand; label: string; mark: string }> = [
  { value: "visa", label: "Visa", mark: "VISA" },
  { value: "mastercard", label: "Mastercard", mark: "MC" },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const defaultPlan = searchParams.get("plan") as "monthly" | "yearly" | null;
  const cardElementRef = useRef<StripeCardElement | null>(null);
  const stripeRef = useRef<StripeClient | null>(null);
  const submittingRef = useRef(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [plan, setPlan] = useState<"monthly" | "yearly">(defaultPlan || "yearly");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "crypto">("card");
  const [cardBrand, setCardBrand] = useState<CardBrand>("visa");
  const [error, setError] = useState("");
  const [cardError, setCardError] = useState("");
  const [loading, setLoading] = useState(false);
  const [cardReady, setCardReady] = useState(false);
  const [cryptoPayment, setCryptoPayment] = useState<{
    userId: string;
    chargeId: string;
    hostedUrl: string;
    qrCodeUrl: string;
  } | null>(null);
  const [cryptoChecking, setCryptoChecking] = useState(false);

  useEffect(() => {
    let mounted = true;

    const mountCardElement = () => {
      const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;

      if (!publishableKey || !window.Stripe || cardElementRef.current) return;

      const stripe = window.Stripe(publishableKey);
      const elements = stripe.elements();
      const card = elements.create("card", {
        style: {
          base: {
            color: "#ffffff",
            fontFamily: "monospace",
            fontSize: "15px",
            "::placeholder": { color: "rgba(192, 197, 206, 0.55)" },
          },
          invalid: { color: "#f87171" },
        },
      });

      card.mount("#stripe-card-element");
      card.on("change", (event) => setCardError(event.error?.message || ""));

      stripeRef.current = stripe;
      cardElementRef.current = card;
      if (mounted) setCardReady(true);
    };

    if (window.Stripe) {
      mountCardElement();
    } else {
      const script = document.createElement("script");
      script.src = "https://js.stripe.com/v3/";
      script.async = true;
      script.onload = mountCardElement;
      script.onerror = () => setError("Unable to load Stripe payment form.");
      document.body.appendChild(script);
    }

    return () => {
      mounted = false;
      cardElementRef.current?.destroy();
      cardElementRef.current = null;
      stripeRef.current = null;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (submittingRef.current) return;

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setError("Full name must be between 2 and 80 characters.");
      return;
    }

    if (!EMAIL_PATTERN.test(trimmedEmail) || trimmedEmail.length > 254) {
      setError("Enter a valid email address.");
      return;
    }

    if (password.length < 8 || password.length > 128) {
      setError("Password must be between 8 and 128 characters.");
      return;
    }

    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError("Password must include at least one letter and one number.");
      return;
    }

    if (paymentMethod === "card" && !cardBrand) {
      setError("Select Visa or Mastercard before paying by card.");
      return;
    }

    submittingRef.current = true;
    setError("");
    setLoading(true);

    try {
      if (paymentMethod === "card" && (!stripeRef.current || !cardElementRef.current)) {
        setError("Stripe card form is still loading. Please try again.");
        return;
      }

      const registerRes = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          password,
          plan,
          paymentMethod,
          cardBrand,
        }),
      });

      const registerData = await registerRes.json();

      if (!registerRes.ok) {
        setError(registerData.error || "Registration failed");
        return;
      }

      if (registerData.paymentMethod === "crypto") {
        setCryptoPayment({
          userId: registerData.userId,
          chargeId: registerData.chargeId,
          hostedUrl: registerData.hostedUrl,
          qrCodeUrl: registerData.qrCodeUrl,
        });
        return;
      }

      const { error: stripeError, paymentIntent } =
        await stripeRef.current!.confirmCardPayment(registerData.clientSecret, {
          payment_method: {
            card: cardElementRef.current!,
            billing_details: { name: trimmedName, email: trimmedEmail },
          },
        });

      if (stripeError) {
        setError(stripeError.message || "Card payment failed");
        return;
      }

      if (!paymentIntent?.id || paymentIntent.status !== "succeeded") {
        setError("Payment did not complete. Please try another card.");
        return;
      }

      const confirmRes = await fetch("/api/stripe/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentIntentId: paymentIntent.id,
          userId: registerData.userId,
        }),
      });
      const confirmData = await confirmRes.json();

      if (!confirmRes.ok) {
        setError(confirmData.error || "Payment confirmation failed");
        return;
      }

      router.push("/dashboard?payment=success");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const checkCryptoPayment = async () => {
    if (!cryptoPayment || cryptoChecking) return;

    setError("");
    setCryptoChecking(true);

    try {
      const res = await fetch("/api/crypto/coinbase/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chargeId: cryptoPayment.chargeId,
          userId: cryptoPayment.userId,
        }),
      });
      const data = await res.json();

      if (res.status === 202) {
        setError("Payment is still pending confirmation. Please check again in a moment.");
        return;
      }

      if (!res.ok) {
        setError(data.error || "Crypto payment confirmation failed");
        return;
      }

      router.push("/dashboard?payment=success");
    } catch {
      setError("Unable to check crypto payment. Please try again.");
    } finally {
      setCryptoChecking(false);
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

        {(error || cardError) && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error || cardError}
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
              minLength={2}
              maxLength={80}
              autoComplete="name"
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
              autoComplete="email"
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
              maxLength={128}
              autoComplete="new-password"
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
                onClick={() => setPaymentMethod("card")}
                className={`flex items-center gap-2 rounded-xl border p-3 text-sm transition-all ${
                  paymentMethod === "card"
                    ? "border-neon bg-neon/10 text-neon"
                    : "border-cyber-border text-cyber-silver hover:border-neon/30"
                }`}
              >
                <CreditCard className="h-4 w-4" />
                Card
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
                Crypto QR
              </button>
            </div>
          </div>

          {paymentMethod === "card" && (
            <div className="rounded-xl border border-neon/30 bg-neon/5 p-4">
            <div className="mb-3 flex items-center gap-3">
              <CreditCard className="h-5 w-5 shrink-0 text-neon" />
              <div>
                <p className="font-semibold text-white">Card payment</p>
                <p className="text-sm text-cyber-silver">
                  Secured by Stripe. Card details never touch our server.
                </p>
              </div>
            </div>
            <div className="mb-4">
              <label className="mb-2 block text-sm text-cyber-silver">Card Type</label>
              <div className="grid grid-cols-2 gap-3">
                {CARD_BRANDS.map((brand) => (
                  <button
                    key={brand.value}
                    type="button"
                    onClick={() => setCardBrand(brand.value)}
                    className={`flex min-h-12 items-center justify-between rounded-lg border px-3 text-sm transition-all ${
                      cardBrand === brand.value
                        ? "border-neon bg-neon/10 text-neon"
                        : "border-cyber-border bg-cyber-dark/50 text-cyber-silver hover:border-neon/30"
                    }`}
                  >
                    <span className="font-semibold">{brand.label}</span>
                    <span
                      className={`rounded px-2 py-1 font-mono text-[11px] font-bold ${
                        brand.value === "visa"
                          ? "bg-blue-500/20 text-blue-200"
                          : "bg-orange-500/20 text-orange-200"
                      }`}
                    >
                      {brand.mark}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <label className="mb-1.5 block text-sm text-cyber-silver">Card Details</label>
            <div className="rounded-xl border border-cyber-border bg-cyber-dark/80 px-4 py-3">
              <div id="stripe-card-element" className="min-h-[24px]" />
              {!cardReady && (
                <p className="text-sm text-cyber-silver/70">Loading secure card form...</p>
              )}
            </div>
          </div>
          )}

          {paymentMethod === "crypto" && (
            <div className="rounded-xl border border-neon/30 bg-neon/5 p-4">
              <div className="mb-3 flex items-center gap-3">
                <Bitcoin className="h-5 w-5 shrink-0 text-neon" />
                <div>
                  <p className="font-semibold text-white">Crypto QR payment</p>
                  <p className="text-sm text-cyber-silver">
                    Scan the QR code or open the secure Coinbase Commerce payment page.
                  </p>
                </div>
              </div>

              {cryptoPayment ? (
                <div className="space-y-4 text-center">
                  <div className="mx-auto w-fit rounded-xl bg-white p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={cryptoPayment.qrCodeUrl}
                      alt="Crypto payment QR code"
                      className="h-48 w-48"
                    />
                  </div>
                  <a
                    href={cryptoPayment.hostedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary mx-auto inline-flex text-sm"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Open Payment Page
                  </a>
                  <button
                    type="button"
                    onClick={checkCryptoPayment}
                    disabled={cryptoChecking}
                    className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {cryptoChecking ? "Checking Payment..." : "I Paid - Check Confirmation"}
                  </button>
                </div>
              ) : (
                <p className="text-sm text-cyber-silver">
                  Click below to create a crypto charge and generate your QR code.
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-60"
            disabled={loading || Boolean(cryptoPayment) || (paymentMethod === "card" && !cardReady)}
            aria-busy={loading}
          >
            {loading
              ? "Processing Payment..."
              : paymentMethod === "crypto"
              ? "Generate Crypto QR"
              : "Create Account & Pay"}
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

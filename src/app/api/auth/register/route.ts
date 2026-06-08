import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getUserByEmail, createUser } from "@/lib/db";
import {
  createSubscriptionPayment,
  getStripePriceId,
  hasStripeCheckoutConfig,
  isStripePriceId,
} from "@/lib/stripe";
import {
  createCoinbaseCharge,
  getCoinbaseBusinessConfigError,
  hasCryptoPaymentConfig,
} from "@/lib/crypto-payments";
import { updateUser } from "@/lib/db";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type ValidatedRegistrationInput = {
  name: string;
  email: string;
  password: string;
  plan: "monthly" | "yearly";
  paymentMethod: "card" | "crypto";
  cardBrand: "visa" | "mastercard" | null;
};

function validateRegistrationInput(input: {
  name: unknown;
  email: unknown;
  password: unknown;
  plan: unknown;
  paymentMethod: unknown;
  cardBrand: unknown;
}): { error: string } | ValidatedRegistrationInput {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const password = typeof input.password === "string" ? input.password : "";
  const plan = input.plan === "monthly" || input.plan === "yearly" ? input.plan : null;
  const paymentMethod =
    input.paymentMethod === "card" || input.paymentMethod === "crypto"
      ? input.paymentMethod
      : null;
  const cardBrand =
    input.cardBrand === "visa" || input.cardBrand === "mastercard"
      ? input.cardBrand
      : null;

  if (!name || !email || !password) {
    return { error: "All fields are required." };
  }

  if (name.length < 2 || name.length > 80) {
    return { error: "Full name must be between 2 and 80 characters." };
  }

  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    return { error: "Enter a valid email address." };
  }

  if (password.length < 8 || password.length > 128) {
    return { error: "Password must be between 8 and 128 characters." };
  }

  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return { error: "Password must include at least one letter and one number." };
  }

  if (!plan) {
    return { error: "Select a valid subscription plan." };
  }

  if (!paymentMethod) {
    return { error: "Select a valid payment method." };
  }

  if (paymentMethod === "card" && !cardBrand) {
    return { error: "Select Visa or Mastercard before paying by card." };
  }

  return { name, email, password, plan, paymentMethod, cardBrand };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validation = validateRegistrationInput({
      name: body.name,
      email: body.email,
      password: body.password,
      plan: body.plan,
      paymentMethod: body.paymentMethod ?? "card",
      cardBrand: body.cardBrand,
    });

    if ("error" in validation) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const {
      name,
      email,
      password,
      plan,
      paymentMethod,
      cardBrand,
    } = validation;

    if (paymentMethod === "card" && !hasStripeCheckoutConfig(plan)) {
      const priceId = getStripePriceId(plan);
      const priceVar =
        plan === "monthly" ? "STRIPE_PRICE_MONTHLY" : "STRIPE_PRICE_YEARLY";
      const reason = !isStripePriceId(priceId)
        ? `${priceVar} must be a Stripe Price ID that starts with price_, not a dollar amount.`
        : "Stripe keys are missing.";

      return NextResponse.json(
        { error: `Stripe is not configured correctly. ${reason}` },
        { status: 503 }
      );
    }

    if (paymentMethod === "crypto" && !hasCryptoPaymentConfig()) {
      const reason = getCoinbaseBusinessConfigError() || "Coinbase credentials are missing.";

      return NextResponse.json(
        { error: `Crypto payments are not configured correctly. ${reason}` },
        { status: 503 }
      );
    }

    const existingUser = getUserByEmail(email);
    if (existingUser?.subscriptionStatus === "active") {
      return NextResponse.json(
        { error: "This email already has an active subscription. Please sign in." },
        { status: 409 }
      );
    }

    if (existingUser) {
      const validPassword = await bcrypt.compare(password, existingUser.passwordHash);
      if (!validPassword) {
        return NextResponse.json(
          {
            error:
              "This email is already registered. Sign in or use the original password to retry payment.",
          },
          { status: 409 }
        );
      }
    }

    const passwordHash = existingUser
      ? existingUser.passwordHash
      : await bcrypt.hash(password, 12);
    const user =
      existingUser ||
      createUser({
        id: `user_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        email,
        name,
        passwordHash,
        subscription: null,
        subscriptionStatus: "inactive",
        createdAt: new Date().toISOString(),
      });

    if (paymentMethod === "crypto") {
      let charge: Awaited<ReturnType<typeof createCoinbaseCharge>>;

      try {
        charge = await createCoinbaseCharge(plan, user.id, email);
      } catch (error) {
        console.error("Coinbase crypto charge error", error);
        const message =
          error instanceof Error && error.message.includes("Missing required scope")
            ? error.message
            : "Crypto payment could not be created. Please check your Coinbase Business API credentials and environment mode.";

        return NextResponse.json(
          { error: message },
          { status: 503 }
        );
      }

      if (!charge) {
        return NextResponse.json(
          { error: "Crypto payment could not be created. Please contact support." },
          { status: 503 }
        );
      }

      updateUser(user.id, { name, cryptoChargeId: charge.chargeId });

      return NextResponse.json({
        paymentMethod: "crypto",
        userId: user.id,
        chargeId: charge.chargeId,
        chargeCode: charge.chargeCode,
        hostedUrl: charge.hostedUrl,
        qrCodeUrl: charge.qrCodeUrl,
      });
    }

    const payment = await createSubscriptionPayment(
      plan,
      user.id,
      email,
      cardBrand || undefined
    );
    if (!payment?.clientSecret) {
      return NextResponse.json(
        { error: "Stripe is not configured. Please contact support." },
        { status: 503 }
      );
    }

    return NextResponse.json({
      paymentMethod: "card",
      clientSecret: payment.clientSecret,
      paymentIntentId: payment.paymentIntentId,
      userId: user.id,
    });
  } catch (err) {
    console.error("Error while registering", err);
    return NextResponse.json(
      { error: "Registration failed while preparing card payment." },
      { status: 500 }
    );
  }
}

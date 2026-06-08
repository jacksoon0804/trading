import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getUserByEmail, createUser } from "@/lib/db";
import {
  createSubscriptionPayment,
  getStripePriceId,
  hasStripeCheckoutConfig,
  isStripePriceId,
} from "@/lib/stripe";

export async function POST(req: NextRequest) {
  try {
    const { name, email, password, plan } = await req.json();

    if (!name || !email || !password) {
      return NextResponse.json({ error: "All fields are required" }, { status: 400 });
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }

    const selectedPlan = plan === "monthly" ? "monthly" : "yearly";

    if (!hasStripeCheckoutConfig(selectedPlan)) {
      const priceId = getStripePriceId(selectedPlan);
      const priceVar =
        selectedPlan === "monthly" ? "STRIPE_PRICE_MONTHLY" : "STRIPE_PRICE_YEARLY";
      const reason = !isStripePriceId(priceId)
        ? `${priceVar} must be a Stripe Price ID that starts with price_, not a dollar amount.`
        : "Stripe keys are missing.";

      return NextResponse.json(
        { error: `Stripe is not configured correctly. ${reason}` },
        { status: 503 }
      );
    }

    const existingUser = getUserByEmail(email);
    if (existingUser?.subscriptionStatus === "active") {
      return NextResponse.json({ error: "Email already registered" }, { status: 409 });
    }

    if (existingUser) {
      const validPassword = await bcrypt.compare(password, existingUser.passwordHash);
      if (!validPassword) {
        return NextResponse.json({ error: "Email already registered" }, { status: 409 });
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

    const payment = await createSubscriptionPayment(selectedPlan, user.id, email);
    if (!payment?.clientSecret) {
      return NextResponse.json(
        { error: "Stripe is not configured. Please contact support." },
        { status: 503 }
      );
    }

    return NextResponse.json({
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

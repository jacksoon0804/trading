import { NextRequest, NextResponse } from "next/server";
import { createSession } from "@/lib/auth";
import { getUserById, updateUser } from "@/lib/db";
import { getStripe } from "@/lib/stripe";

export async function POST(req: NextRequest) {
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json({ error: "Stripe is not configured" }, { status: 503 });
  }

  try {
    const { paymentIntentId, userId } = await req.json();

    if (!paymentIntentId || !userId) {
      return NextResponse.json({ error: "Missing payment details" }, { status: 400 });
    }

    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId, {
      expand: ["invoice.subscription"],
    });

    if (paymentIntent.status !== "succeeded") {
      return NextResponse.json({ error: "Payment has not completed" }, { status: 402 });
    }

    const invoice = paymentIntent.invoice as
      | (string & { subscription?: never })
      | {
          subscription?: string | { metadata?: { userId?: string; plan?: string } };
        }
      | null;
    const subscription =
      typeof invoice === "object" && invoice ? invoice.subscription : undefined;
    const subscriptionMeta =
      typeof subscription === "object" && subscription ? subscription.metadata : undefined;
    const subscriptionEndsAt =
      typeof subscription === "object" && subscription && "current_period_end" in subscription
        ? new Date(Number(subscription.current_period_end) * 1000).toISOString()
        : undefined;

    if (subscriptionMeta?.userId && subscriptionMeta.userId !== userId) {
      return NextResponse.json({ error: "Payment does not match user" }, { status: 403 });
    }

    const plan = subscriptionMeta?.plan === "monthly" ? "monthly" : "yearly";
    const user = getUserById(userId);

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const updatedUser = updateUser(userId, {
      subscription: plan,
      subscriptionStatus: "active",
      subscriptionEndsAt,
      stripeCustomerId:
        typeof paymentIntent.customer === "string"
          ? paymentIntent.customer
          : user.stripeCustomerId,
    });

    await createSession({
      userId: user.id,
      email: user.email,
      name: user.name,
      subscription: updatedUser?.subscription || plan,
      subscriptionStatus: updatedUser?.subscriptionStatus || "active",
      subscriptionEndsAt: updatedUser?.subscriptionEndsAt || subscriptionEndsAt,
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Payment confirmation failed" }, { status: 400 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { updateUser } from "@/lib/db";
import type { SubscriptionPlan } from "@/types";

function stripePeriodEnd(value: unknown) {
  if (typeof value !== "number") return undefined;
  return new Date(value * 1000).toISOString();
}

export async function POST(req: NextRequest) {
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  }

  const body = await req.text();
  const sig = req.headers.get("stripe-signature");

  if (!sig || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  try {
    const event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );

    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const userId = session.metadata?.userId;
      const plan = session.metadata?.plan as Exclude<SubscriptionPlan, null>;

      if (userId && plan) {
        const subscription =
          typeof session.subscription === "object" && session.subscription
            ? session.subscription
            : undefined;
        updateUser(userId, {
          subscription: plan,
          subscriptionStatus: "active",
          subscriptionEndsAt: subscription
            ? stripePeriodEnd(subscription.current_period_end)
            : undefined,
          stripeCustomerId: session.customer as string,
        });
      }
    }

    if (
      event.type === "customer.subscription.deleted" ||
      event.type === "customer.subscription.paused"
    ) {
      const subscription = event.data.object;
      const userId = subscription.metadata?.userId;

      if (userId) {
        updateUser(userId, {
          subscriptionStatus: "cancelled",
          subscriptionEndsAt: stripePeriodEnd(subscription.current_period_end),
        });
      }
    }

    if (
      event.type === "invoice.payment_failed" ||
      event.type === "customer.subscription.updated"
    ) {
      const object = event.data.object as {
        metadata?: { userId?: string };
        status?: string;
        current_period_end?: number;
      };
      const userId = object.metadata?.userId;

      if (userId && object.status) {
        updateUser(userId, {
          subscriptionStatus: object.status === "active" ? "active" : "inactive",
          subscriptionEndsAt: stripePeriodEnd(object.current_period_end),
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Webhook error" }, { status: 400 });
  }
}

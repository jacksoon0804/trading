import Stripe from "stripe";
import { getUserById, updateUser } from "@/lib/db";

let stripe: Stripe | null = null;

export function getStripe(): Stripe | null {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  if (!stripe) {
    stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  }
  return stripe;
}

export function getStripePriceId(plan: "monthly" | "yearly") {
  return plan === "monthly"
    ? process.env.STRIPE_PRICE_MONTHLY
    : process.env.STRIPE_PRICE_YEARLY;
}

export function hasStripeCheckoutConfig(plan: "monthly" | "yearly") {
  return Boolean(process.env.STRIPE_SECRET_KEY && getStripePriceId(plan));
}

export async function createCheckoutSession(
  plan: "monthly" | "yearly",
  userId: string,
  email: string
) {
  const stripeClient = getStripe();
  if (!stripeClient) return null;

  const priceId = getStripePriceId(plan);

  if (!priceId) return null;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const user = getUserById(userId);
  let customerId = user?.stripeCustomerId;

  if (!customerId) {
    const customer = await stripeClient.customers.create({
      email,
      metadata: { userId },
    });
    customerId = customer.id;
    updateUser(userId, { stripeCustomerId: customer.id });
  }

  const session = await stripeClient.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${appUrl}/api/stripe/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl}/register?cancelled=true`,
    client_reference_id: userId,
    metadata: { userId, plan },
    subscription_data: {
      metadata: { userId, plan },
    },
    payment_method_types: ["card"],
  });

  return session;
}

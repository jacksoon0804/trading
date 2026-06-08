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

export function isStripePriceId(value: string | undefined) {
  return Boolean(value?.startsWith("price_"));
}

export function hasStripeCheckoutConfig(plan: "monthly" | "yearly") {
  const priceId = getStripePriceId(plan);

  return Boolean(
    process.env.STRIPE_SECRET_KEY &&
      process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY &&
      isStripePriceId(priceId)
  );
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

export async function createSubscriptionPayment(
  plan: "monthly" | "yearly",
  userId: string,
  email: string,
  cardBrand?: "visa" | "mastercard"
) {
  const stripeClient = getStripe();
  if (!stripeClient) return null;

  const priceId = getStripePriceId(plan);
  if (!priceId) return null;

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

  const subscription = await stripeClient.subscriptions.create({
    customer: customerId,
    items: [{ price: priceId }],
    payment_behavior: "default_incomplete",
    payment_settings: {
      payment_method_types: ["card"],
      save_default_payment_method: "on_subscription",
    },
    metadata: {
      userId,
      plan,
      ...(cardBrand ? { selectedCardBrand: cardBrand } : {}),
    },
    expand: ["latest_invoice.payment_intent"],
  });

  const latestInvoice = subscription.latest_invoice as Stripe.Invoice & {
    payment_intent?: Stripe.PaymentIntent;
  };
  const paymentIntent = latestInvoice?.payment_intent;

  if (!paymentIntent?.client_secret) {
    return null;
  }

  return {
    clientSecret: paymentIntent.client_secret,
    paymentIntentId: paymentIntent.id,
    subscriptionId: subscription.id,
    customerId,
  };
}

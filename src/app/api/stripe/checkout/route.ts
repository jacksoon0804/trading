import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createCheckoutSession } from "@/lib/stripe";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { plan } = await req.json();
  if (plan !== "monthly" && plan !== "yearly") {
    return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
  }

  const checkout = await createCheckoutSession(plan, session.userId, session.email);
  if (!checkout?.url) {
    return NextResponse.json(
      { error: "Stripe not configured. Set STRIPE_SECRET_KEY and price IDs in .env" },
      { status: 503 }
    );
  }

  return NextResponse.json({ url: checkout.url });
}

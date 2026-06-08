import { NextRequest, NextResponse } from "next/server";
import { createSession } from "@/lib/auth";
import { getUserById, updateUser } from "@/lib/db";
import { getStripe } from "@/lib/stripe";

export async function GET(req: NextRequest) {
  const stripe = getStripe();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
  const sessionId = req.nextUrl.searchParams.get("session_id");

  if (!stripe || !sessionId) {
    return NextResponse.redirect(`${appUrl}/register?payment=failed`);
  }

  try {
    const checkoutSession = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["subscription"],
    });
    const userId =
      checkoutSession.metadata?.userId || checkoutSession.client_reference_id || "";
    const plan = checkoutSession.metadata?.plan === "monthly" ? "monthly" : "yearly";
    const stripeSubscription =
      typeof checkoutSession.subscription === "object" && checkoutSession.subscription
        ? checkoutSession.subscription
        : undefined;
    const subscriptionEndsAt =
      stripeSubscription && "current_period_end" in stripeSubscription
        ? new Date(Number(stripeSubscription.current_period_end) * 1000).toISOString()
        : undefined;
    const paid =
      checkoutSession.payment_status === "paid" ||
      checkoutSession.status === "complete";

    if (!userId || !paid) {
      return NextResponse.redirect(`${appUrl}/register?payment=failed`);
    }

    const user = getUserById(userId);
    if (!user) {
      return NextResponse.redirect(`${appUrl}/register?payment=failed`);
    }

    const updatedUser = updateUser(userId, {
      subscription: plan,
      subscriptionStatus: "active",
      subscriptionEndsAt,
      stripeCustomerId:
        typeof checkoutSession.customer === "string"
          ? checkoutSession.customer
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

    return NextResponse.redirect(`${appUrl}/dashboard?payment=success`);
  } catch {
    return NextResponse.redirect(`${appUrl}/register?payment=failed`);
  }
}

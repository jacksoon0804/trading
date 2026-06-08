import { NextRequest, NextResponse } from "next/server";
import { createSession, getSubscriptionEndDate } from "@/lib/auth";
import { getUserById, updateUser } from "@/lib/db";
import { getCoinbaseCharge, isCoinbaseChargeConfirmed } from "@/lib/crypto-payments";

export async function POST(req: NextRequest) {
  try {
    const { chargeId, userId } = await req.json();

    if (!chargeId || !userId) {
      return NextResponse.json({ error: "Missing crypto payment details" }, { status: 400 });
    }

    const charge = await getCoinbaseCharge(chargeId);

    if (!charge || charge.metadata?.userId !== userId) {
      return NextResponse.json({ error: "Crypto payment not found" }, { status: 404 });
    }

    if (!isCoinbaseChargeConfirmed(charge)) {
      return NextResponse.json({ pending: true }, { status: 202 });
    }

    const plan = charge.metadata?.plan === "monthly" ? "monthly" : "yearly";
    const user = getUserById(userId);

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const updatedUser = updateUser(userId, {
      subscription: plan,
      subscriptionStatus: "active",
      subscriptionEndsAt: getSubscriptionEndDate(plan),
      cryptoChargeId: charge.id,
    });

    await createSession({
      userId: user.id,
      email: user.email,
      name: user.name,
      subscription: updatedUser?.subscription || plan,
      subscriptionStatus: updatedUser?.subscriptionStatus || "active",
      subscriptionEndsAt: updatedUser?.subscriptionEndsAt,
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Crypto payment confirmation failed" }, { status: 400 });
  }
}

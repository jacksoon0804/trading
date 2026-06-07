import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getUserByEmail, createUser, updateUser } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { createCheckoutSession } from "@/lib/stripe";

export async function POST(req: NextRequest) {
  try {
    const { name, email, password, plan, paymentMethod } = await req.json();

    if (!name || !email || !password) {
      return NextResponse.json({ error: "All fields are required" }, { status: 400 });
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }

    if (getUserByEmail(email)) {
      return NextResponse.json({ error: "Email already registered" }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const selectedPlan = plan === "monthly" ? "monthly" : "yearly";

    const user = createUser({
      id: `user_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      email,
      name,
      passwordHash,
      subscription: null,
      subscriptionStatus: "inactive",
      createdAt: new Date().toISOString(),
    });

    if (paymentMethod === "stripe") {
      const session = await createCheckoutSession(selectedPlan, user.id, email);
      if (session?.url) {
        return NextResponse.json({ checkoutUrl: session.url });
      }
    }

    // Dev fallback: activate subscription without Stripe
    updateUser(user.id, {
      subscription: selectedPlan,
      subscriptionStatus: "active",
    });

    await createSession({
      userId: user.id,
      email: user.email,
      name: user.name,
      subscription: selectedPlan,
      subscriptionStatus: "active",
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

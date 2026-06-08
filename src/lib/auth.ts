import { SignJWT, jwtVerify } from "jose";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import type { SessionPayload } from "@/types";
import { getUserById, updateUser } from "@/lib/db";

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "dev-secret-change-in-production"
);

const COOKIE_NAME = "aitradeify_session";
const EXPIRY = "7d";
export const SUBSCRIPTION_EXPIRED_MESSAGE =
  "Your subscription has finished. Please upgrade or renew to continue using AI Tradeify.";

export function isSubscriptionExpired(subscriptionEndsAt?: string | null) {
  if (!subscriptionEndsAt) return false;
  const endTime = Date.parse(subscriptionEndsAt);
  return Number.isFinite(endTime) && endTime <= Date.now();
}

export function getSubscriptionEndDate(plan: "monthly" | "yearly", from = new Date()) {
  const end = new Date(from);
  if (plan === "monthly") {
    end.setMonth(end.getMonth() + 1);
  } else {
    end.setFullYear(end.getFullYear() + 1);
  }
  return end.toISOString();
}

export async function createSession(payload: SessionPayload) {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(EXPIRY)
    .sign(SECRET);

  cookies().set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const token = cookies().get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, SECRET);
    const session = payload as unknown as SessionPayload;
    const user = getUserById(session.userId);

    if (!user) return null;

    const expired =
      user.subscriptionStatus === "active" && isSubscriptionExpired(user.subscriptionEndsAt);
    const normalizedUser = expired
      ? updateUser(user.id, { subscriptionStatus: "inactive" }) || user
      : user;

    return {
      userId: normalizedUser.id,
      email: normalizedUser.email,
      name: normalizedUser.name,
      subscription: normalizedUser.subscription,
      subscriptionStatus: normalizedUser.subscriptionStatus,
      subscriptionEndsAt: normalizedUser.subscriptionEndsAt,
      subscriptionExpired: expired || isSubscriptionExpired(normalizedUser.subscriptionEndsAt),
    };
  } catch {
    return null;
  }
}

export function deleteSession() {
  cookies().delete(COOKIE_NAME);
}

export function hasActiveSubscription(session: SessionPayload | null): boolean {
  return (
    session !== null &&
    session.subscriptionStatus === "active" &&
    session.subscription !== null &&
    !session.subscriptionExpired &&
    !isSubscriptionExpired(session.subscriptionEndsAt)
  );
}

export function subscriptionRequiredResponse(session: SessionPayload | null) {
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!hasActiveSubscription(session)) {
    return NextResponse.json(
      {
        error: SUBSCRIPTION_EXPIRED_MESSAGE,
        subscriptionExpired: true,
        subscriptionEndsAt: session.subscriptionEndsAt,
      },
      { status: 402 }
    );
  }

  return null;
}

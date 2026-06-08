import { NextRequest, NextResponse } from "next/server";
import { updateUser } from "@/lib/db";
import { getSubscriptionEndDate } from "@/lib/auth";
import { verifyCoinbaseWebhookSignature } from "@/lib/crypto-payments";
import type { SubscriptionPlan } from "@/types";

type WebhookRecord = Record<string, unknown>;
type PaidPlan = Exclude<SubscriptionPlan, null>;

function asRecord(value: unknown): WebhookRecord | undefined {
  return value && typeof value === "object" ? (value as WebhookRecord) : undefined;
}

function getString(value: unknown) {
  return typeof value === "string" ? value : undefined;
}

function findMetadata(record: WebhookRecord | undefined): WebhookRecord | undefined {
  if (!record) return undefined;

  const direct = asRecord(record.metadata);
  if (direct) return direct;

  const candidates = [
    record.data,
    record.resource,
    record.transfer,
    record.payment,
    record.checkout,
    record.charge,
    record.payload,
    record.attributes,
  ];

  for (const candidate of candidates) {
    const nested = findMetadata(asRecord(candidate));
    if (nested) return nested;
  }

  return undefined;
}

function getEvent(payload: WebhookRecord) {
  const event = asRecord(payload.event) || payload;
  const data = asRecord(event.data) || asRecord(payload.data);
  const metadata = findMetadata(data) || findMetadata(event);

  return {
    type: getString(event.type) || getString(payload.type),
    id:
      getString(data?.id) ||
      getString(event.id) ||
      getString(asRecord(data?.resource)?.id) ||
      getString(asRecord(data?.transfer)?.id),
    userId:
      getString(metadata?.userId) ||
      getString(metadata?.user_id) ||
      getString(metadata?.clientUserId),
    plan: (getString(metadata?.plan) === "monthly" ? "monthly" : "yearly") as PaidPlan,
  };
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature =
    req.headers.get("x-cc-webhook-signature") ||
    req.headers.get("x-coinbase-signature");

  if (!verifyCoinbaseWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    const payload = JSON.parse(rawBody) as WebhookRecord;
    const event = getEvent(payload);

    if (!event.userId) {
      return NextResponse.json({ received: true });
    }

    if (
      event.type === "charge:confirmed" ||
      event.type === "charge:resolved" ||
      event.type === "payments.transfers.completed"
    ) {
      updateUser(event.userId, {
        subscription: event.plan,
        subscriptionStatus: "active",
        subscriptionEndsAt: getSubscriptionEndDate(event.plan),
        cryptoChargeId: event.id,
      });
    }

    if (
      event.type === "charge:failed" ||
      event.type === "charge:delayed" ||
      event.type === "payments.transfers.failed"
    ) {
      updateUser(event.userId, {
        subscriptionStatus: "inactive",
        cryptoChargeId: event.id,
      });
    }

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Webhook error" }, { status: 400 });
  }
}

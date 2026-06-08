import { NextRequest, NextResponse } from "next/server";
import { getSession, subscriptionRequiredResponse } from "@/lib/auth";
import { generateSignalHistory } from "@/lib/signals";

export async function GET(req: NextRequest) {
  const session = await getSession();
  const guard = subscriptionRequiredResponse(session);
  if (guard) return guard;

  const ticker = req.nextUrl.searchParams.get("ticker") || undefined;
  const interval = req.nextUrl.searchParams.get("interval") || "1";
  const tradeStyle =
    req.nextUrl.searchParams.get("tradeStyle") === "swing" ? "swing" : "day";

  const signals = await generateSignalHistory(12, ticker, { interval, tradeStyle });
  return NextResponse.json({ signals });
}

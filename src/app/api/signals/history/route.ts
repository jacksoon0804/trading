import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { generateSignalHistory } from "@/lib/signals";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ticker = req.nextUrl.searchParams.get("ticker") || undefined;
  const interval = req.nextUrl.searchParams.get("interval") || "1";
  const tradeStyle =
    req.nextUrl.searchParams.get("tradeStyle") === "swing" ? "swing" : "day";

  const signals = await generateSignalHistory(12, ticker, { interval, tradeStyle });
  return NextResponse.json({ signals });
}

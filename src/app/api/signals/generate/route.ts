import { NextRequest, NextResponse } from "next/server";
import { getSession, subscriptionRequiredResponse } from "@/lib/auth";
import { generateSignal } from "@/lib/signals";

export async function GET(req: NextRequest) {
  const session = await getSession();
  const guard = subscriptionRequiredResponse(session);
  if (guard) return guard;

  const ticker = req.nextUrl.searchParams.get("ticker") || "MEXC:BTCUSDT";
  const interval = req.nextUrl.searchParams.get("interval") || "1";
  const tradeStyle =
    req.nextUrl.searchParams.get("tradeStyle") === "swing" ? "swing" : "day";

  try {
    const signal = await generateSignal(ticker, { interval, tradeStyle });

    return NextResponse.json({ signal });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to fetch live market signal",
      },
      { status: 502 }
    );
  }
}

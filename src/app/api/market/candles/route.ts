import { NextRequest, NextResponse } from "next/server";
import { getSession, subscriptionRequiredResponse } from "@/lib/auth";
import { getMarketCandles } from "@/lib/market-data";

export async function GET(req: NextRequest) {
  const session = await getSession();
  const guard = subscriptionRequiredResponse(session);
  if (guard) return guard;

  const symbol = req.nextUrl.searchParams.get("symbol") || "MEXC:BTCUSDT";
  const interval = req.nextUrl.searchParams.get("interval") || "1";
  const limit = Number(req.nextUrl.searchParams.get("limit") || 100);

  try {
    const candles = await getMarketCandles(symbol, interval, limit);

    return NextResponse.json({ candles });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unable to fetch market candles",
      },
      { status: 502 }
    );
  }
}

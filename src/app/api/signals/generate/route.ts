import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { generateSignal } from "@/lib/signals";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ticker = req.nextUrl.searchParams.get("ticker") || "BINANCE:BTCUSDT";
  const cleanTicker = ticker.replace("BINANCE:", "").replace("NASDAQ:", "");

  const signal = generateSignal(cleanTicker);

  return NextResponse.json({ signal });
}

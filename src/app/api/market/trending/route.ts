import { NextRequest, NextResponse } from "next/server";
import { getSession, subscriptionRequiredResponse } from "@/lib/auth";
import {
  getTrendingMarkets,
  type TrendingAssetType,
  type TrendingPeriod,
} from "@/lib/trending";

const ASSETS = new Set(["all", "stock", "crypto"]);
const PERIODS = new Set(["day", "week"]);

export async function GET(req: NextRequest) {
  const session = await getSession();
  const guard = subscriptionRequiredResponse(session);
  if (guard) return guard;

  const assetParam = req.nextUrl.searchParams.get("asset") || "all";
  const periodParam = req.nextUrl.searchParams.get("period") || "day";
  const limitParam = Number(req.nextUrl.searchParams.get("limit") || 8);

  const asset = ASSETS.has(assetParam)
    ? (assetParam as "all" | TrendingAssetType)
    : "all";
  const period = PERIODS.has(periodParam) ? (periodParam as TrendingPeriod) : "day";
  const limit = Number.isFinite(limitParam)
    ? Math.min(Math.max(Math.round(limitParam), 4), 16)
    : 8;

  try {
    const markets = await getTrendingMarkets(asset, period, limit);
    return NextResponse.json({ markets });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to fetch trending markets",
      },
      { status: 502 }
    );
  }
}

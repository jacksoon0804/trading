import { NextResponse } from "next/server";
import { getOnlineUsersCount, getLiveConfidence } from "@/lib/signals";
import { getSocialProof } from "@/lib/config";

export async function GET() {
  const social = getSocialProof();

  return NextResponse.json({
    onlineUsers: getOnlineUsersCount(social.onlineUsersMin, social.onlineUsersMax),
    confidence: getLiveConfidence(),
    totalMembers: social.totalMembers,
  });
}

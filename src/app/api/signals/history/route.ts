import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { generateSignalHistory } from "@/lib/signals";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const signals = generateSignalHistory(12);
  return NextResponse.json({ signals });
}

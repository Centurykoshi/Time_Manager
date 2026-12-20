import { NextResponse } from "next/server";
import { accountChanged } from "@/lib/account-request";
import { getCurrentUser, getDashboardSnapshot } from "@/lib/dashboard";
import { getTimeZoneFromHeaders } from "@/lib/timezone";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    const mismatch = accountChanged(request, user.id);
    if (mismatch) return mismatch;
    const timeZone = getTimeZoneFromHeaders(request.headers);
    const snapshot = await getDashboardSnapshot(user, timeZone);
    return NextResponse.json(snapshot);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

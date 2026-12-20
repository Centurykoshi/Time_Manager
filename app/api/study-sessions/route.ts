import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, recordStudySession } from "@/lib/dashboard";
import { getTimeZoneFromHeaders } from "@/lib/timezone";

function failure(error: unknown) {
  if (error instanceof Error && error.message === "Unauthorized") {
    return NextResponse.json({ error: "Sign in to access your study sessions." }, { status: 401 });
  }
  if (error instanceof Error && error.message === "Session account changed") {
    return NextResponse.json({ error: "This pending session belongs to a different account." }, { status: 409 });
  }
  console.error("Study sessions request failed", error);
  return NextResponse.json({ error: "Study sessions are temporarily unavailable. Please retry." }, { status: 503 });
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    const sessions = await prisma.studySession.findMany({
      where: { userId: user.id },
      orderBy: { startedAt: "desc" },
      take: 12,
    });
    return NextResponse.json({ sessions });
  } catch (error) { return failure(error); }
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const bad = (error: string) => NextResponse.json({ error }, { status: 400 });
  if (!body || typeof body !== "object" || !Number.isFinite(body.durationMinutes) || body.durationMinutes <= 0 || body.durationMinutes > 2147483647) {
    return bad("A positive durationMinutes is required.");
  }
  if (body.clientSessionId !== undefined &&
    (typeof body.clientSessionId !== "string" || !/^[a-z0-9-]{1,80}$/i.test(body.clientSessionId))) {
    return bad("Invalid client session ID.");
  }
  if (body.userId !== undefined && typeof body.userId !== "string") return bad("Invalid account.");
  if (body.source !== undefined && !["TIMER","MANUAL","IMPORTED"].includes(body.source)) return bad("Invalid session source.");
  if ([body.notes, body.subject].some(value => value != null && typeof value !== "string")) return bad("Invalid subject or notes.");
  for (const value of [body.startedAt, body.endedAt]) {
    if (value !== undefined && (typeof value !== "string" || !Number.isFinite(Date.parse(value)))) return bad("Invalid session date.");
  }
  try {
    const session = await recordStudySession({
      durationMinutes: body.durationMinutes,
      startedAt: body.startedAt ? new Date(body.startedAt) : undefined,
      endedAt: body.endedAt ? new Date(body.endedAt) : undefined,
      subject: body.subject ?? null, notes: body.notes ?? null,
      source: body.source ?? "TIMER", clientSessionId: body.clientSessionId, expectedUserId: body.userId,
      timeZone: getTimeZoneFromHeaders(request.headers),
    });
    return NextResponse.json({ session }, { status: 201 });
  } catch (error) { return failure(error); }
}

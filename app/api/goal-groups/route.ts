import { accountChanged } from "@/lib/account-request";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/dashboard";

import { goalRouteError } from "@/lib/goal-route-error";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    const mismatch = accountChanged(request, user.id);
    if (mismatch) return mismatch;
    const groups = await prisma.goalGroup.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } });

    return NextResponse.json({ groups });
  } catch (error) {
    return goalRouteError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    const mismatch = accountChanged(request, user.id);
    if (mismatch) return mismatch;
    const body = (await request.json()) as { name?: string; slug?: string; type?: "WEEKLY" | "MONTHLY" | "YEARLY" | "ALL_TIME" };

    const name = body.name?.trim();
    const slug = body.slug?.trim();
    const type = body.type?.trim();

    if (!name || !slug || !type) {
      return NextResponse.json({ error: "name, slug and type are required" }, { status: 400 });
    }

    const existing = await prisma.goalGroup.findFirst({ where: { userId: user.id, slug } });
    if (existing) return NextResponse.json({ group: existing }, { status: 200 });

    const group = await prisma.goalGroup.create({
      data: {
        userId: user.id,
        name,
        slug,
        type,
      },
    });

    return NextResponse.json({ group }, { status: 201 });
  } catch (error) {
    return goalRouteError(error);
  }
}

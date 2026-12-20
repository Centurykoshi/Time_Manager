import { accountChanged } from "@/lib/account-request";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/dashboard";
import { defaultGoalGroups } from "@/lib/default-goal-groups";
import { goalRouteError } from "@/lib/goal-route-error";
import { prisma } from "@/lib/prisma";

// An intentional, authenticated write. The DB's unique (userId, slug) key
// makes simultaneous first visits and retries safe without overwriting custom names.
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    const mismatch = accountChanged(request, user.id);
    if (mismatch) return mismatch;
    await prisma.goalGroup.createMany({
      data: defaultGoalGroups.map((group) => ({ userId: user.id, ...group })),
      skipDuplicates: true,
    });

    const groups = await prisma.goalGroup.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ groups });
  } catch (error) {
    return goalRouteError(error);
  }
}

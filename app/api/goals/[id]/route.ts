import { accountChanged } from "@/lib/account-request";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/dashboard";
import { getGoalCheckInXp } from "@/lib/xp";

type Params = {
  params: Promise<{ id: string }>;
};

class ProgressConflict extends Error {}

export async function PATCH(request: NextRequest, { params }: Params) {
  const user = await getCurrentUser().catch(() => null);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const mismatch = accountChanged(request, user.id);
  if (mismatch) return mismatch;

  try {
    const { id } = await params;
    const existing = await prisma.goal.findFirst({ where: { id, userId: user.id } });
    const body = (await request.json()) as {
      title?: string;
      description?: string | null;
      cadence?: "WEEKLY" | "MONTHLY" | "YEARLY" | "ALL_TIME";
      targetValue?: number;
      currentValue?: number;
      expectedCurrentValue?: number;
      undoEntryId?: string;
      unit?: string;
      isArchived?: boolean;
      goalGroupId?: string | null;
      goalTagId?: string | null;
    };

    if (body.goalTagId) {
      const tag = await prisma.todoTag.findFirst({ where: { id: body.goalTagId, userId: user.id } });
      if (!tag) {
        return NextResponse.json({ error: "Goal tag not found." }, { status: 404 });
      }
    }

    if (!existing) return NextResponse.json({ error: "Goal not found." }, { status: 404 });

    if (body.expectedCurrentValue !== undefined && body.expectedCurrentValue !== existing.currentValue) {
      throw new ProgressConflict();
    }
    if (body.currentValue !== undefined && (!Number.isInteger(body.currentValue) || body.currentValue < 0 || body.currentValue > Math.max(existing.targetValue, existing.currentValue))) {
      return NextResponse.json({ error: "Progress must be a whole number within the goal target." }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const updateResult = await tx.goal.updateMany({
        where: { id, userId: user.id, currentValue: body.currentValue === undefined ? undefined : body.expectedCurrentValue ?? existing.currentValue },
        data: {
          title: body.title?.trim(),
          description: body.description === undefined ? undefined : body.description?.trim() || null,
          cadence: body.cadence,
          targetValue: body.targetValue === undefined ? undefined : Math.max(1, Math.round(body.targetValue)),
          currentValue: body.currentValue === undefined ? undefined : Math.max(0, Math.round(body.currentValue)),
          unit: body.unit === undefined ? undefined : body.unit.trim() || "sessions",
          isArchived: body.isArchived,
          goalGroupId: body.goalGroupId === undefined ? undefined : body.goalGroupId,
          goalTagId: body.goalTagId === undefined ? undefined : body.goalTagId,
        },
      });


      if (updateResult.count === 0) return null;

      const updated = await tx.goal.findFirstOrThrow({
        where: { id, userId: user.id },
        include: { goalGroup: true, goalTag: true },
      });
      // Progress and its XP adjustment should always succeed or fail together.
      const delta = updated.currentValue - existing.currentValue;
      let progressEntryId: string | undefined;
      if (body.currentValue !== undefined && delta !== 0) {
        const xpPerUnit = getGoalCheckInXp(updated.targetValue, updated.cadence, updated.goalTag?.goalXp);
        if (body.undoEntryId) {
          const latest = await tx.todoItem.findFirst({
            where: { userId: user.id, goalId: id },
            orderBy: [{ completedAt: "desc" }, { createdAt: "desc" }, { id: "desc" }],
            select: { id: true, xpEarned: true },
          });
          if (!latest || latest.id !== body.undoEntryId || latest.xpEarned !== xpPerUnit * -delta) {
            throw new ProgressConflict();
          }
          // Remove the exact entry, preserving its original day and any daily cap.
          await tx.todoItem.delete({ where: { id: latest.id } });
        } else {
          const action = delta > 0 ? "Goal check-in" : "Goal rollback";
          const entry = await tx.todoItem.create({
            data: {
              title: `${action}: ${updated.title}`,
              description: `${delta > 0 ? "Logged" : "Reversed"} ${Math.abs(delta)} ${updated.unit} for ${updated.title}.`,
              isDone: true,
              difficulty: "MEDIUM",
              xpEarned: xpPerUnit * delta,
              completedAt: new Date(),
              userId: user.id,
              goalId: id,
            },
            select: { id: true },
          });
          progressEntryId = entry.id;
        }
      }
      return { goal: updated, progressEntryId };
    });
    if (!result) throw new ProgressConflict();
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ProgressConflict) return NextResponse.json({ error: "Progress changed since it was loaded." }, { status: 409 });
    return NextResponse.json({ error: "Unable to save progress." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const user = await getCurrentUser();
    const mismatch = accountChanged(request, user.id);
    if (mismatch) return mismatch;
    const { id } = await params;

    const deleteResult = await prisma.goal.deleteMany({ where: { id, userId: user.id } });

    if (deleteResult.count === 0) {
      return NextResponse.json({ error: "Goal not found." }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

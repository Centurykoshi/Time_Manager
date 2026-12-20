import type { PrismaClient } from "@/generated/prisma";

type SessionWrite = {
  userId: string;
  clientSessionId?: string;
  startedAt: Date;
  endedAt: Date;
  durationMinutes: number;
  subject: string | null;
  notes: string | null;
  source: "TIMER" | "MANUAL" | "IMPORTED";
  day: Date;
  weekStart: Date;
  weekEnd: Date;
};

/** Keep the session and both derived totals in one PostgreSQL transaction. */
export function writeStudySession(db: Pick<PrismaClient, "$transaction">, input: SessionWrite) {
  const { day, weekStart, weekEnd, clientSessionId, ...data } = input;
  const { userId, durationMinutes } = data;
  return db.$transaction(async tx => {
    // The id is scoped to the authenticated user. ON CONFLICT also coordinates
    // concurrent deliveries from the main timer, another tab, or an offline retry.
    const id = clientSessionId ? "timer:" + userId + ":" + clientSessionId : undefined;
    const inserted = id
      ? await tx.studySession.createMany({ data: { ...data, id }, skipDuplicates: true })
      : null;
    const session = id
      ? await tx.studySession.findUniqueOrThrow({ where: { id } })
      : await tx.studySession.create({ data });
    if (inserted?.count === 0) return session; // Already credited; do not touch summaries.

    const counts = await tx.todoItem.groupBy({ by: ["isDone"], where: { userId }, _count: { _all: true } });
    const todosPlanned = counts.reduce((sum, row) => sum + row._count._all, 0);
    const todosCompleted = counts.find(row => row.isDone)?._count._all ?? 0;
    const daily = await tx.dailyStudySummary.upsert({
      where: { userId_day: { userId, day } },
      create: { userId, day, studiedMinutes: durationMinutes, focusSessions: 1, todosPlanned, todosCompleted },
      update: { studiedMinutes: { increment: durationMinutes }, focusSessions: { increment: 1 }, todosPlanned, todosCompleted },
      select: { focusSessions: true },
    });
    await tx.weeklyStudySummary.upsert({
      where: { userId_weekStart: { userId, weekStart } },
      create: { userId, weekStart, weekEnd, studiedMinutes: durationMinutes, focusSessions: 1, todosCompleted, studyDays: 1 },
      update: { weekEnd, studiedMinutes: { increment: durationMinutes }, focusSessions: { increment: 1 },
        todosCompleted, studyDays: { increment: daily.focusSessions === 1 ? 1 : 0 } },
    });
    return session;
  });
}

import { accountChanged } from "@/lib/account-request";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/dashboard";
import { getSessionXp, getXpLevel } from "@/lib/xp";
import { dateFromKey, getTimeZoneFromHeaders, toDateKeyInTimeZone } from "@/lib/timezone";
import { addXpDays, getXpDayTotal, type XpDay } from "@/lib/xp-report";

export async function GET(request: Request) {
  const user = await getCurrentUser().catch(() => null);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const mismatch = accountChanged(request, user.id);
  if (mismatch) return mismatch;

  try {
    const timeZone = getTimeZoneFromHeaders(request.headers);
    const now = new Date();
    const ninetyDaysAgo = new Date(now);
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
    const [completedTodos, studySessions] = await Promise.all([
      prisma.todoItem.findMany({
        where: { userId: user.id, isDone: true, xpEarned: { not: 0 }, completedAt: { gte: ninetyDaysAgo } },
        orderBy: { completedAt: "desc" },
        select: { id: true, title: true, difficulty: true, xpEarned: true, completedAt: true, goalId: true },
        take: 1000,
      }),
      prisma.studySession.findMany({
        where: { userId: user.id, durationMinutes: { gt: 0 }, startedAt: { gte: ninetyDaysAgo } },
        orderBy: { startedAt: "desc" },
        select: { durationMinutes: true, startedAt: true },
        take: 1000,
      }),
    ]);

    const days = new Map<string, XpDay & { tasksCompleted: number }>();
    const newDay = () => ({ taskXp: 0, focusXp: 0, goalXp: 0, tasksCompleted: 0 });
    for (const todo of completedTodos) {
      if (!todo.completedAt) continue;
      const key = toDateKeyInTimeZone(todo.completedAt, timeZone);
      const day = days.get(key) ?? newDay();
      if (todo.goalId) {
        day.goalXp += todo.xpEarned;
      } else {
        day.taskXp += todo.xpEarned;
        if (todo.xpEarned > 0) day.tasksCompleted += 1;
      }
      days.set(key, day);
    }

    for (const session of studySessions) {
      const sessionXp = getSessionXp(session.durationMinutes);
      if (sessionXp <= 0) continue;
      const key = toDateKeyInTimeZone(session.startedAt, timeZone);
      const day = days.get(key) ?? newDay();
      day.focusXp += sessionXp;
      days.set(key, day);
    }

    const totalXp = Array.from(days.values()).reduce((sum, day) => sum + getXpDayTotal(day), 0);
    const today = toDateKeyInTimeZone(now, timeZone);
    const firstRecorded = [...days.keys()].sort()[0] ?? today;
    const sevenDaysAgo = addXpDays(today, -6);
    const firstDay = firstRecorded < sevenDaysAgo ? firstRecorded : sevenDaysAgo;
    const weekday = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" });
    const dailyXp = [];
    for (let key = firstDay; key <= today; key = addXpDays(key, 1)) {
      const record = days.get(key) ?? newDay();
      dailyXp.push({ day: key, label: weekday.format(dateFromKey(key)), xp: getXpDayTotal(record), ...record });
    }

    return NextResponse.json({
      summary: {
        totalXp,
        tasksCompleted: completedTodos.filter((todo) => !todo.goalId && todo.xpEarned > 0).length,
        ...getXpLevel(totalXp),
      },
      dailyXp,
      recentTasks: completedTodos.map(({ goalId, ...event }) => ({ ...event, source: goalId ? "goal" : "task" })),
    });
  } catch {
    return NextResponse.json({ error: "Unable to load experience." }, { status: 500 });
  }
}

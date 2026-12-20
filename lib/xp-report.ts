import { MAX_DAILY_XP } from "./xp";

export type XpDay = { taskXp: number; goalXp: number; focusXp: number };

export function getRawXpDayTotal(day: XpDay) {
  return day.taskXp + day.goalXp + day.focusXp;
}

export function getXpDayTotal(day: XpDay) {
  return Math.max(0, Math.min(MAX_DAILY_XP, getRawXpDayTotal(day)));
}

// Date keys already represent days in the user's selected time zone; do not
// apply that offset again when stepping forward or backward across the calendar.
export function addXpDays(key: string, days: number) {
  const date = new Date(`${key}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function formatXpEventLabel(event: { source?: "task" | "goal"; xpEarned: number }) {
  return event.source === "goal" ? event.xpEarned < 0 ? "Goal adjustment" : "Goal check-in" : "Task";
}

export function formatSignedXp(xp: number) {
  return `${xp > 0 ? "+" : ""}${xp} XP`;
}

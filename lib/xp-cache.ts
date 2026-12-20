"use client";

import type { AccountFetch } from "./account-bound-fetch";
import { getTimeZoneHeaders } from "@/lib/timezone";

export type XpResponse = {
  summary: {
    totalXp: number;
    tasksCompleted: number;
    level: number;
    xpIntoLevel: number;
    xpToNextLevel: number;
    progress: number;
  };
  dailyXp: Array<{ day: string; label: string; xp: number; tasksCompleted: number; taskXp?: number; focusXp?: number; goalXp?: number }>;
  recentTasks: Array<{
    id: string;
    title: string;
    difficulty: string;
    source?: "task" | "goal";
    xpEarned: number;
    completedAt: string | null;
  }>;
};

export async function fetchXp(request: AccountFetch): Promise<XpResponse> {
  const response = await request("/api/xp", { headers: getTimeZoneHeaders() });
  if (!response.ok) throw new Error("Failed to load XP data.");
  return response.json();
}

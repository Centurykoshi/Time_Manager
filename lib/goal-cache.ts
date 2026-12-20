"use client";

import type { AccountFetch } from "./account-bound-fetch";

import { hasDefaultGoalGroups } from "./default-goal-groups";
import { Goal, GoalGroup, groupOrder } from "@/app/components/goals";

export type GoalRecord = Goal & { isArchived?: boolean };

export type GoalCacheData = {
  groups: GoalGroup[];
  goals: GoalRecord[];
};

export async function fetchGoals(request: AccountFetch): Promise<GoalCacheData> {
  const [groupsResponse, goalsResponse] = await Promise.all([request("/api/goal-groups"), request("/api/goals")]);
  if (!groupsResponse.ok || !goalsResponse.ok) {
    throw new Error("Couldn't load goals. Please try again.");
  }
  let { groups } = (await groupsResponse.json()) as { groups: GoalGroup[] };
  const { goals } = (await goalsResponse.json()) as { goals: GoalRecord[] };
  if (!hasDefaultGoalGroups(groups)) {
    const initialized = await request("/api/goal-groups/defaults", { method: "POST" });
    if (!initialized.ok) throw new Error("Couldn't initialize goal groups. Please try again.");
    ({ groups } = (await initialized.json()) as { groups: GoalGroup[] });
  }
  return { groups: [...groups].sort((a, b) => groupOrder.indexOf(a.type) - groupOrder.indexOf(b.type)), goals };
}

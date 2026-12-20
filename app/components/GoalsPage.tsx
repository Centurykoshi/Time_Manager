"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Plus, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { type GoalCadence, type GoalGroup, goalPeriodLabels, groupOrder } from "./goals";
import { GoalDetailPage } from "./GoalDetailPage";
import { GoalProgressCard } from "./GoalProgressCard";
import { Button } from "./ui/button";
import { toast } from "sonner";
import { notifyGoalReached } from "@/lib/notifications";
import { DIFFICULTY_XP, type Difficulty } from "@/lib/xp";
import { useDashboardResources } from "./DashboardResources";
import type { GoalRecord } from "@/lib/goal-cache";

function formatDifficultyLabel(difficulty: Difficulty) {
  return difficulty.charAt(0) + difficulty.slice(1).toLowerCase();
}

export type GoalInput = { title: string; target: number; unit: string; cadence: GoalCadence; description: string; difficulty: Difficulty };

export function GoalsPage() {
  const { goals: resource, request } = useDashboardResources();
  const [goals, setGoals] = useState<GoalRecord[]>([]);
  const [groups, setGroups] = useState<GoalGroup[]>([]);
  const [isLoading, setIsLoading] = useState(() => !resource.get());
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [activeGroupFilter, setActiveGroupFilter] = useState<GoalCadence | "ALL">("ALL");
  const [showCreate, setShowCreate] = useState(false);
  const newGoalButton = useRef<HTMLButtonElement>(null);
  const latestGoals = useRef(goals);

  const applyGoalData = (groupsData: GoalGroup[], goalsData: GoalRecord[]) => {
    setGroups(groupsData);
    latestGoals.current = goalsData;
    setGoals(goalsData);
    setIsLoading(false);
  };

  const writeGoalData = (groupsData: GoalGroup[], goalsData: GoalRecord[]) => {
    applyGoalData(groupsData, goalsData);
    resource.set({ groups: groupsData, goals: goalsData });
  };

  useEffect(() => {
    let active = true;

    const unsubscribe = resource.subscribe((nextData) => {
      if (!active || !nextData) return;
      setFailed(false);
      applyGoalData(nextData.groups, nextData.goals);
    });

    const loadAll = async () => {
      try {
        const cachedData = resource.get();
        if (cachedData) {
          if (active) {
            applyGoalData(cachedData.groups, cachedData.goals);
          }
          return;
        }

        const nextData = await resource.load();
        if (active) {
          applyGoalData(nextData.groups, nextData.goals);
        }
      } catch (err) {
        console.error(err);
        if (active && !resource.get()) {
          setFailed(true);
          setIsLoading(false);
        }
      }
    };

    setFailed(false);
    setIsLoading(!resource.get());
    void loadAll();

    return () => {
      active = false;
      unsubscribe();
    };
  }, [attempt, resource]);

  const ensureTag = async (tagName: string, goalXp: number) => {
    const trimmed = tagName.trim();
    if (!trimmed) return null;

    try {
      const response = await request("/api/todo-tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, goalXp }),
      });

      if (!response.ok) {
        return null;
      }

      const payload = (await response.json()) as { tag: { id: string } };
      return payload.tag;
    } catch {
      return null;
    }
  };

  const closeForm = () => {
    setShowCreate(false);
    requestAnimationFrame(() => newGoalButton.current?.focus());
  };

  const createGoal = async ({ title, target, description, unit, cadence, difficulty }: GoalInput) => {
    const tag = await ensureTag(formatDifficultyLabel(difficulty), DIFFICULTY_XP[difficulty]);
    const res = await request("/api/goals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title, description: description || null, targetValue: target, cadence, currentValue: 0,
        unit, goalGroupId: groups.find((group) => group.type === cadence)?.id ?? null, goalTagId: tag?.id ?? null,
      }),
    });
    if (!res.ok) throw new Error("Couldn’t create the goal. Try again.");
    const { goal } = await res.json() as { goal: GoalRecord };
    writeGoalData(groups, [goal, ...latestGoals.current]);
    setActiveGroupFilter("ALL");
    window.dispatchEvent(new Event("dashboard:changed"));
    closeForm();
    toast.success("Goal created");
  };

  const handleUpdateProgress = async (goal: GoalRecord, newValue: number, undoEntryId?: string) => {
    const response = await request(`/api/goals/${goal.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentValue: newValue, expectedCurrentValue: goal.currentValue, undoEntryId }),
    });
    if (response.status === 409) {
      await resource.load(true).catch(() => {});
      throw new Error("Progress changed elsewhere. Review the current number before trying again.");
    }
    if (!response.ok) throw new Error("Couldn’t save progress. Try again.");
    const { goal: updated, progressEntryId } = await response.json() as { goal: GoalRecord; progressEntryId?: string };
    writeGoalData(groups, latestGoals.current.map((item) => item.id === goal.id ? updated : item));
    window.dispatchEvent(new Event("dashboard:changed"));
    if (!undoEntryId && updated.currentValue >= updated.targetValue && goal.currentValue < goal.targetValue) {
      notifyGoalReached(updated.title);
    }
    return { value: updated.currentValue, progressEntryId };
  };

  const handleDeleteGoal = async (id: string) => {
    const response = await request(`/api/goals/${id}`, { method: "DELETE" });
    if (!response.ok) throw new Error("Couldn’t delete the goal. Try again.");
    writeGoalData(groups, latestGoals.current.filter((goal) => goal.id !== id));
    window.dispatchEvent(new Event("dashboard:changed"));
    toast.success("Goal deleted");
  };

  const visible = goals.filter((goal) => activeGroupFilter === "ALL" || (goal.goalGroup?.type ?? goal.cadence) === activeGroupFilter);
  const active = visible.filter((goal) => goal.currentValue < goal.targetValue);
  const completed = visible.filter((goal) => goal.currentValue >= goal.targetValue);
  const renderCard = (goal: GoalRecord) => (
    <GoalProgressCard key={goal.id} goal={goal} onDelete={handleDeleteGoal} onUpdateProgress={handleUpdateProgress} />
  );

  return (
    <motion.section initial={false} animate={{ opacity: 1 }} className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Goals</h1>
          <p className="mt-2 text-sm text-muted-foreground">Set a target and log progress as you go.</p>
        </div>
        <Button ref={newGoalButton} disabled={isLoading || failed || showCreate} aria-expanded={showCreate} onClick={() => setShowCreate(true)}>
          <Plus className="size-4" aria-hidden="true" /> New goal
        </Button>
      </header>

      {showCreate && <GoalDetailPage initialCadence={activeGroupFilter === "ALL" ? "WEEKLY" : activeGroupFilter} onCreate={createGoal} onCancel={closeForm} />}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter goals by time frame">
        {(["ALL", ...groupOrder] as const).map((period) => (
          <Button key={period} size="sm" variant={activeGroupFilter === period ? "default" : "outline"} aria-pressed={activeGroupFilter === period} onClick={() => setActiveGroupFilter(period)}>
            {period === "ALL" ? "All" : goalPeriodLabels[period]}
          </Button>
        ))}
      </div>

      {failed ? (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl border border-border/60 p-4">
          <p>Couldn’t load goals.</p>
          <Button variant="outline" onClick={() => setAttempt((value) => value + 1)}>Try again</Button>
        </div>
      ) : isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">Loading goals…</p>
      ) : (
        <>
          <section className="space-y-3" aria-label="Goal list">
            <h2 className="text-lg font-semibold">Active goals <span className="ml-1 text-sm text-muted-foreground">{active.length}</span></h2>
            {active.length === 0 && (
              <div className="flex gap-3 rounded-2xl border border-dashed border-border/60 bg-muted/15 p-5">
                <Target className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="font-medium">{goals.length ? "No active goals in this view" : "What do you want to work toward?"}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{goals.length ? "Pick another time frame or add a goal." : "Try starting with something small, like 3 sketches in 7 days."}</p>
                  {!showCreate && <Button className="mt-3" variant="outline" size="sm" onClick={() => setShowCreate(true)}>Create a goal</Button>}
                </div>
              </div>
            )}
            <div className="grid gap-3 xl:grid-cols-2">{[...active, ...completed].map(renderCard)}</div>
          </section>
        </>
      )}
    </motion.section>
  );
}

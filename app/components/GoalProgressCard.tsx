"use client";

import { useState, type FormEvent } from "react";
import { Check, Plus, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import type { GoalRecord } from "@/lib/goal-cache";
import { cadenceWindowDays, getGoalPace, getGoalPaceLabel, getGoalProgress, goalPeriodLabels } from "./goals";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

function singular(unit: string) {
  if (/ies$/i.test(unit)) return unit.slice(0, -3) + "y";
  if (/(ches|shes|sses|xes|zzes)$/i.test(unit)) return unit.slice(0, -2);
  return /[^s]s$/i.test(unit) ? unit.slice(0, -1) : unit;
}

export function GoalProgressCard({ goal, onDelete, onUpdateProgress }: {
  goal: GoalRecord;
  onDelete: (id: string) => Promise<void>;
  onUpdateProgress: (goal: GoalRecord, value: number, undoEntryId?: string) => Promise<{ value: number; progressEntryId?: string }>;
}) {
  const [showOptions, setShowOptions] = useState(false);
  const [adjusted, setAdjusted] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [undo, setUndo] = useState<{ before: number; after: number; entryId: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const progress = getGoalProgress(goal);
  const pace = getGoalPace(goal);
  const completed = goal.currentValue >= goal.targetValue;
  const deadline = goal.createdAt && goal.cadence !== "ALL_TIME"
    ? new Date(new Date(goal.createdAt).getTime() + cadenceWindowDays[goal.cadence] * 86_400_000)
    : null;
  const valueLabel = `${goal.currentValue} of ${goal.targetValue} ${goal.unit}`;

  async function saveProgress(value: number, undoEntryId?: string) {
    if (saving || value === goal.currentValue) return;
    setSaving(true);
    setError("");
    try {
      const saved = await onUpdateProgress(goal, value, undoEntryId);
      setUndo(saved.progressEntryId ? { before: goal.currentValue, after: saved.value, entryId: saved.progressEntryId } : null);
      setFeedback(undoEntryId ? "Progress restored." : "Progress saved. See Experience for XP.");
      setShowOptions(false);
    } catch (err) {
      setFeedback("");
      setError(err instanceof Error ? err.message : "Couldn’t save progress.");
    } finally {
      setSaving(false);
    }
  }

  function saveCustom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!adjusted.trim()) return;
    const amount = Number(adjusted);
    if (!Number.isInteger(amount) || amount < 0 || amount > goal.targetValue) return;
    void saveProgress(amount);
  }

  async function remove() {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await onDelete(goal.id);
    } catch {
      setError("Couldn’t delete the goal. Try again.");
      setSaving(false);
    }
  }

  return (
    <article className={cn("min-w-0 space-y-3 rounded-2xl border border-border/60 bg-card/85 p-4", completed && "border-primary/30 bg-primary/5")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words font-semibold">{goal.title}</h3>
          <p className="text-xs text-muted-foreground">
            {deadline ? `${goalPeriodLabels[goal.cadence]} · target by ${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(deadline)}` : goalPeriodLabels[goal.cadence]}
          </p>
        </div>
        {completed && <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 px-2 py-1 text-xs font-medium text-primary"><Check className="size-3" /> Complete</span>}
      </div>
      {goal.description && <p className="break-words text-sm text-muted-foreground">{goal.description}</p>}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-1 text-sm">
          <p className="font-medium">{valueLabel}</p>
          {!completed && pace && <span className="text-xs text-muted-foreground">{getGoalPaceLabel(goal)}</span>}
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-secondary/75" role="progressbar" aria-label={goal.title} aria-valuenow={progress} aria-valuetext={valueLabel}>
          <div className="h-full rounded-full bg-primary motion-safe:transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!completed && <Button size="sm" onClick={() => void saveProgress(Math.min(goal.currentValue + 1, goal.targetValue))} disabled={saving}><Plus className="size-4" aria-hidden="true" /> Log 1 {singular(goal.unit)}</Button>}
        <Button size="sm" variant="ghost" aria-expanded={showOptions} onClick={() => { setShowOptions(!showOptions); setConfirmDelete(false); setAdjusted(String(goal.currentValue)); }} disabled={saving}><SlidersHorizontal className="size-4" aria-hidden="true" /> Adjust</Button>
        {undo && undo.after === goal.currentValue && <Button size="sm" variant="outline" onClick={() => void saveProgress(undo.before, undo.entryId)} disabled={saving}>Undo</Button>}
      </div>
      {showOptions && (
        <div className="space-y-3 rounded-xl border border-border/60 p-3">
          <form onSubmit={saveCustom} className="space-y-1">
            <label className="text-sm font-medium" htmlFor={`goal-progress-${goal.id}`}>Set total {goal.unit} logged</label>
            <div className="flex flex-wrap gap-2">
              <Input type="number" inputMode="numeric" min={0} max={goal.targetValue} step={1} id={`goal-progress-${goal.id}`} className="w-28" required value={adjusted} onChange={(event) => setAdjusted(event.target.value)} />
              <Button size="sm" type="submit" disabled={saving || Number(adjusted) === goal.currentValue}>Save total</Button>
            </div>
          </form>
          {confirmDelete ? (
            <div className="space-y-2">
              <p className="text-sm">Delete this goal and its XP entries? This can’t be undone.</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="destructive" size="sm" onClick={() => void remove()} disabled={saving}>Delete goal</Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmDelete(false)} disabled={saving}>Keep goal</Button>
              </div>
            </div>
          ) : <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => setConfirmDelete(true)} disabled={saving}>Delete…</Button>}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <p role="status" className="text-xs text-muted-foreground empty:hidden">{saving ? "Saving…" : feedback}</p>
    </article>
  );
}

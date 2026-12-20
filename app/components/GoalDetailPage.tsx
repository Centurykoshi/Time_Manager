"use client";

import { useState, type FormEvent } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { DIFFICULTY_XP, type Difficulty } from "@/lib/xp";
import { cadenceWindowDays, goalPeriodLabels, groupOrder, type GoalCadence } from "./goals";
import type { GoalInput } from "./GoalsPage";

const difficulties = Object.keys(DIFFICULTY_XP) as Difficulty[];
const selectStyle = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring";

export function GoalDetailPage({ initialCadence, onCreate, onCancel }: {
  initialCadence: GoalCadence;
  onCreate: (goal: GoalInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("");
  const [unit, setUnit] = useState("");
  const [cadence, setCadence] = useState(initialCadence);
  const [description, setDescription] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("MEDIUM");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const amount = Number(target);
    if (!title.trim() || !unit.trim() || !Number.isInteger(amount) || amount < 1 || amount > 2_147_483_647) {
      setError("Enter a goal name, what you’re counting, and a whole number above zero.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await onCreate({ title: title.trim(), unit: unit.trim(), target: amount, cadence, description: description.trim(), difficulty });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t create the goal. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-primary/25 bg-muted/15 p-4 sm:p-5" aria-labelledby="new-goal-heading">
      <h2 id="new-goal-heading" className="text-lg font-semibold">Create a goal</h2>
      <label className="block space-y-1.5 text-sm font-medium">
        <span>Goal name</span>
        <Input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Draw every week" required />
      </label>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <label className="min-w-0 space-y-1.5 text-sm font-medium">
          <span>Target</span>
          <Input type="number" inputMode="numeric" min={1} max={2_147_483_647} step={1} value={target} onChange={(event) => setTarget(event.target.value)} placeholder="3" required />
        </label>
        <label className="min-w-0 space-y-1.5 text-sm font-medium">
          <span>Count in</span>
          <Input value={unit} onChange={(event) => setUnit(event.target.value)} placeholder="sketches" required />
        </label>
        <label className="col-span-2 min-w-0 space-y-1.5 text-sm font-medium sm:col-span-1">
          <span>Time frame</span>
          <select className={selectStyle} value={cadence} onChange={(event) => setCadence(event.target.value as GoalCadence)}>
            {groupOrder.map((period) => <option key={period} value={period}>{period === "ALL_TIME" ? goalPeriodLabels[period] : `${goalPeriodLabels[period]} · ${cadenceWindowDays[period]} days`}</option>)}
          </select>
        </label>
      </div>
      <p className="text-sm text-muted-foreground">
        {target || "3"} {unit.trim() || "sketches"} {cadence === "ALL_TIME" ? "with no deadline" : `in ${cadenceWindowDays[cadence]} days`}
        <span className="block text-xs">Log progress manually. The count doesn’t reset automatically.</span>
      </p>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">More options</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="space-y-1.5 font-medium"><span>Notes (optional)</span><Input value={description} onChange={(event) => setDescription(event.target.value)} /></label>
          <label className="space-y-1.5 font-medium"><span>Difficulty (affects XP)</span><select className={selectStyle} value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)}>{difficulties.map((option) => <option key={option} value={option}>{option.charAt(0) + option.slice(1).toLowerCase()}</option>)}</select></label>
        </div>
      </details>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving}>{saving ? "Creating…" : "Create goal"}</Button>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>Cancel</Button>
      </div>
    </form>
  );
}

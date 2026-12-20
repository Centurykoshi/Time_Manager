"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SharedTodoDifficulty } from "@/lib/todo-cache";
import { useDashboardResources } from "./DashboardResources";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

export type TaskDraft = {
  title: string;
  description: string | null;
  estimatedMinutes: number | null;
  difficulty: SharedTodoDifficulty;
};

type Props = {
  canEdit: boolean;
  compact?: boolean;
  onAdd: (draft: TaskDraft) => boolean;
};

export function TaskComposer(props: Props) {
  const { ownerId } = useDashboardResources();
  // Reset any unsent text when the account changes, including guest vs. loading.
  const accountKey = ownerId === undefined ? "loading" : ownerId === null ? "guest" : "account:" + ownerId;
  return <TaskForm key={accountKey} {...props} />;
}

function TaskForm({ canEdit, compact = false, onAdd }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const estimateInput = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [estimate, setEstimate] = useState("");
  const [difficulty, setDifficulty] = useState<SharedTodoDifficulty>("EASY");
  const [expanded, setExpanded] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<"estimate" | "save" | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!canEdit || !trimmedTitle) return;

    const minutes = estimate.trim() === "" ? null : Number(estimate);
    if (estimateInput.current?.validity.badInput || (minutes !== null && (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440))) {
      setError("estimate");
      setExpanded(true);
      requestAnimationFrame(() => estimateInput.current?.focus());
      return;
    }

    if (!onAdd({ title: trimmedTitle, description: note.trim() || null, estimatedMinutes: minutes, difficulty })) {
      setError("save");
      return;
    }

    setTitle("");
    setNote("");
    setEstimate("");
    setDifficulty("EASY");
    setExpanded(false);
    setError(null);
    setMessage(`Added: ${trimmedTitle}`);
    input.current?.focus();
  }

  const field = "min-w-0 w-full rounded-lg border border-border/60 bg-background/45 px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const estimateError = error === "estimate";

  return (
    <form aria-labelledby={id + "-heading"} noValidate onSubmit={submit}
      className={cn("min-w-0 shrink-0 rounded-xl border border-border/50 bg-background/35", compact ? "p-3" : "p-4 sm:p-5")}>
      <h2 id={id + "-heading"} className={cn("font-semibold", compact ? "mb-1.5 text-sm" : "mb-2 text-base")}>{compact ? "Quick add" : "Add a task"}</h2>
      <div className="flex min-w-0 flex-wrap items-end gap-2">
        <div className="min-w-[8.5rem] flex-1">
          <label htmlFor={id + "-title"} className={compact ? "sr-only" : "mb-1 block text-xs font-medium text-muted-foreground"}>Task title</label>
          <Input id={id + "-title"} ref={input} value={title} maxLength={160} required disabled={!canEdit}
            placeholder="What needs doing?" className="h-10 min-w-0 rounded-lg bg-background/55"
            onChange={event => { setTitle(event.target.value); setMessage(""); setError(null); }} />
        </div>
        <Button type="submit" size="lg" disabled={!canEdit || !title.trim()} className="shrink-0 rounded-lg">
          <Plus aria-hidden="true" className="size-4" /> Add task
        </Button>
      </div>
      <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <button type="button" aria-expanded={expanded} aria-controls={id + "-details"} disabled={!canEdit}
          onClick={() => setExpanded(!expanded)}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-md text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
          <ChevronDown aria-hidden="true" className={cn("size-3.5 motion-safe:transition-transform", expanded && "rotate-180")} />
          Task details <span className="opacity-75">(optional)</span>
        </button>
        <p role="status" className="min-w-0 max-w-full break-words text-xs text-primary">{error ? "" : message}</p>
      </div>
      <div id={id + "-details"} hidden={!expanded} className="mt-2 space-y-2 border-t border-border/40 pt-3">
        <div>
          <label htmlFor={id + "-note"} className="mb-1 block text-xs font-medium text-muted-foreground">Notes</label>
          <textarea id={id + "-note"} rows={2} maxLength={1000} value={note} disabled={!canEdit}
            onChange={event => setNote(event.target.value)} placeholder="Anything to remember?" className={field} />
        </div>
        <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
          <div>
            <label htmlFor={id + "-estimate"} className="mb-1 block text-xs font-medium text-muted-foreground">Estimate (minutes)</label>
            <input id={id + "-estimate"} ref={estimateInput} type="number" min={1} max={1440} step={1} inputMode="numeric"
              value={estimate} disabled={!canEdit} placeholder="e.g. 25" aria-invalid={estimateError || undefined}
              aria-describedby={estimateError ? id + "-error" : undefined}
              onChange={event => { setEstimate(event.target.value); if (estimateError) setError(null); }} className={field} />
          </div>
          <div>
            <label htmlFor={id + "-difficulty"} className="mb-1 block text-xs font-medium text-muted-foreground">Difficulty</label>
            <select id={id + "-difficulty"} value={difficulty} disabled={!canEdit} className={field}
              onChange={event => setDifficulty(event.target.value as SharedTodoDifficulty)}>
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
              <option value="BOSS">Boss</option>
            </select>
          </div>
        </div>
      </div>
      {error && <p id={id + "-error"} role="alert" className="mt-2 text-xs text-destructive">
        {estimateError ? "Enter a whole number from 1 to 1,440 minutes." : "Couldn’t add the task. Your draft is still here; try again."}
      </p>}
    </form>
  );
}

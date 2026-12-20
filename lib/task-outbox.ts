import type { SharedTodo } from "./todo-cache";

export type TaskAction =
  | { kind: "add"; task: SharedTodo }
  | { kind: "change"; id: string; fields: Pick<Partial<SharedTodo>, "isDone" | "difficulty"> }
  | { kind: "remove"; id: string };

export type TaskEntry = { key: string; order: number; action: TaskAction };

export function applyAction(tasks: SharedTodo[], action: TaskAction): SharedTodo[] {
  if (action.kind === "add") {
    return tasks.some(t => t.id === action.task.id) ? tasks : [action.task, ...tasks];
  }
  if (action.kind === "remove") return tasks.filter(t => t.id !== action.id);
  return tasks.map(t => t.id === action.id ? { ...t, ...action.fields } : t);
}

// An entry has its own localStorage key: one tab acknowledging an edit must never
// replace an array that another tab has just appended to.
export function outboxPrefix(owner: string) {
  return "focusflow:task-outbox:v1:" + encodeURIComponent(owner) + ":";
}

export function readOutbox(storage: Storage, owner: string): TaskEntry[] {
  const prefix = outboxPrefix(owner);
  const entries: TaskEntry[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(prefix)) continue;
    const raw = storage.getItem(key);
    if (!raw) continue;
    const entry = JSON.parse(raw) as TaskEntry;
    if (entry.key !== key || !Number.isFinite(entry.order) || !entry.action?.kind)
      throw new Error("Unreadable pending task edit");
    entries.push(entry);
  }
  return entries.sort((a, b) => a.order - b.order || a.key.localeCompare(b.key));
}

export function enqueue(storage: Storage, owner: string, action: TaskAction): TaskEntry {
  const existing = readOutbox(storage, owner);
  const entry = {
    key: outboxPrefix(owner) + crypto.randomUUID(),
    order: Math.max(Date.now(), (existing.at(-1)?.order ?? 0) + 1),
    action,
  };
  storage.setItem(entry.key, JSON.stringify(entry));
  return entry;
}

export function requestFor(action: TaskAction) {
  if (action.kind === "add") {
    const { id, title, createdAt, difficulty, description, estimatedMinutes } = action.task;
    return { path: "/api/todos", method: "POST", body: JSON.stringify({ id, title, createdAt, difficulty, description, estimatedMinutes }) };
  }
  return { path: "/api/todos/" + encodeURIComponent(action.id),
    method: action.kind === "change" ? "PATCH" : "DELETE",
    body: action.kind === "change" ? JSON.stringify(action.fields) : undefined };
}

export function errorKind(status: number): "auth" | "conflict" | "offline" {
  if (status === 401 || status === 403) return "auth";
  return status >= 400 && status < 500 && ![408, 425, 429].includes(status) ? "conflict" : "offline";
}

"use client";

import { getTimeZoneHeaders } from "./timezone";
import { readLocalTodos, writeLocalTodos } from "./local-todos";
import { invalidateTodoCache, type SharedTodo } from "./todo-cache";
import { applyAction, enqueue, errorKind, outboxPrefix, readOutbox, requestFor, type TaskAction, type TaskEntry } from "./task-outbox";

type State = "loading" | "ready" | "guest" | "syncing" | "offline" | "auth" | "conflict" | "storage";
type View = { todos: SharedTodo[]; status: State; pending: number; canEdit: boolean; blocked?: string };
export const initialTaskView: View = { todos: [], status: "loading", pending: 0, canEdit: false };

export function createTaskStore(owner: string | null | undefined) {
  let base: SharedTodo[] = [], view = initialTaskView, busy = false, active = false, initialized = false;
  const listeners = new Set<() => void>();
  let blockedKey: string | undefined;
  let needsSnapshot = true;

  function publish(status: State, entries: TaskEntry[] = []) {
    view = {
      todos: entries.reduce((tasks, op) => applyAction(tasks, op.action), base),
      status, pending: entries.length, canEdit: initialized && status !== "storage",
      blocked: status === "conflict" && blockedKey ? blockedKey : undefined,
    };
    for (const notify of listeners) notify();
  }
  const entries = () => typeof owner === "string" ? readOutbox(localStorage, owner) : [];
  function publishQueue(status: State) {
    try { publish(status, entries()); } catch { publish("storage"); }
  }

  async function cycle(reload = false) {
    if (reload) needsSnapshot = true;
    if (!active || busy || !owner) return;
    busy = true;
    blockedKey = undefined;
    const work = async () => {
      if (!active) return;
      let sent = false;
      try {
        if (needsSnapshot) {
          const request = await fetch("/api/todos", { cache: "no-store", headers: { "x-task-owner": owner } });
          if (!active) return;
          if (!request.ok) { publishQueue(errorKind(request.status)); return; }
          const data: { todos: SharedTodo[] } = await request.json();
          if (!active) return;
          base = data.todos;
          needsSnapshot = false;
        }
        // Re-read pending edits after each network call. A fresh GET never hides optimistic edits.
        let queue = entries();
        if (queue.length) publish("syncing", queue);
        while (active && queue.length) {
          const entry = queue[0], spec = requestFor(entry.action);
          const response = await fetch(spec.path, {
            method: spec.method, body: spec.body,
            headers: { "Content-Type": "application/json", "x-task-owner": owner, ...getTimeZoneHeaders() },
          });
          if (!active) return; // Uncertain outcome: leave entry for idempotent replay.
          if (!response.ok && !(spec.method === "DELETE" && response.status === 404)) {
            blockedKey = entry.key;
            publishQueue(errorKind(response.status));
            return;
          }
          if (spec.method === "DELETE") base = applyAction(base, entry.action);
          else {
            const { todo } = await response.json() as { todo: SharedTodo };
            if (!active) return;
            base = [todo, ...base.filter(t => t.id !== todo.id)];
          }
          localStorage.removeItem(entry.key);
          sent = true;
          queue = entries();
          publish(queue.length ? "syncing" : "ready", queue);
        }
        if (active) { initialized = true; publishQueue("ready"); }
      } catch {
        if (active) publishQueue("offline");
      } finally {
        if (sent) {
          invalidateTodoCache();
          window.dispatchEvent(new Event("dashboard:changed"));
        }
      }
    };
    try {
      if (navigator.locks) await navigator.locks.request(outboxPrefix(owner), work);
      else await work();
    } finally { busy = false; }
  }

  function refresh() {
    if (owner === undefined) return;
    if (owner === null) {
      try { base = readLocalTodos(); initialized = true; publish("guest"); } catch { publish("storage"); }
    } else {
      initialized = true;
      publishQueue(view.status === "ready" ? "ready" : "loading");
      void cycle(true);
    }
  }
  function start() {
    active = true;
    invalidateTodoCache();
    refresh();
    const onStorage = (event: StorageEvent) => {
      if (owner && event.key?.startsWith(outboxPrefix(owner))) {
        publishQueue(view.status);
        void cycle(true);
      } else if (owner === null) refresh();
    };
    window.addEventListener("online", refresh);
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      window.removeEventListener("online", refresh);
      window.removeEventListener("storage", onStorage);
    };
  }
  function mutate(action: TaskAction) {
    if (!active || !view.canEdit) return false;
    try {
      if (owner === null) {
        const next = applyAction(readLocalTodos(), action);
        writeLocalTodos(next.map(t => ({ ...t, dueAt: t.dueAt ?? undefined })));
        base = next;
        publish("guest");
      } else if (owner) {
        enqueue(localStorage, owner, action);
        publishQueue(view.status === "offline" || view.status === "auth" ? view.status : "syncing");
        void cycle();
      } else return false;
      return true;
    } catch { publishQueue("storage"); return false; }
  }
  function discardBlocked() {
    if (!view.blocked || !owner) return;
    try { localStorage.removeItem(view.blocked); blockedKey = undefined; refresh(); } catch { publishQueue("storage"); }
  }
  return { start, refresh, mutate, discardBlocked,
    subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
    getSnapshot: () => view };
}


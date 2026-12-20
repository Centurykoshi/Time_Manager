"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { SharedTodo } from "./todo-cache";
import { createTaskStore, initialTaskView } from "./task-sync-store";

export function useTaskSync(ownerId: string | null | undefined) {
  const store = useMemo(() => createTaskStore(ownerId), [ownerId]);
  useEffect(() => store.start(), [store]);
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, () => initialTaskView);
  return { ...snapshot, retry: store.refresh, discardBlocked: store.discardBlocked, mutate: store.mutate };
}

export function newTask(title: string): SharedTodo {
  return { id: crypto.randomUUID(), title, createdAt: new Date().toISOString(), isDone: false,
    completedAt: null, priority: "MEDIUM", difficulty: "EASY" };
}


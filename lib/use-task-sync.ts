"use client";

import { useSyncExternalStore } from "react";
import type { SharedTodo } from "./todo-cache";
import { initialTaskView } from "./task-sync-store";

import { useDashboardResources } from "@/app/components/DashboardResources";

export function useTaskSync() {
  const { tasks: store } = useDashboardResources();
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, () => initialTaskView);
  return { ...snapshot, retry: store.refresh, discardBlocked: store.discardBlocked, mutate: store.mutate };
}

export function newTask(title: string): SharedTodo {
  return { id: crypto.randomUUID(), title, createdAt: new Date().toISOString(), isDone: false,
    completedAt: null, priority: "MEDIUM", difficulty: "EASY" };
}

"use client";

import type { useTaskSync } from "@/lib/use-task-sync";

export function TaskSyncNotice({ sync }: { sync: ReturnType<typeof useTaskSync> }) {
  const { status, pending, retry, blocked, discardBlocked } = sync;
  if (status === "ready" || status === "loading" && !pending) return null;
  const count = pending ? `${pending} edit${pending === 1 ? "" : "s"} waiting to sync.` : "";
  const message = {
    loading: "Checking tasks.", syncing: "Saving changes…",
    guest: "Guest tasks stay in this browser.",
    offline: "Tasks couldn’t reach the server. Changes will retry when you reconnect.",
    auth: "Your session changed. Sign in to the same account to sync its edits.",
    conflict: "The server rejected a task change. Retry, or discard the blocked edit to continue.",
    storage: "Browser storage is unavailable. No new edit will be accepted until it is available.",
  }[status];
  return <div role="status" className="my-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
    <span>{message} {count}</span>
    {["offline", "auth", "conflict", "storage"].includes(status) &&
      <button type="button" onClick={retry} className="font-medium text-primary underline">Retry</button>}
    {blocked && <button type="button" onClick={discardBlocked} className="underline">Discard blocked edit</button>}
  </div>;
}


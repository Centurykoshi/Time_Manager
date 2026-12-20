/** A finished timer's payload never changes, even if its first response is lost. */
export type PendingTimerSession = {
  clientSessionId: string;
  userId: string;
  durationMinutes: number;
  startedAt: string;
  endedAt: string;
  timeZone: string;
};

const prefix = "focusflow:pending-timer:v1:";
const volatile = new Map<string, PendingTimerSession>();
function key(userId: string, id = "") {
  return prefix + encodeURIComponent(userId) + ":" + id;
}

/** The synchronized timer deadline is shared across dashboards observing the same run. */
export function makePendingSession(userId: string, runId: string, seconds: number, endedMs: number, timeZone: string): PendingTimerSession {
  return { userId, clientSessionId: runId, durationMinutes: Math.max(1, Math.round(seconds / 60)),
    startedAt: new Date(endedMs - seconds * 1000).toISOString(), endedAt: new Date(endedMs).toISOString(), timeZone };
}

function isDraft(value: unknown, userId: string): value is PendingTimerSession {
  if (!value || typeof value !== "object") return false;
  const x = value as Partial<PendingTimerSession>;
  return x.userId === userId && typeof x.clientSessionId === "string" && /^[a-z0-9-]{1,80}$/i.test(x.clientSessionId)
    && Number.isInteger(x.durationMinutes) && (x.durationMinutes ?? 0) > 0
    && typeof x.startedAt === "string" && Number.isFinite(Date.parse(x.startedAt))
    && typeof x.endedAt === "string" && Number.isFinite(Date.parse(x.endedAt)) && typeof x.timeZone === "string";
}

export function pendingSessions(storage: Storage | null, userId: string): PendingTimerSession[] {
  const expected = key(userId);
  const found = new Map<string, PendingTimerSession>();
  for (const [k,v] of volatile) if (k.startsWith(expected)) found.set(k, v);
  try {
    if (storage) for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (!k?.startsWith(expected)) continue;
      try {
        const v: unknown = JSON.parse(storage.getItem(k) ?? "null");
        if (isDraft(v, userId) && k === key(userId, v.clientSessionId)) found.set(k, v);
      } catch { /* One corrupt entry must not hide the others. */ }
    }
  } catch { /* The in-memory copy still permits retry if browser storage is disabled. */ }
  return [...found.values()].sort((a,b) => a.endedAt.localeCompare(b.endedAt));
}

export function enqueueSession(storage: Storage | null, draft: PendingTimerSession) {
  const k = key(draft.userId, draft.clientSessionId);
  const previous = pendingSessions(storage, draft.userId).find(x => x.clientSessionId === draft.clientSessionId);
  const item = previous ?? draft;
  // Only retain a volatile fallback when persistence is unavailable. This lets
  // another tab acknowledge a saved item via its normal storage event.
  try {
    if (!storage) throw new Error("Storage unavailable");
    storage.setItem(k, JSON.stringify(item));
    volatile.delete(k);
  } catch { volatile.set(k, item); }
  return item;
}

export function forgetSession(storage: Storage | null, draft: PendingTimerSession) {
  const k = key(draft.userId, draft.clientSessionId);
  volatile.delete(k);
  try { storage?.removeItem(k); } catch { /* A later replay is safe on the server. */ }
}

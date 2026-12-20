"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TIMEZONE_HEADER } from "@/lib/timezone";
import { enqueueSession, forgetSession, pendingSessions, type PendingTimerSession } from "@/lib/timer-outbox";

function storage(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}

export function useTimerOutbox(userId?: string) {
  const [items, setItems] = useState<PendingTimerSession[]>([]);
  const [sending, setSending] = useState(false);
  const currentUser = useRef(userId);
  currentUser.current = userId;
  const inFlight = useRef(new Map<string, Promise<void>>());

  const refresh = useCallback(() => {
    const owner = currentUser.current;
    setItems(owner ? pendingSessions(storage(), owner) : []);
    setSending(inFlight.current.size > 0);
  }, []);

  useEffect(() => {
    const id = window.setTimeout(refresh, 0);
    window.addEventListener("storage", refresh);
    return () => { window.clearTimeout(id); window.removeEventListener("storage", refresh); };
  }, [userId, refresh]);

  const send = (item: PendingTimerSession) => {
    if (currentUser.current && currentUser.current !== item.userId) return Promise.resolve();
    const id = item.userId + ":" + item.clientSessionId;
    const existing = inFlight.current.get(id);
    if (existing) return existing;
    const request = (async () => {
      try {
        const response = await fetch("/api/study-sessions", {
          method: "POST", signal: AbortSignal.timeout(20000),
          headers: { "Content-Type": "application/json", [TIMEZONE_HEADER]: item.timeZone },
          body: JSON.stringify({ ...item, source: "TIMER" }),
        });
        if (!response.ok) return; // Retain and show the same frozen payload for explicit retry.
        forgetSession(storage(), item);
        window.dispatchEvent(new Event("dashboard:changed"));
      } catch { /* Offline or lost response: keep the item for retry. */ }
      finally { inFlight.current.delete(id); refresh(); }
    })();
    inFlight.current.set(id, request);
    refresh();
    return request;
  };

  return {
    items: items.filter(item => item.userId === userId), sending,
    submit: (item: PendingTimerSession) => send(enqueueSession(storage(), item)),
    retry: () => Promise.all((currentUser.current ? pendingSessions(storage(), currentUser.current) : []).map(send)),
  };
}

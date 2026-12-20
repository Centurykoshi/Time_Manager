"use client";

import { useCallback, useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { createAccountFetch, recheckDashboardIdentity } from "@/lib/account-bound-fetch";
import type { DashboardSnapshot } from "@/lib/dashboard-types";
import { getTimeZoneHeaders } from "@/lib/timezone";

type DashboardSession = { user: { id: string; email: string; name: string; image?: string } };

export function useDashboardIdentity() {
  const [session, setSession] = useState<DashboardSession | null>();
  const [sessionFailed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retrySession = () => { setFailed(false); setAttempt((n) => n + 1); };

  useEffect(() => {
    let active = true;
    let generation = 0;
    let pending = false;
    const signedOut = () => {
      setSession(null);
      if (new URLSearchParams(window.location.search).get("mini") === "1") {
        window.location.replace("/login?redirect=%2F%3Fmini%3D1");
      }
    };

    const verify = (clearPrevious = false) => {
      if (pending && !clearPrevious) return;
      const check = ++generation;
      pending = true;
      if (clearPrevious) setSession(undefined);
      void authClient.getSession({ fetchOptions: { cache: "no-store" } }).then(({ data, error }) => {
        if (!active || check !== generation) return;
        if (error && error.status !== 401) {
          setFailed(true);
          return;
        }
        setFailed(false);
        const user = data?.user;
        if (user?.id && !user.email?.includes("focus.local")) {
          setSession({ user: { ...user, image: user.image ?? undefined } });
        } else {
          signedOut();
        }
      }).catch(() => { if (active && check === generation) setFailed(true); })
        .finally(() => { if (check === generation) pending = false; });
    };

    const onFocus = () => verify();
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) verify(); };
    const onMismatch = () => verify(true);
    verify();
    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener(recheckDashboardIdentity, onMismatch);
    return () => {
      active = false;
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener(recheckDashboardIdentity, onMismatch);
    };
  }, [attempt]);

  return { session, sessionFailed, retrySession };
}

export function useDashboardSnapshot(ownerId: string | null | undefined) {
  const [result, setResult] = useState<{ ownerId: string; snapshot: DashboardSnapshot | null; failed: boolean } | null>(null);
  // Mask the old account synchronously, before React cleans up its request.
  const current = result?.ownerId === ownerId ? result : null;
  const refreshSnapshot = useCallback(() => {
    window.dispatchEvent(new Event("dashboard:changed"));
  }, []);

  useEffect(() => {
    if (!ownerId) {
      setResult(null);
      return;
    }
    const boundOwner = ownerId;
    const send = createAccountFetch(boundOwner, () => window.dispatchEvent(new Event(recheckDashboardIdentity)));
    let request: AbortController | undefined;
    let day = new Date().toDateString();
    const load = async () => {
      request?.abort();
      const currentRequest = new AbortController();
      request = currentRequest;
      try {
        const response = await send("/api/dashboard", {
          headers: getTimeZoneHeaders(),
          signal: currentRequest.signal,
        });
        if (!response.ok) throw new Error("Dashboard unavailable");
        const snapshot: DashboardSnapshot = await response.json();
        if (!currentRequest.signal.aborted) {
          setResult({ ownerId: boundOwner, snapshot, failed: false });
        }
      } catch {
        if (!currentRequest.signal.aborted) {
          setResult(previous => ({ ownerId: boundOwner, snapshot: previous?.ownerId === boundOwner ? previous.snapshot : null, failed: true }));
        }
      }
    };

    void load();
    window.addEventListener("dashboard:changed", load);
    const timer = window.setInterval(() => {
      const now = new Date().toDateString();
      if (day !== now) { day = now; void load(); }
    }, 60_000);
    return () => {
      request?.abort();
      window.removeEventListener("dashboard:changed", load);
      window.clearInterval(timer);
    };
  }, [ownerId]);

  return { snapshot: current?.snapshot ?? null, snapshotFailed: current?.failed ?? false, refreshSnapshot };
}

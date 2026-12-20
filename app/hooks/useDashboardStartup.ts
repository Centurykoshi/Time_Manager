"use client";

import { useCallback, useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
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
    const signedOut = () => {
      setSession(null);
      if (new URLSearchParams(window.location.search).get("mini") === "1") {
        window.location.replace("/login?redirect=%2F%3Fmini%3D1");
      }
    };

    void authClient.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error && error.status !== 401) {
        setFailed(true);
        return;
      }
      const user = data?.user;
      if (user?.id && !user.email?.includes("focus.local")) {
        setSession({ user: { ...user, image: user.image ?? undefined } });
      } else {
        signedOut();
      }
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt]);

  return { session, sessionFailed, retrySession };
}

export function useDashboardSnapshot() {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [snapshotFailed, setFailed] = useState(false);
  const refreshSnapshot = useCallback(() => {
    window.dispatchEvent(new Event("dashboard:changed"));
  }, []);

  useEffect(() => {
    let request: AbortController | undefined;
    let day = new Date().toDateString();
    const load = async () => {
      request?.abort();
      const current = new AbortController();
      request = current;
      try {
        const response = await fetch("/api/dashboard", {
          headers: getTimeZoneHeaders(),
          signal: current.signal,
        });
        if (!response.ok) throw new Error("Dashboard unavailable");
        const next: DashboardSnapshot = await response.json();
        if (!current.signal.aborted) {
          setSnapshot(next);
          setFailed(false);
        }
      } catch {
        if (!current.signal.aborted) setFailed(true);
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
  }, []);

  return { snapshot, snapshotFailed, refreshSnapshot };
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Trophy, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { XpTasksModal } from "./XpTasksModal";
import { XpAllTimeModal } from "./XpAllTimeModal";
import { useDashboardResources } from "./DashboardResources";
import type { XpResponse } from "@/lib/xp-cache";
import type { DashboardSnapshot } from "@/lib/dashboard-types";

import { getXpLevel, MAX_DAILY_XP, XP_PER_LEVEL, SESSION_MINUTES_PER_XP } from "@/lib/xp";
import { addXpDays, formatSignedXp, formatXpEventLabel, getRawXpDayTotal } from "@/lib/xp-report";

function formatDateLabel(value: string, full = false) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? dayFromKey(value) : new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return new Intl.DateTimeFormat(undefined, full
    ? { month: "short", day: "numeric", weekday: "short", year: "numeric" }
    : { month: "short", day: "numeric" }).format(date);
}

function formatFullDateWithDay(value: string | null | undefined) {
  return value ? formatDateLabel(value, true) : "Unknown date";
}

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dayFromKey(dayKey: string): Date {
  const [year, month, day] = dayKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function XpPage({ dashboardXp, onRefreshLevel }: {
  dashboardXp?: DashboardSnapshot["xpSummary"];
  onRefreshLevel: () => void;
}) {
  const { xp: resource } = useDashboardResources();
  const [data, setData] = useState<XpResponse | null>(resource.get);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(() => !resource.get());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showTasksModal, setShowTasksModal] = useState(false);
  const [showAllTimeModal, setShowAllTimeModal] = useState(false);
  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    onRefreshLevel();
    try {
      await resource.load(true);
    } catch (error) {
      setFailed(true);
      console.error("Failed to refresh XP data:", error);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    let active = true;
    const unsubscribe = resource.subscribe((nextData) => {
      if (!active || !nextData) return;
      setFailed(false);
      setData(nextData);
      setLoading(false);
    });

    const load = async (force = false) => {
      setLoading(!resource.get());
      try {
        const payload = await resource.load(force);
        if (active) {
          setData(payload);
        }
      } catch (error) {
        if (active) setFailed(true);
        console.error("Failed to load XP data:", error);
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    const onDashboardChanged = () => {
      void load(true);
    };
    const onWindowFocus = () => {
      void load(true);
    };
    const onVisibilityChange = () => {
      if (!document.hidden) {
        void load(true);
      }
    };

    // Keep XP in sync - refresh every 5 minutes if page is visible
    const refreshInterval = window.setInterval(() => {
      if (!document.hidden) {
        void load(true);
      }
    }, 5 * 60 * 1000);

    window.addEventListener("xp:invalidated", onDashboardChanged);
    window.addEventListener("focus", onWindowFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      active = false;
      unsubscribe();
      window.clearInterval(refreshInterval);
      window.removeEventListener("xp:invalidated", onDashboardChanged);
      window.removeEventListener("focus", onWindowFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [resource]);

  const levelProgress = dashboardXp ? getXpLevel(dashboardXp.totalXp) : null;
  const todayKey = toLocalDateKey(new Date());
  const sortedDailyXp = useMemo(() => [...(data?.dailyXp ?? [])].filter((entry) => entry.day <= todayKey).sort((a, b) => a.day.localeCompare(b.day)),
    [data?.dailyXp, todayKey]);
  const today = sortedDailyXp.find((day) => day.day === todayKey);
  const todayXp = today?.xp ?? 0;
  const sources = today?.taskXp !== undefined && today.focusXp !== undefined && today.goalXp !== undefined
    ? { taskXp: today.taskXp, focusXp: today.focusXp, goalXp: today.goalXp }
    : null;
  const raw = sources ? getRawXpDayTotal(sources) : null;
  const byDay = new Map(sortedDailyXp.map((entry) => [entry.day, entry]));
  const lastSeven = Array.from({ length: 7 }, (_, index) => {
    const day = addXpDays(todayKey, index - 6);
    return { day, label: byDay.get(day)?.label ?? new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(dayFromKey(day)), xp: byDay.get(day)?.xp ?? 0 };
  });
  const history = sortedDailyXp.filter((entry) => entry.xp !== 0 || entry.taskXp || entry.goalXp || entry.focusXp).reverse();
  const activity = data?.recentTasks ?? [];

  return (
    <motion.section initial={false} animate={{ opacity: 1 }} className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">Experience</h1>
          <p className="mt-2 text-sm text-muted-foreground">See your lifetime level and recent XP.</p>
        </div>
        <Button type="button" variant="outline" size="icon" aria-label="Refresh XP data" title="Refresh XP data" onClick={handleManualRefresh} disabled={isRefreshing || loading}>
          <RefreshCw className={cn("size-4", isRefreshing && "motion-safe:animate-spin")} aria-hidden="true" />
        </Button>
      </header>
      {failed && <p role="status" className="text-sm text-muted-foreground">{data ? "Showing your last loaded XP." : "Couldn’t load XP."} Use Refresh XP data to try again.</p>}
      {loading && !data && <p role="status" className="text-sm text-muted-foreground">Loading experience…</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-primary/25 bg-linear-to-br from-primary/10 to-card/80 p-4 sm:p-5" aria-label="Level progress">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-primary/12 p-2.5 text-primary"><Trophy className="size-5" aria-hidden="true" /></span>
            {dashboardXp && levelProgress ? (
              <div><h2 className="text-2xl font-semibold">Level {dashboardXp.level}</h2><p className="text-sm text-muted-foreground">{levelProgress.xpToNextLevel} XP to Level {dashboardXp.level + 1}</p></div>
            ) : (
              <div><h2 className="text-xl font-semibold">Lifetime level</h2><p className="text-sm text-muted-foreground">Lifetime XP isn’t loaded yet.</p></div>
            )}
          </div>
          {dashboardXp && levelProgress && (
            <>
              <XpBar value={levelProgress.xpIntoLevel} max={XP_PER_LEVEL} label="XP in current level" />
              <div className="flex flex-wrap justify-between gap-1 text-sm">
                <span>{levelProgress.xpIntoLevel} / {XP_PER_LEVEL} XP</span>
                <span className="text-muted-foreground">{dashboardXp.totalXp} lifetime XP</span>
              </div>
            </>
          )}
        </section>
        {data && (
          <section className="space-y-3 rounded-2xl border border-border/60 bg-card/85 p-4 sm:p-5" aria-label="Today's XP">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">Today</h2>
              <p className="text-xl font-semibold text-primary">{formatSignedXp(todayXp)}</p>
            </div>
            <XpBar value={todayXp} max={MAX_DAILY_XP} label="XP earned today" />
            {sources && (
              <dl className="grid grid-cols-3 gap-2 text-sm">
                {[
                  ["Tasks", sources.taskXp], ["Focus", sources.focusXp], ["Goals (net)", sources.goalXp],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="font-medium">{formatSignedXp(Number(value))}</dd></div>
                ))}
              </dl>
            )}
            <p className="text-xs text-muted-foreground">
              {raw !== null && raw > MAX_DAILY_XP ? `${raw} XP before the cap. ${MAX_DAILY_XP} counted.`
                : raw !== null && raw < 0 ? "Goal adjustments left today below zero. 0 XP counted."
                : todayXp === MAX_DAILY_XP ? `Daily cap reached (${MAX_DAILY_XP} XP).` : `${MAX_DAILY_XP} XP daily cap.`}
            </p>
          </section>
        )}
      </div>

      {data && (
        <>
          <details className="rounded-2xl border border-border/60 bg-muted/15 px-4 py-3 text-sm">
            <summary className="cursor-pointer font-medium">How do I earn XP?</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
              <li>Finish a task. Difficulty and repeated completions affect the award.</li>
              <li>Save a focus session. Every full {SESSION_MINUTES_PER_XP} minutes in a session earns 1 XP. A 25-minute session contributes 2 XP before the daily cap.</li>
              <li>Log goal progress. The award depends on the goal, and undoing progress subtracts its XP.</li>
              <li>Up to {MAX_DAILY_XP} XP counts per day. Every {XP_PER_LEVEL} lifetime XP earns a level.</li>
            </ul>
          </details>

          <div className="grid gap-4 xl:grid-cols-2">
            <section className="space-y-3 rounded-2xl border border-border/60 bg-card/85 p-4" aria-labelledby="xp-seven-days">
              <div><h2 id="xp-seven-days" className="text-lg font-semibold">Last 7 days</h2><p className="text-sm text-muted-foreground">Daily XP, including today.</p></div>
              <ul className="space-y-2">
                {lastSeven.map((entry) => (
                  <li key={entry.day} className={cn("grid grid-cols-[minmax(0,1fr)_minmax(3rem,1fr)_4rem] items-center gap-2 rounded-lg px-2 py-1.5 text-sm", entry.day === todayKey && "bg-primary/10")}>
                    <span>{entry.day === todayKey ? "Today" : entry.label} <span className="text-xs text-muted-foreground">{formatDateLabel(entry.day)}</span></span>
                    <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-secondary/75"><div className="h-full bg-primary" style={{ width: `${(entry.xp / MAX_DAILY_XP) * 100}%` }} /></div>
                    <span className="text-right tabular-nums">{entry.xp} XP</span>
                  </li>
                ))}
              </ul>
              {history.length > 0 && <Button variant="outline" size="sm" onClick={() => setShowAllTimeModal(true)}>See daily history</Button>}
            </section>
            <section className="min-w-0 space-y-3 rounded-2xl border border-border/60 bg-card/85 p-4" aria-labelledby="xp-activity">
              <div><h2 id="xp-activity" className="text-lg font-semibold">Recent XP activity</h2><p className="text-sm text-muted-foreground">Up to 90 days of recent records. Shows up to 1,000 task and goal entries and 1,000 focus sessions in the daily totals. Individual entries are shown before the cap.</p></div>
              {activity.length === 0 ? <p className="text-sm text-muted-foreground">No task or goal XP entries yet.</p> : (
                <ul className="space-y-2">
                  {activity.slice(0, 5).map((event) => (
                    <li key={event.id} className="flex items-start justify-between gap-2 rounded-lg border border-border/50 px-3 py-2 text-sm">
                      <div className="min-w-0">
                        <p className="break-words font-medium">{event.title}</p>
                        <p className="text-xs text-muted-foreground">{formatXpEventLabel(event)} · {formatFullDateWithDay(event.completedAt)}</p>
                      </div>
                      <span className={cn("shrink-0 tabular-nums", event.xpEarned < 0 ? "text-muted-foreground" : "text-primary")}>{formatSignedXp(event.xpEarned)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {activity.length > 5 && <Button variant="outline" size="sm" onClick={() => setShowTasksModal(true)}>See more activity</Button>}
            </section>
          </div>

          <XpTasksModal isOpen={showTasksModal} onClose={() => setShowTasksModal(false)} tasks={activity}
            formatFullDateWithDay={formatFullDateWithDay} />
          <XpAllTimeModal isOpen={showAllTimeModal} onClose={() => setShowAllTimeModal(false)} entries={history}
            formatFullDateWithDay={formatFullDateWithDay} />
        </>
      )}
    </motion.section>
  );
}

function XpBar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-secondary/75" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemax={max}>
      <div className="h-full rounded-full bg-primary motion-safe:transition-[width]" style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
    </div>
  );
}

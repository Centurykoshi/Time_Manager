"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, CircleDot, Clock, Flame } from "lucide-react";
import type { DashboardSnapshot } from "@/lib/dashboard-types";

function formatTimeUntilStreakBreak(reference: Date, snapshot: DashboardSnapshot | null) {
  if (!snapshot || snapshot.streakDays <= 0) return "0m";

  const hasTodayActivity =
    snapshot.todaySummary.studiedMinutes > 0 || snapshot.todaySummary.focusSessions > 0 || snapshot.todaySummary.todosCompleted > 0;

  const breakAt = new Date(reference);
  breakAt.setDate(breakAt.getDate() + (hasTodayActivity ? 1 : 0));
  breakAt.setHours(23, 59, 59, 999);

  const remainingMs = Math.max(0, breakAt.getTime() - reference.getTime());
  const totalMinutes = Math.ceil(remainingMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours <= 0) {
    return `${minutes}m`;
  }

  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

function formatStudyTime(minutes: number) {
  const safeMinutes = Math.max(0, Math.floor(minutes));
  const hours = Math.floor(safeMinutes / 60);
  const remainingMinutes = safeMinutes % 60;

  if (hours <= 0) {
    return `${safeMinutes} minute${safeMinutes === 1 ? "" : "s"}`;
  }

  if (remainingMinutes === 0) {
    return `${hours} hour${hours === 1 ? "" : "s"}`;
  }

  return `${hours} hour${hours === 1 ? "" : "s"} ${remainingMinutes} minute${remainingMinutes === 1 ? "" : "s"}`;
}

export function DashboardStats({ snapshot }: { snapshot: DashboardSnapshot | null }) {
  const todaysDoneCount = snapshot?.todaySummary.todosCompleted ?? 0;
  const todaysStudyMinutes = snapshot?.todaySummary.studiedMinutes ?? 0;
  const todaysFocusSessions = snapshot?.todaySummary.focusSessions ?? 0;
  return (
    <motion.footer
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.3, delay: 0.3 }}
      className="px-6 py-4 mt-auto bg-transparent"
    >
      <div className="mx-auto max-w-5xl">
        <div className="grid gap-3 md:grid-cols-4">
        {[
          { label: "Tasks done today", value: todaysDoneCount, sub: `of ${snapshot?.todaySummary.todosPlanned ?? 0}`, Icon: CheckCircle2 },
          { label: "Study time today", value: formatStudyTime(todaysStudyMinutes), sub: `${todaysFocusSessions} sessions`, Icon: Clock },
          {
            label: "Active goals",
            value: snapshot?.goalsSummary.total ?? 0,
            sub: "Across all cadences",
            Icon: CircleDot,
          },
          {
            label: "Streak",
            value: `${snapshot?.streakDays ?? 0}d`,
            sub: <StreakCountdown snapshot={snapshot} />,
            Icon: Flame,
            compact: true,
          },
        ].map((item) => {
          const Icon = item.Icon;
          return (
            <motion.div
              key={item.label}
              whileHover={{ scale: 1.02, y: -2 }}
                className={`rounded-2xl border border-border/30 bg-card/35 shadow-sm backdrop-blur-sm transition ${item.compact ? "p-3" : "p-4"}`}
            >
              <div className={`flex items-start gap-2 ${item.compact ? "gap-1.5" : "gap-2"}`}>
                <Icon className={`${item.compact ? "h-3.5 w-3.5" : "h-4 w-4"} mt-0.5 text-primary opacity-70`} />
                <div className="flex-1 min-w-0">
                  <div className={`${item.compact ? "text-[9px]" : "text-xs"} uppercase tracking-wider text-muted-foreground`}>{item.label}</div>
                  <div className={`${item.compact ? "mt-0.5 text-sm" : "mt-1 text-xl"} font-semibold`}>{item.value}</div>
                  <div className={`${item.compact ? "text-[8px]" : "text-xs"} text-muted-foreground`}>
                    {typeof item.sub === "string" ? item.sub : item.sub}
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
        </div>
      </div>
    </motion.footer>
  );
}

function StreakCountdown({ snapshot }: { snapshot: DashboardSnapshot | null }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  return <>{`[${formatTimeUntilStreakBreak(now, snapshot)} left until it breaks]`}</>;
}

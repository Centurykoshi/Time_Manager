"use client";

import { Activity, createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createTaskStore } from "@/lib/task-sync-store";
import { createTabResource } from "@/lib/tab-resource";
import { fetchGoals } from "@/lib/goal-cache";
import { fetchXp } from "@/lib/xp-cache";
import { createAccountFetch, recheckDashboardIdentity } from "@/lib/account-bound-fetch";

function makeResources(ownerId: string | null | undefined) {
  const request = createAccountFetch(ownerId, () => window.dispatchEvent(new Event(recheckDashboardIdentity)));
  return { ownerId, request, tasks: createTaskStore(ownerId), goals: createTabResource(() => fetchGoals(request)),
    xp: createTabResource(() => fetchXp(request), 5 * 60_000) };
}

const DashboardResources = createContext<ReturnType<typeof makeResources> | null>(null);
export function DashboardResourcesProvider({ ownerId, children }: { ownerId?: string | null; children: ReactNode }) {
  const resources = useMemo(() => makeResources(ownerId), [ownerId]);
  useEffect(() => resources.tasks.start(), [resources]);
  useEffect(() => {
    const invalidateXp = () => {
      resources.xp.invalidate();
      // Inactive XP screens do not listen; they revalidate on next activation.
      window.dispatchEvent(new Event("xp:invalidated"));
    };
    window.addEventListener("dashboard:changed", invalidateXp);
    return () => window.removeEventListener("dashboard:changed", invalidateXp);
  }, [resources]);
  return <DashboardResources.Provider value={resources}>{children}</DashboardResources.Provider>;
}

export function useDashboardResources() {
  const resources = useContext(DashboardResources);
  if (!resources) throw new Error("Dashboard resources provider is missing.");
  return resources;
}

// Do not even render the dynamic import before the first visit. Thereafter
// Activity retains form/filter state but removes hidden effects and tab stops.
export function RetainedTab({ active, children }: { active: boolean; children: ReactNode }) {
  const [visited, setVisited] = useState(active);
  if (active && !visited) setVisited(true);
  if (!visited && !active) return null;
  return <Activity mode={active ? "visible" : "hidden"}><div>{children}</div></Activity>;
}

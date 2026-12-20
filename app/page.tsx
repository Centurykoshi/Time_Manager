"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Bell } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { StartupArtCredit, StartupTimerFrame } from "./components/StartupTimerFrame";
import { TimerPanel } from "./components/TimerPanel";
import { DashboardResourcesProvider, RetainedTab } from "./components/DashboardResources";
import { TodoPanel } from "./components/TodoPanel";
import { Sidebar } from "./components/Sidebar";
import { DashboardStats } from "./components/DashboardStats";

import { CommandSearch } from "./components/CommandSearch";
import { SfxProvider, SfxToggleButton } from "./components/SfxProvider";
import { ThemeToggle } from "./components/ui/theme-toggle";
import { useTheme } from "./components/ThemeProvider";
import { Button } from "./components/ui/button";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "./components/ui/sidebar";

import { NotificationPermissionBanner } from "./components/NotificationPermissionBanner";
import { useDashboardIdentity, useDashboardSnapshot } from "./hooks/useDashboardStartup";

// Code and remote data for secondary screens are needed only when opened.
const TodosPage = dynamic(() => import("./components/TodosPage").then((m) => m.TodosPage), { loading: () => <PanelStatus label="Loading tasks…" /> });
const GoalsPage = dynamic(() => import("./components/GoalsPage").then((m) => m.GoalsPage), { loading: () => <PanelStatus label="Loading goals…" /> });
const XpPage = dynamic(() => import("./components/XpPage").then((m) => m.XpPage), { loading: () => <PanelStatus label="Loading experience…" /> });

type SidebarPage = "main" | "todos" | "goals" | "xp";

function PanelStatus({ label }: { label: string }) {
  return <p role="status" className="py-8 text-sm text-muted-foreground">{label}</p>;
}

export default function Home() {
  return (
    <SfxProvider>
      <DashboardContent />
    </SfxProvider>
  );
}

function DashboardContent() {
  const { colorTheme } = useTheme();
  const [currentPage, setCurrentPage] = useState<SidebarPage>("main");
  const { session, sessionFailed, retrySession } = useDashboardIdentity();
  // undefined means not yet verified. A failed lookup must never become a guest.
  const ownerId = session === null ? null : session?.user.id;
  const { snapshot, snapshotFailed, refreshSnapshot } = useDashboardSnapshot(ownerId);

  const todoCount = snapshot?.todosSummary.total;
  const goalCount = snapshot?.goalsSummary.total;
  const xpLevel = snapshot?.xpSummary.level ?? null;
  const showAtmosphere = colorTheme === "aurora" || colorTheme === "cosmic-tide";

  return (
    <DashboardResourcesProvider ownerId={ownerId}>
    <SidebarProvider defaultOpen>
      <Sidebar 
        activePage={currentPage} 
        onPageChange={setCurrentPage}
        todoCount={todoCount}
        goalCount={goalCount}
        xpCount={xpLevel ?? undefined}
        session={session ?? undefined}
        snapshot={snapshot}
      />
      <SidebarInset className={showAtmosphere ? "bg-transparent" : undefined}>
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4 }}
          className="min-h-screen flex flex-col bg-transparent text-foreground"
        >
        <header
          className={`sticky top-0 z-40 border-b border-b-transparent px-6 py-4 ${
            showAtmosphere ? "bg-transparent" : "bg-background/65 backdrop-blur-xl"
          }`}
        >
          <motion.div
            initial={{ y: -10 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.3 }}
            className="flex items-center justify-end gap-3"
          >
            <SidebarTrigger className="md:hidden" />
            <div className="flex items-center gap-3 opacity-80 transition-opacity hover:opacity-100">
            <SfxToggleButton />
            <CommandSearch key={ownerId ?? "signed-out"} onNavigate={setCurrentPage} />
            <Button variant="ghost" size="icon" aria-label="Open timer controls" title="Timer" onClick={() => {
              if (window.aurelionDesktop?.openAlarm) window.aurelionDesktop.openAlarm();
              else window.dispatchEvent(new Event("alarm:open-controls"));
            }}>
              <Bell className="h-4 w-4" />
            </Button>
            <ThemeToggle />
            {session === null && (
              <div className="flex gap-2">
                <Button variant="outline" asChild>
                  <Link href="/login">Sign In</Link>
                </Button>
                <Button variant="default" asChild>
                  <Link href="/signup">Sign Up</Link>
                </Button>
              </div>
            )}
          </div>
          </motion.div>
        </header>

        <main className="flex-1 overflow-auto px-6 py-8">
          <div className="mx-auto max-w-5xl">
            {sessionFailed && (
              <div role="status" className="mb-4 flex items-center gap-3 rounded-xl border p-3 text-sm">
                <span>Couldn’t check your sign-in. Your saved tasks haven’t been changed.</span>
                <Button size="sm" variant="outline" onClick={retrySession}>Try again</Button>
              </div>
            )}
            {currentPage === "main" && (
              <motion.div
                key="main"
                initial={false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="space-y-8"
              >
                <motion.div
                  initial={false}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.3, delay: 0.1 }}
                  className="mb-8 space-y-3"
                >
                  <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-primary/80"><span className="h-1.5 w-1.5 rounded-full bg-primary shadow-[0_0_12px_var(--primary)]" /> A softer way to focus</div>
                  <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Make room for one thing.</h1>
                  <p className="max-w-md text-sm leading-6 text-muted-foreground">A quiet place to work, reset, and make steady progress — at your own pace.</p>
                </motion.div>

                <motion.div
                  initial={false}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.3, delay: 0.15 }}
                >
                  <NotificationPermissionBanner />
                </motion.div>

                <motion.div
                  initial={false}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.3, delay: 0.2 }}
                  className="grid gap-5 lg:grid-cols-[1.15fr_1fr] lg:auto-rows-[34rem] lg:items-stretch"
                >
                  <StartupTimerFrame pending={ownerId === undefined && !sessionFailed} failed={ownerId === undefined && sessionFailed}>
                    {ownerId !== undefined && <TimerPanel key={ownerId ?? "guest"} userId={ownerId ?? undefined} />}
                  </StartupTimerFrame>
                  <TodoPanel />
                </motion.div>
              </motion.div>
            )}

            <div key={ownerId === undefined ? "pending" : ownerId === null ? "guest" : "user:" + ownerId}>
              <RetainedTab active={currentPage === "todos"}><TodosPage /></RetainedTab>
              <RetainedTab active={currentPage === "goals"}>{ownerId ? <GoalsPage /> : <PanelStatus label={ownerId === null ? "Sign in to view your goals." : "Checking sign-in…"} />}</RetainedTab>
              <RetainedTab active={currentPage === "xp"}>{ownerId ? <XpPage dashboardXp={snapshot?.xpSummary} onRefreshLevel={refreshSnapshot} /> : <PanelStatus label={ownerId === null ? "Sign in to view your experience." : "Checking sign-in…"} />}</RetainedTab>
            </div>
          </div>
        </main>

        {!snapshot && session !== null ? (
          <footer className="px-6 py-4" aria-live="polite">
            {snapshotFailed && session ? (
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                Couldn’t load your stats.
                <Button size="sm" variant="outline" onClick={refreshSnapshot}>Retry stats</Button>
              </div>
            ) : <span className="text-sm text-muted-foreground">{sessionFailed ? "Stats unavailable." : "Loading your stats…"}</span>}
          </footer>
        ) : <DashboardStats snapshot={snapshot} />}
        <div className="px-6 pb-3 empty:hidden"><StartupArtCredit /></div>
        </motion.div>
      </SidebarInset>
    </SidebarProvider>
    </DashboardResourcesProvider>
  );
}

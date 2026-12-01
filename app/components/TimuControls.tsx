"use client";

import { Bell, Minus, PanelsTopLeft, Pause, Play, RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import { motion } from "framer-motion";

declare global {
  interface Window {
    aurelionDesktop?: {
      openAlarm: () => void;
      openMain: () => void;
      compactAlarm: () => void;
      expandAlarm: () => void;
      minimizeAlarm: () => void;
      closeAlarm: () => void;
    };
  }
}

export type TimuStatus = "idle" | "running" | "paused" | "ended";
export type TimuWheelDirection = -1 | 1;

type TimuControlsProps = {
  remainingSec: number;
  status: TimuStatus;
  soundMuted: boolean;
  idleMessage?: string;
  onCompact?: () => void;
  onMinimize?: () => void;
  onClose?: () => void;
  onOpenMain?: () => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onWheelAdjust: (direction: TimuWheelDirection) => void;
  onSoundMutedChange: (muted: boolean) => void;
};

const formatTime = (seconds: number) =>
  `${String(Math.floor(Math.max(0, seconds) / 60)).padStart(2, "0")}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`;

export function TimuControls({
  remainingSec,
  status,
  soundMuted,
  idleMessage = "All the best, friend",
  onCompact,
  onMinimize,
  onClose,
  onOpenMain,
  onStart,
  onPause,
  onReset,
  onWheelAdjust,
  onSoundMutedChange,
}: TimuControlsProps) {
  const running = status === "running";
  const statusLabel = running ? "Running" : status === "paused" ? "Paused" : status === "ended" ? "Complete" : idleMessage;

  return (
    <section className="flex  min-h-[195px] w-full flex-col justify-between rounded-md border border-border/60 bg-card px-4 py-3 text-foreground shadow-2xl [app-region:drag]">
      <header className="flex items-center justify-between">
        <span className="text-[9px] font-medium uppercase tracking-[0.18em]">Timu</span>
        <div className="flex items-center gap-1 [app-region:no-drag]">
          <button onClick={onCompact} className="rounded p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-secondary-foreground" aria-label="Make Timu compact" title="Compact Timu">
            <Bell className={`h-3.5 w-3.5 ${running ? "timer-bell-glow" : ""}`} />
          </button>
          <button onClick={onMinimize} className="rounded p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-secondary-foreground" aria-label="Minimize Timu" title="Minimize Timu">
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button onClick={onClose} className="rounded p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-secondary-foreground" aria-label="Close Timu" title="Close Timu">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>
      <div
        className="py-3 text-center [app-region:no-drag]"
        title={status === "idle" ? "Scroll to adjust by one minute" : undefined}
        onWheel={(event) => {
          if (status !== "idle") return;
          event.preventDefault();
          if (event.deltaY !== 0) onWheelAdjust(event.deltaY > 0 ? -1 : 1);
        }}
      >
        <div className="font-mono text-[1.4rem] leading-none tracking-tight">{formatTime(remainingSec)}</div>
        <div className="mt-1 text-[9px] tracking-[0.08em] text-muted-foreground">{statusLabel}</div>
      </div>
      <footer className="flex items-center justify-center gap-1 [app-region:no-drag]">
        <button
          onClick={running ? onPause : onStart}
          className="flex h-7 items-center gap-1 rounded bg-primary px-2 text-[10px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          aria-label={running ? "Pause timer" : status === "paused" ? "Resume timer" : "Start timer"}
        >
          {running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          {running ? "Pause" : status === "paused" ? "Resume" : "Start"}
        </button>
        <button
          onClick={() => onSoundMutedChange(!soundMuted)}
          aria-label={soundMuted ? "Unmute timer sound" : "Mute timer sound"}
          aria-pressed={soundMuted}
          title={soundMuted ? "Unmute timer sound" : "Mute timer sound"}
          className="flex h-7 w-7 items-center justify-center rounded border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-secondary-foreground"
        >
          <motion.span
            key={soundMuted ? "muted" : "unmuted"}
            initial={{ scale: 0.7, rotate: -20, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ duration: 0.18 }}
          >
            {soundMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </motion.span>
        </button>
        <button onClick={onReset} className="flex h-7 w-7 items-center justify-center rounded border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-secondary-foreground" aria-label="Reset timer" title="Reset">
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <button onClick={onOpenMain} className="flex h-7 w-7 items-center justify-center rounded border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-secondary-foreground" aria-label="Open main app" title="Open main app">
          <PanelsTopLeft className="h-3.5 w-3.5" />
        </button>
      </footer>
    </section>
  );
}

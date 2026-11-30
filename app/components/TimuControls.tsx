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

type TimuControlsProps = {
  remainingSec: number;
  durationMin: number;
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
  onDurationChange: (minutes: number) => void;
  onSoundMutedChange: (muted: boolean) => void;
};

const formatTime = (seconds: number) =>
  `${String(Math.floor(Math.max(0, seconds) / 60)).padStart(2, "0")}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`;

export function TimuControls({
  remainingSec,
  durationMin,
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
  onDurationChange,
  onSoundMutedChange,
}: TimuControlsProps) {
  const running = status === "running";
  const statusLabel = running ? "Running" : status === "paused" ? "Paused" : status === "ended" ? "Complete" : idleMessage;
  const adjustDuration = (event: React.WheelEvent<HTMLElement>) => {
    if (status !== "idle" || event.deltaY === 0) return;
    event.preventDefault();
    const direction = event.deltaY > 0 ? -1 : 1;
    onDurationChange(Math.max(1, Math.min(180, durationMin + direction)));
  };

  return (
    <section onWheel={adjustDuration} title={status === "idle" ? "Scroll up to add a minute, down to remove a minute" : undefined} className="flex h-full min-h-[218px] w-full flex-col justify-between rounded-md border border-[#e6b84f]/10 bg-[#241c15] px-4 py-3 text-[#f7e9c8] shadow-2xl [app-region:drag]">
      <header className="flex items-center justify-between">
        <span className="text-[9px] font-medium uppercase tracking-[0.18em] text-[#e6b84f]">Timu</span>
        <div className="flex items-center gap-1 [app-region:no-drag]">
          <button onClick={onCompact} className="rounded p-1 text-[#bba982] hover:bg-white/10" aria-label="Make Timu compact" title="Compact Timu">
            <Bell className="h-3.5 w-3.5" />
          </button>
          <button onClick={onMinimize} className="rounded p-1 text-[#bba982] hover:bg-white/10" aria-label="Minimize Timu" title="Minimize Timu">
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button onClick={onClose} className="rounded p-1 text-[#bba982] hover:bg-red-400/20 hover:text-red-200" aria-label="Close Timu" title="Close Timu">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>
      <div className="py-3 text-center">
        <div className="font-mono text-[1.4rem] leading-none tracking-tight">{formatTime(remainingSec)}</div>
        <div className="mt-1 text-[9px] tracking-[0.08em] text-[#bba982]">{statusLabel}</div>
      </div>
      <footer className="flex items-center justify-center gap-1 [app-region:no-drag]">
        <button
          onClick={running ? onPause : onStart}
          className="flex h-7 items-center gap-1 rounded bg-[#e6b84f] px-2 text-[10px] font-medium text-[#241c15] transition-colors hover:bg-[#efc866]"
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
          className="flex h-7 w-7 items-center justify-center rounded border border-white/10 text-[#bba982] transition-colors hover:bg-white/10"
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
        <button onClick={onReset} className="flex h-7 w-7 items-center justify-center rounded border border-white/10 text-[#bba982] transition-colors hover:bg-white/10" aria-label="Reset timer" title="Reset">
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <button onClick={onOpenMain} className="flex h-7 w-7 items-center justify-center rounded border border-white/10 text-[#bba982] transition-colors hover:bg-white/10" aria-label="Open main app" title="Open main app">
          <PanelsTopLeft className="h-3.5 w-3.5" />
        </button>
      </footer>
    </section>
  );
}

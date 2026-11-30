"use client";

import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, Repeat2, Volume2, VolumeX, X, Minus } from "lucide-react";
import { motion } from "framer-motion";

declare global { interface Window { aurelionDesktop?: { close: () => void; minimize: () => void; setAlwaysOnTop: (value: boolean) => void; openAlarm: () => void; minimizeAlarm: () => void; closeAlarm: () => void; compactAlarm: () => void; expandAlarm: () => void; openMainForSignIn: () => void; openMain: () => void } } }

type TimerStatus = "idle" | "running" | "paused" | "ended";
type AlarmDockProps = {
  remainingSec: number;
  durationMin: number;
  status: TimerStatus;
  repeat: boolean;
  soundMuted: boolean;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onSetDuration: (minutes: number) => void;
  onRepeatChange: (repeat: boolean) => void;
  onSoundMutedChange: (muted: boolean) => void;
};

const formatTime = (seconds: number) => `${String(Math.floor(Math.max(0, seconds) / 60)).padStart(2, "0")}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`;

export function AlarmDock({ remainingSec, durationMin, status, repeat, soundMuted, onStart, onPause, onReset, onSetDuration, onRepeatChange, onSoundMutedChange }: AlarmDockProps) {
  const [open, setOpen] = useState(false);
  const desktop = typeof window !== "undefined" && Boolean(window.aurelionDesktop);
  const running = status === "running";

  useEffect(() => {
    const openControls = () => setOpen(true);
    window.addEventListener("alarm:open-controls", openControls);
    return () => window.removeEventListener("alarm:open-controls", openControls);
  }, []);

  return <>
    {open && <motion.aside drag dragMomentum={false} initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }} className="fixed bottom-5 right-5 z-[70] w-64 cursor-move rounded-2xl border border-primary/20 bg-card/95 p-3 shadow-2xl backdrop-blur-xl">
      <div className="mb-2 flex items-center justify-between"><span className="text-[10px] font-medium uppercase tracking-[0.18em] text-primary">Aurelion timer</span><div className="flex"><button className="rounded-md p-1 text-muted-foreground hover:bg-secondary/50" onClick={() => setOpen(false)} aria-label="Hide timer"><Minus className="h-3.5 w-3.5" /></button>{desktop && <button className="rounded-md p-1 text-muted-foreground hover:bg-secondary/50" onClick={() => window.aurelionDesktop?.close()} aria-label="Close timer window"><X className="h-3.5 w-3.5" /></button>}</div></div>
      <div className="py-2 text-center"><div className="font-mono text-4xl tracking-tight">{formatTime(remainingSec)}</div><div className="mt-1 text-[10px] text-muted-foreground">{running ? "Running" : status === "paused" ? "Paused" : status === "ended" ? "Complete" : "Ready"}</div></div>
      <div className="mb-3 flex gap-1.5">{[5, 15, 25].map((minutes) => <button key={minutes} onClick={() => onSetDuration(minutes)} className={`flex-1 rounded-lg border px-2 py-1 text-[11px] transition ${durationMin === minutes ? "border-primary bg-primary text-primary-foreground" : "border-border/50 text-muted-foreground hover:border-primary/50"}`}>{minutes}m</button>)}</div>
      <div className="grid grid-cols-4 gap-1.5">
        <button onClick={running ? onPause : onStart} className="flex items-center justify-center gap-1 rounded-lg bg-primary px-2 py-2 text-xs text-primary-foreground">{running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}{running ? "Pause" : "Start"}</button>
        <button onClick={() => onRepeatChange(!repeat)} aria-pressed={repeat} className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs ${repeat ? "border-primary bg-primary text-primary-foreground" : "border-border/50"}`}><Repeat2 className="h-3 w-3" />Repeat</button>
        <button onClick={() => onSoundMutedChange(!soundMuted)} aria-label={soundMuted ? "Unmute timer sound" : "Mute timer sound"} aria-pressed={soundMuted} title={soundMuted ? "Unmute timer sound" : "Mute timer sound"} className="flex items-center justify-center gap-1 rounded-lg border border-border/50 px-2 py-2 text-xs">
          <motion.span key={soundMuted ? "muted" : "unmuted"} initial={{ scale: 0.7, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ duration: 0.18 }}>
            {soundMuted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
          </motion.span>
          {soundMuted ? "Muted" : "Sound"}
        </button>
        <button onClick={onReset} className="flex items-center justify-center gap-1 rounded-lg border border-border/50 px-2 py-2 text-xs"><RotateCcw className="h-3 w-3" />Reset</button>
      </div>
    </motion.aside>}
  </>;
}

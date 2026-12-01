"use client";

import { useEffect, useState } from "react";
import { Bell, Volume2, VolumeX } from "lucide-react";
import { motion } from "framer-motion";
import { TimuControls, type TimuStatus, type TimuWheelDirection } from "./TimuControls";

type AlarmDockProps = {
  remainingSec: number;
  status: TimuStatus;
  soundMuted: boolean;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onWheelAdjust: (direction: TimuWheelDirection) => void;
  onSoundMutedChange: (muted: boolean) => void;
};

export function AlarmDock({ remainingSec, status, soundMuted, onStart, onPause, onReset, onWheelAdjust, onSoundMutedChange }: AlarmDockProps) {
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const openControls = () => {
      setCompact(false);
      setOpen(true);
    };
    window.addEventListener("alarm:open-controls", openControls);
    return () => window.removeEventListener("alarm:open-controls", openControls);
  }, []);

  const close = () => {
    setOpen(false);
    setCompact(false);
  };

  return <>
    {open && compact && (
      <motion.aside drag dragMomentum={false} initial={{ opacity: 0, scale: .9 }} animate={{ opacity: 1, scale: 1 }} className="fixed bottom-5 right-5 z-[70] flex h-[66px] w-[66px] cursor-move items-center justify-center rounded-full bg-background shadow-xl">
        <button onClick={() => setCompact(false)} className="flex h-12 w-12 items-center justify-center text-primary" aria-label="Open Timu">
          <Bell className={`h-8 w-8 ${status === "running" ? "timer-bell-glow" : ""}`} fill="currentColor" />
        </button>
        <button onClick={() => onSoundMutedChange(!soundMuted)} className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full border border-primary/30 bg-background text-primary" aria-label={soundMuted ? "Unmute timer sound" : "Mute timer sound"} title={soundMuted ? "Unmute timer sound" : "Mute timer sound"}>
          {soundMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        </button>
      </motion.aside>
    )}
    {open && !compact && (
      <motion.aside drag dragMomentum={false} initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }} className="fixed bottom-5 right-5 z-[70] w-80 cursor-move">
        <TimuControls
          remainingSec={remainingSec}
          status={status}
          soundMuted={soundMuted}
          onCompact={() => setCompact(true)}
          onMinimize={close}
          onClose={close}
          onOpenMain={close}
          onStart={onStart}
          onPause={onPause}
          onReset={onReset}
          onWheelAdjust={onWheelAdjust}
          onSoundMutedChange={onSoundMutedChange}
        />
      </motion.aside>
    )}
  </>;
}

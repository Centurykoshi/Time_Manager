"use client";

import { useEffect, useState } from "react";
import { Bell, Volume2, VolumeX } from "lucide-react";
import { motion } from "framer-motion";
import { TimuControls, type TimuStatus } from "./TimuControls";

type AlarmDockProps = {
  remainingSec: number;
  durationMin: number;
  status: TimuStatus;
  soundMuted: boolean;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onDurationChange: (minutes: number) => void;
  onSoundMutedChange: (muted: boolean) => void;
};

export function AlarmDock({ remainingSec, durationMin, status, soundMuted, onStart, onPause, onReset, onDurationChange, onSoundMutedChange }: AlarmDockProps) {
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
      <motion.aside drag dragMomentum={false} initial={{ opacity: 0, scale: .9 }} animate={{ opacity: 1, scale: 1 }} className="fixed bottom-5 right-5 z-[70] flex h-[66px] w-[66px] cursor-move items-center justify-center rounded-full bg-[#241c15] shadow-xl">
        <button onClick={() => setCompact(false)} className="flex h-12 w-12 items-center justify-center text-[#e6b84f]" aria-label="Open Timu">
          <Bell className="h-8 w-8" fill="currentColor" />
        </button>
        <button onClick={() => onSoundMutedChange(!soundMuted)} className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full border border-[#e6b84f]/30 bg-[#241c15] text-[#e6b84f]" aria-label={soundMuted ? "Unmute timer sound" : "Mute timer sound"} title={soundMuted ? "Unmute timer sound" : "Mute timer sound"}>
          {soundMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        </button>
      </motion.aside>
    )}
    {open && !compact && (
      <motion.aside drag dragMomentum={false} initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }} className="fixed bottom-5 right-5 z-[70] w-80 cursor-move">
        <TimuControls
          remainingSec={remainingSec}
          durationMin={durationMin}
          status={status}
          soundMuted={soundMuted}
          onCompact={() => setCompact(true)}
          onMinimize={close}
          onClose={close}
          onOpenMain={close}
          onStart={onStart}
          onPause={onPause}
          onReset={onReset}
          onDurationChange={onDurationChange}
          onSoundMutedChange={onSoundMutedChange}
        />
      </motion.aside>
    )}
  </>;
}

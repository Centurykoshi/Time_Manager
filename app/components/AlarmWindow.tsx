"use client";

import { useEffect, useState } from "react";
import { Bell, Volume2, VolumeX } from "lucide-react";
import { motion } from "framer-motion";
import { TimuControls, type TimuStatus } from "./TimuControls";

type TimerStatus = "IDLE" | "RUNNING" | "PAUSED";
type Settings = { timerDurationSec: number; timerRemainingSec: number; timerStatus: TimerStatus; timerEndsAt: string | null };
const initial: Settings = { timerDurationSec: 1500, timerRemainingSec: 1500, timerStatus: "IDLE", timerEndsAt: null };
const TIMER_SOUND_MUTED_KEY = "aurelion-timer-sound-muted";
const TIMER_AUDIO_CHANNEL = "aurelion-timer-audio";

export function AlarmWindow() {
  const [settings, setSettings] = useState(initial);
  const [soundMuted, setSoundMuted] = useState(false);
  const [now, setNow] = useState(0);
  const [compact, setCompact] = useState(false);

  const load = async () => {
    const response = await fetch("/api/timer-settings");
    if (response.ok) {
      setSettings((await response.json()) as Settings);
    }
  };
  const update = async (patch: Partial<Settings>) => {
    const response = await fetch("/api/timer-settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
    if (response.ok) {
      const next = (await response.json()) as Settings;
      setSettings(next);
      const channel = new BroadcastChannel("aurelion-timer");
      channel.postMessage(next);
      channel.close();
    }
  };

  useEffect(() => { const id = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(id); }, []);
  useEffect(() => {
    const stateUpdate = window.setTimeout(() => {
      setSoundMuted(window.localStorage.getItem(TIMER_SOUND_MUTED_KEY) === "true");
    }, 0);
    const channel = new BroadcastChannel(TIMER_AUDIO_CHANNEL);
    channel.onmessage = (event) => {
      if (typeof event.data?.muted !== "boolean") return;
      setSoundMuted(event.data.muted);
      window.localStorage.setItem(TIMER_SOUND_MUTED_KEY, String(event.data.muted));
    };
    return () => {
      window.clearTimeout(stateUpdate);
      channel.close();
    };
  }, []);
  useEffect(() => {
    const previousHtml = document.documentElement.style.background;
    const previousBody = document.body.style.background;
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";
    return () => {
      document.documentElement.style.background = previousHtml;
      document.body.style.background = previousBody;
    };
  }, []);
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 250); return () => window.clearInterval(id); }, []);

  // The dashboard broadcasts its current timer state into this window. Keep that
  // received state authoritative so a local click cannot permanently mask updates.
  const activeSettings = settings;
  const remaining = activeSettings.timerStatus === "RUNNING" && activeSettings.timerEndsAt ? Math.max(0, Math.ceil((new Date(activeSettings.timerEndsAt).getTime() - now) / 1000)) : activeSettings.timerRemainingSec;
  const status: TimuStatus = activeSettings.timerStatus === "RUNNING" ? "running" : activeSettings.timerStatus === "PAUSED" ? "paused" : "idle";
  useEffect(() => {
    if (remaining !== 0 || activeSettings.timerStatus !== "RUNNING") return;
    const next = { timerStatus: "IDLE" as const, timerRemainingSec: activeSettings.timerDurationSec, timerEndsAt: null };
    const id = window.setTimeout(() => void update(next), 0);
    return () => window.clearTimeout(id);
  }, [remaining, activeSettings.timerStatus, activeSettings.timerDurationSec]);

  useEffect(() => {
    const channel = new BroadcastChannel("aurelion-timer");
    channel.onmessage = (event) => setSettings(event.data as Settings);
    const refresh = () => { void load(); };
    window.addEventListener("focus", refresh);
    return () => { channel.close(); window.removeEventListener("focus", refresh); };
  }, []);

  const commitLocal = (next: Settings) => {
    setSettings(next);
    const channel = new BroadcastChannel("aurelion-timer");
    channel.postMessage(next);
    channel.close();
    void update(next);
  };
  const start = () => commitLocal({ ...activeSettings, timerStatus: "RUNNING", timerRemainingSec: remaining, timerEndsAt: new Date(Date.now() + remaining * 1000).toISOString() });
  const pause = () => commitLocal({ ...activeSettings, timerStatus: "PAUSED", timerRemainingSec: remaining, timerEndsAt: null });
  const reset = () => commitLocal({ ...activeSettings, timerStatus: "IDLE", timerRemainingSec: activeSettings.timerDurationSec, timerEndsAt: null });
  const toggleSound = () => {
    const muted = !soundMuted;
    setSoundMuted(muted);
    window.localStorage.setItem(TIMER_SOUND_MUTED_KEY, String(muted));
    const channel = new BroadcastChannel(TIMER_AUDIO_CHANNEL);
    channel.postMessage({ muted });
    channel.close();
  };
  const desktop = window.aurelionDesktop;

  if (compact) return (
    <main className="relative flex h-screen w-screen items-center justify-center bg-transparent [app-region:drag]">
      <button onClick={() => { setCompact(false); desktop?.expandAlarm(); }} className="flex h-[48px] w-[48px] cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[#e6b84f] [app-region:no-drag]" aria-label="Open Timu">
        <Bell className={`h-8 w-8 transition-[filter] duration-300 ${activeSettings.timerStatus === "RUNNING" ? "drop-shadow-[0_0_10px_rgba(230,184,79,1)]" : ""}`} fill="currentColor" />
      </button>
      <button onClick={toggleSound} className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full border border-[#e6b84f]/30 bg-[#241c15]/90 text-[#e6b84f] shadow-lg [app-region:no-drag]" aria-label={soundMuted ? "Unmute timer sound" : "Mute timer sound"} aria-pressed={soundMuted} title={soundMuted ? "Unmute timer sound" : "Mute timer sound"}>
        <motion.span key={soundMuted ? "muted" : "unmuted"} initial={{ scale: 0.7, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ duration: 0.18 }}>
          {soundMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        </motion.span>
      </button>
      <span aria-hidden="true" className="absolute bottom-1 left-1/2 h-1 w-6 -translate-x-1/2 rounded-full bg-[#e6b84f]/35 [app-region:drag]" />
    </main>
  );

  return (
    <main className="flex h-screen w-screen items-center justify-center [app-region:drag]">
      <TimuControls
        remainingSec={remaining}
        status={status}
        soundMuted={soundMuted}
        idleMessage="All the best, friend"
        onCompact={() => { setCompact(true); desktop?.compactAlarm(); }}
        onMinimize={() => desktop?.minimizeAlarm()}
        onClose={() => desktop?.closeAlarm()}
        onOpenMain={() => desktop?.openMain()}
        onStart={start}
        onPause={pause}
        onReset={reset}
        onSoundMutedChange={toggleSound}
      />
    </main>
  );
}

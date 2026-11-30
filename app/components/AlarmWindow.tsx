"use client";

import { useEffect, useState } from "react";
import { Bell, Minus, Pause, Play, Repeat2, RotateCcw, Volume2, VolumeX, X, PanelsTopLeft } from "lucide-react";
import { motion } from "framer-motion";

type TimerStatus = "IDLE" | "RUNNING" | "PAUSED";
type Settings = { timerDurationSec: number; timerRemainingSec: number; timerStatus: TimerStatus; timerEndsAt: string | null };
const initial: Settings = { timerDurationSec: 1500, timerRemainingSec: 1500, timerStatus: "IDLE", timerEndsAt: null };
const fruits = ["Mango", "Peach", "Berry", "Clementine", "Kiwi", "Papaya", "Plum", "Apricot", "Guava", "Cherry"];
const TIMER_SOUND_MUTED_KEY = "aurelion-timer-sound-muted";
const TIMER_AUDIO_CHANNEL = "aurelion-timer-audio";
const format = (seconds: number) => `${String(Math.floor(Math.max(0, seconds) / 60)).padStart(2, "0")}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`;

export function AlarmWindow() {
  const [settings, setSettings] = useState(initial);
  const [repeat, setRepeat] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);
  const [now, setNow] = useState(0);
  const [compact, setCompact] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [greetingName, setGreetingName] = useState("");
  const [darkTheme, setDarkTheme] = useState(true);

  const load = async () => {
    const response = await fetch("/api/timer-settings");
    if (response.status === 401) {
      setAuthRequired(true);
      return;
    }
    if (response.ok) {
      setAuthRequired(false);
      setSettings((await response.json()) as Settings);
    }
  };
  const update = async (patch: Partial<Settings>) => {
    const response = await fetch("/api/timer-settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
    if (response.status === 401) {
      setAuthRequired(true);
      return;
    }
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
    let active = true;
    const fallbackName = fruits[Math.floor(Math.random() * fruits.length)];
    const fallbackNameTimer = window.setTimeout(() => setGreetingName(fallbackName), 0);
    void fetch("/api/auth/get-session")
      .then((response) => response.ok ? response.json() : null)
      .then((session) => {
        if (!active) return;
        const user = session?.user ?? session?.data?.user;
        const name = typeof user?.name === "string" && user.name.trim()
          ? user.name.trim().split(/\s+/)[0]
          : typeof user?.email === "string" && user.email.includes("@")
            ? user.email.slice(0, user.email.indexOf("@"))
            : fallbackName;
        setGreetingName(name);
      })
      .catch(() => undefined);
    return () => {
      active = false;
      window.clearTimeout(fallbackNameTimer);
    };
  }, []);
  useEffect(() => {
    const updateTheme = () => setDarkTheme(document.documentElement.classList.contains("dark"));
    updateTheme();
    const observer = new MutationObserver(updateTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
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
  useEffect(() => {
    if (remaining !== 0 || activeSettings.timerStatus !== "RUNNING") return;
    const next = repeat ? { timerStatus: "RUNNING" as const, timerRemainingSec: activeSettings.timerDurationSec, timerEndsAt: new Date(Date.now() + activeSettings.timerDurationSec * 1000).toISOString() } : { timerStatus: "IDLE" as const, timerRemainingSec: activeSettings.timerDurationSec, timerEndsAt: null };
    const id = window.setTimeout(() => void update(next), 0);
    return () => window.clearTimeout(id);
  }, [remaining, activeSettings.timerStatus, activeSettings.timerDurationSec, repeat]);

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

  return <main className={`flex h-screen w-screen select-none flex-col justify-between rounded-md border p-3 [app-region:drag] ${darkTheme ? "border-[#e6b84f]/10 bg-[#241c15] text-[#f7e9c8]" : "border-amber-900/15 bg-[#fffaf0] text-stone-800"}`}>
    <header className="flex items-center justify-between"><span className={`text-[9px] font-medium uppercase tracking-[0.18em] ${darkTheme ? "text-[#e6b84f]" : "text-amber-700"}`}>Timu</span><div className="flex [app-region:no-drag]"><button onClick={() => { setCompact(true); desktop?.compactAlarm(); }} className={`rounded p-1 hover:bg-black/5 ${darkTheme ? "text-[#bba982] hover:bg-white/10" : "text-stone-500"}`} aria-label="Make Timu compact"><Bell className="h-3.5 w-3.5" /></button><button onClick={() => desktop?.minimizeAlarm()} className={`rounded p-1 hover:bg-black/5 ${darkTheme ? "text-[#bba982] hover:bg-white/10" : "text-stone-500"}`} aria-label="Minimize alarm"><Minus className="h-3.5 w-3.5" /></button><button onClick={() => desktop?.closeAlarm()} className={`rounded p-1 hover:bg-red-400/20 ${darkTheme ? "text-[#bba982] hover:text-red-200" : "text-stone-500 hover:text-red-700"}`} aria-label="Close alarm"><X className="h-3.5 w-3.5" /></button></div></header>
    <section className="text-center"><div className="font-mono text-[1.5rem] leading-none tracking-tight">{format(remaining)}</div><div className={`mt-1 text-[9px] tracking-[0.08em] ${darkTheme ? "text-[#bba982]" : "text-stone-500"}`}>{activeSettings.timerStatus === "RUNNING" ? "Running" : activeSettings.timerStatus === "PAUSED" ? "Paused" : `All the best, ${greetingName || "friend"}`}</div></section>
    <footer className="flex items-center justify-center gap-1 [app-region:no-drag]">
      <button onClick={activeSettings.timerStatus === "RUNNING" ? pause : start} className="flex items-center gap-1 rounded-md bg-[#e6b84f] px-2 py-1.5 text-[10px] font-medium text-[#241c15]">{activeSettings.timerStatus === "RUNNING" ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}{activeSettings.timerStatus === "RUNNING" ? "Pause" : activeSettings.timerStatus === "PAUSED" ? "Resume" : "Start"}</button>
      <button onClick={() => setRepeat((value) => !value)} className={`rounded-md border p-1.5 ${repeat ? "border-[#e6b84f] bg-[#e6b84f] text-[#241c15]" : "border-white/10 text-[#bba982] hover:bg-white/10"}`} aria-label={repeat ? "Disable repeat" : "Enable repeat"} aria-pressed={repeat} title={repeat ? "Repeat on" : "Repeat off"}><Repeat2 className="h-3 w-3" /></button>
      <button onClick={toggleSound} className="rounded-md border border-white/10 p-1.5 text-[#bba982] hover:bg-white/10" aria-label={soundMuted ? "Unmute timer sound" : "Mute timer sound"} aria-pressed={soundMuted} title={soundMuted ? "Unmute timer sound" : "Mute timer sound"}>
        <motion.span key={soundMuted ? "muted" : "unmuted"} initial={{ scale: 0.7, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ duration: 0.18 }}>
          {soundMuted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
        </motion.span>
      </button>
      <button onClick={reset} className="rounded-md border border-white/10 p-1.5 text-[#bba982] hover:bg-white/10" aria-label="Reset" title="Reset"><RotateCcw className="h-3 w-3" /></button>
      <button onClick={() => desktop?.openMain()} className="rounded-md border border-white/10 p-1.5 text-[#bba982] hover:bg-white/10" aria-label="Open main app" title="Open main app"><PanelsTopLeft className="h-3 w-3" /></button>
    </footer>
  </main>;
}

"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Play, Pause, RotateCcw, Heart, History, Volume2, VolumeX } from "lucide-react";
import { Button } from "./ui/button";
import { TimerCustomizer } from "./TimerCustomizer";
import { useSfx } from "./SfxProvider";
import { notifyTimerComplete } from "@/lib/notifications";
import { getBrowserTimeZone } from "@/lib/timezone";
import { makePendingSession } from "@/lib/timer-outbox";
import { useTimerOutbox } from "./useTimerOutbox";
import { AlarmDock } from "./AlarmDock";
import { FocusOrbit } from "./FocusOrbit";
import type { TimuWheelDirection } from "./TimuControls";

type TimerStatus = "idle" | "running" | "paused" | "ended";

type TimerSettingsResponse = {
  userId?: string;
  updatedAt?: string;
  animationIcon: string;
  soundType: string;
  soundUrl?: string;
  favoriteMinutes?: number;
  latestMinutes?: number;
  timerStatus?: TimerStatus | string;
  timerDurationSec?: number;
  timerRemainingSec?: number;
  timerEndsAt?: string | null;
};

const presets = [15, 20, 25, 45, 60];
const TIMER_SOUND_MUTED_KEY = "aurelion-timer-sound-muted";
const TIMER_AUDIO_CHANNEL = "aurelion-timer-audio";

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function fmt(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

function normalizeSoundUrl(url?: string | null) {
  const value = (url || "").trim();
  if (!value) return "/media/water.mp3";

  const lower = value.toLowerCase();
  if (lower.includes("night")) return "/media/night.mp3";
  if (lower.includes("rain")) return "/media/rain.mp3";
  if (lower.includes("water")) return "/media/water.mp3";

  return value.startsWith("/") ? value : `/${value}`;
}

export function TimerPanel({ userId }: { userId?: string }) {
  const outbox = useTimerOutbox(userId);
  const completionOriginRef = useRef<string | null>(null);
  const ownerRef = useRef(userId);
  ownerRef.current = userId;
  const runKeyRef = useRef<string | null>(null);

  function rememberRun(deadline: number) {
    if (!Number.isFinite(deadline)) return;
    runKeyRef.current = "end-" + deadline;
    const owner = ownerRef.current;
    if (owner) try { window.localStorage.setItem("focusflow:last-run:" + owner, runKeyRef.current); } catch { /* Browser storage may be disabled. */ }
  }

  function restorePausedRun(updatedAt?: string) {
    const owner = ownerRef.current;
    if (owner) try { runKeyRef.current = window.localStorage.getItem("focusflow:last-run:" + owner); } catch { /* Use the persisted settings timestamp as fallback. */ }
    // Older installations may not yet have a local run key.
    if (!runKeyRef.current && updatedAt) runKeyRef.current = "paused-" + new Date(updatedAt).getTime();
  }

  const { play } = useSfx();
  const [durationMin, setDurationMin] = useState<number>(25);
  const [remainingSec, setRemainingSec] = useState<number>(25 * 60);
  const [activeDurationSec, setActiveDurationSec] = useState<number>(25 * 60);
  const [status, setStatus] = useState<TimerStatus>("idle");
  const [isDragging, setIsDragging] = useState(false);
  const [animationIcon, setAnimationIcon] = useState("Zap");
  const [soundType, setSoundType] = useState("water");
  const [soundUrl, setSoundUrl] = useState("/media/water.mp3");
  const [soundMuted, setSoundMuted] = useState(false);
  const [favoriteMinutes, setFavoriteMinutes] = useState<number>(25);
  const [latestMinutes, setLatestMinutes] = useState<number>(25);
  const [animationParticles, setAnimationParticles] = useState<Array<{ id: number; x: number; y: number }>>([]);
  const [showFavoriteModal, setShowFavoriteModal] = useState(false);
  const [favoriteInputValue, setFavoriteInputValue] = useState<string>(String(favoriteMinutes));
  const particleCountRef = useRef(0);
  const timerEndAtRef = useRef<number | null>(null);
  const remainingSecRef = useRef(remainingSec);
  remainingSecRef.current = remainingSec;
  const wheelSaveTimeoutRef = useRef<number | null>(null);
  const wheelDurationMinRef = useRef<number | null>(null);

  const tickRef = useRef<number | null>(null);
  const savedRunRef = useRef(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragStartRef = useRef({ y: 0, time: 0 });
  const audioContextRef = useRef<AudioContext | null>(null);
  const timerAudioRef = useRef<HTMLAudioElement | null>(null);
  const shouldAudioPlayRef = useRef(false);
  const soundMutedRef = useRef(false);
  const timerStatusRef = useRef<TimerStatus>(status);
  const soundPreferenceHandlerRef = useRef<(muted: boolean) => void>(() => {});
  timerStatusRef.current = status;
  const lastAdjustmentSoundAtRef = useRef(0);

  const cancelWheelSave = () => {
    if (wheelSaveTimeoutRef.current !== null) {
      window.clearTimeout(wheelSaveTimeoutRef.current);
      wheelSaveTimeoutRef.current = null;
    }
    wheelDurationMinRef.current = null;
  };

  useEffect(() => () => {
    if (wheelSaveTimeoutRef.current !== null) window.clearTimeout(wheelSaveTimeoutRef.current);
  }, []);

  useEffect(() => {
    const storedMuted = window.localStorage.getItem(TIMER_SOUND_MUTED_KEY) === "true";
    soundMutedRef.current = storedMuted;
    const stateUpdate = window.setTimeout(() => setSoundMuted(storedMuted), 0);

    const channel = new BroadcastChannel(TIMER_AUDIO_CHANNEL);
    channel.onmessage = (event) => {
      const muted = event.data?.muted;
      if (typeof muted !== "boolean") return;
      soundPreferenceHandlerRef.current(muted);
    };

    return () => {
      window.clearTimeout(stateUpdate);
      channel.close();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const fetchSettings = async () => {
      try {
        const response = await fetch("/api/timer-settings");
        if (response.ok) {
          const data = (await response.json()) as TimerSettingsResponse;
          if (cancelled || (data.userId && data.userId !== ownerRef.current)) return;
          setAnimationIcon(data.animationIcon);
          setSoundType(data.soundType);
          if (data.soundUrl) setSoundUrl(normalizeSoundUrl(data.soundUrl));
          if (data.favoriteMinutes) {
            setFavoriteMinutes(data.favoriteMinutes);
            setFavoriteInputValue(String(data.favoriteMinutes));
          }
          if (data.latestMinutes) setLatestMinutes(data.latestMinutes);

          const storedDurationSec = clamp(Math.round(data.timerDurationSec ?? 25 * 60), 60, 60 * 180);
          const persistedStatus = data.timerStatus?.toUpperCase?.() ?? "IDLE";
          const storedRemainingSec = clamp(Math.round(data.timerRemainingSec ?? storedDurationSec), 0, storedDurationSec);
          const storedEndsAt = data.timerEndsAt ? new Date(data.timerEndsAt).getTime() : null;

          setDurationMin(Math.max(1, Math.round(storedDurationSec / 60)));
          setActiveDurationSec(storedDurationSec);

          if (persistedStatus === "RUNNING") {
            timerEndAtRef.current = storedEndsAt;
            if (storedEndsAt) rememberRun(storedEndsAt);
            const remainingFromWallClock = storedEndsAt ? Math.max(0, Math.ceil((storedEndsAt - Date.now()) / 1000)) : storedRemainingSec;
            if (remainingFromWallClock <= 0) {
              await completeTimer(false, storedDurationSec, 0, true);
            } else {
              timerEndAtRef.current = storedEndsAt ?? Date.now() + remainingFromWallClock * 1000;
              setRemainingSec(remainingFromWallClock);
              setStatus("running");
              startTicking(storedDurationSec);
            }
          } else if (persistedStatus === "PAUSED") {
            restorePausedRun(data.updatedAt);
            timerEndAtRef.current = null;
            setRemainingSec(storedRemainingSec);
            setStatus("paused");
          } else {
            timerEndAtRef.current = null;
            setRemainingSec(storedDurationSec);
            setStatus("idle");
          }
        }
      } catch (error) {
        console.error("Failed to fetch timer settings:", error);
      }
    };

    void fetchSettings();
    return () => { cancelled = true; };
  }, []);

  const applyExternalTimerState = (next: TimerSettingsResponse) => {
    cancelWheelSave();
    const previousStatus = status;
    const duration = clamp(Math.round(next.timerDurationSec ?? activeDurationSec), 60, 60 * 180);
    const nextStatus = (next.timerStatus?.toLowerCase() as TimerStatus) || "idle";

    if (nextStatus === "idle" && (previousStatus === "running" || previousStatus === "paused")) {
      const previousRemaining = previousStatus === "running" && timerEndAtRef.current
        ? Math.max(0, Math.ceil((timerEndAtRef.current - Date.now()) / 1000))
        : remainingSecRef.current;
      const finishedAt = timerEndAtRef.current && previousRemaining === 0 ? timerEndAtRef.current : Date.now();
      queueSession(activeDurationSec - previousRemaining, finishedAt);
    }

    setActiveDurationSec(duration);
    setDurationMin(Math.max(1, Math.round(duration / 60)));
    setRemainingSec(clamp(Math.round(next.timerRemainingSec ?? duration), 0, duration));
    setStatus(nextStatus);
    timerEndAtRef.current = nextStatus === "running" && next.timerEndsAt ? new Date(next.timerEndsAt).getTime() : null;

    if (nextStatus === "running") {
      if (timerEndAtRef.current) rememberRun(timerEndAtRef.current);
      savedRunRef.current = false;
      if (previousStatus === "paused") resumeAudio();
      else if (previousStatus !== "running") playTimerAnimation();
      startTicking(duration);
      return;
    }

    stopTick();
    if (nextStatus === "paused") pauseAudio();
    else stopAudio();
  };

  useEffect(() => {
    const onTimerChanged = (event: Event) => {
      const next = (event as CustomEvent<TimerSettingsResponse>).detail;
      if (next) applyExternalTimerState(next);
    };
    const channel = new BroadcastChannel("aurelion-timer");
    channel.onmessage = (event) => {
      const next = event.data as TimerSettingsResponse & { completionOrigin?: string };
      // Keep this panel's completed display when its own persisted idle
      // acknowledgement comes back. Other panels still receive and apply it.
      if (next.completionOrigin && next.completionOrigin === completionOriginRef.current) return;
      applyExternalTimerState(next);
    };
    window.addEventListener("timer:changed", onTimerChanged);
    return () => {
      window.removeEventListener("timer:changed", onTimerChanged);
      channel.close();
    };
  }, [activeDurationSec, status]);

  // Handle tab visibility: resume audio when returning to tab
  useEffect(() => {
    const handleVisibilityChange = () => {
        if (!document.hidden && shouldAudioPlayRef.current && !soundMutedRef.current) {
        const audio = timerAudioRef.current;
        if (audio) {
          try {
            void audio.play();
          } catch {
            // Silent fail
          }
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  const durationSec = clamp(Math.round(durationMin * 60), 60, 60 * 180);
  const progress = clamp(remainingSec / Math.max(activeDurationSec, 1), 0, 1);

  const broadcastTimerState = (next: {
    timerStatus: TimerStatus;
    timerDurationSec: number;
    timerRemainingSec: number;
    timerEndsAt: string | null;
  }) => {
    const channel = new BroadcastChannel("aurelion-timer");
    channel.postMessage(next);
    channel.close();
  };

  const persistTimerState = async (patch: {
    timerStatus?: TimerStatus;
    timerDurationSec?: number;
    timerRemainingSec?: number;
    timerEndsAt?: string | null;
  }, preserveLocalCompletion = false) => {
    const completionOrigin = preserveLocalCompletion
      ? completionOriginRef.current ?? (completionOriginRef.current = crypto.randomUUID())
      : null;
    try {
      const response = await fetch("/api/timer-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (response.ok) {
        const channel = new BroadcastChannel("aurelion-timer");
        const settings = await response.json();
        channel.postMessage(completionOrigin ? { ...settings, completionOrigin } : settings);
        channel.close();
      }
    } catch (error) {
      console.error("Failed to persist timer state:", error);
    }
  };

  const stopTick = () => {
    if (tickRef.current) {
      window.clearInterval(tickRef.current);
      tickRef.current = null;
    }
  };

  function startTicking(sessionDurationSec: number) {
    stopTick();
    tickRef.current = window.setInterval(() => {
      if (!timerEndAtRef.current) return;

      const nextRemaining = Math.max(0, Math.ceil((timerEndAtRef.current - Date.now()) / 1000));
      if (nextRemaining <= 0) {
        void completeTimer(true, sessionDurationSec, 0, true);
        return;
      }

      setRemainingSec(nextRemaining);
    }, 1000);
  }

  async function completeTimer(showEnded = true, overrideDurationSec?: number, overrideRemainingSec?: number, shouldPersist = true) {
    stopTick();
    stopAudio();

    const resolvedDuration = overrideDurationSec ?? activeDurationSec;
    const resolvedRemaining = overrideRemainingSec ?? remainingSec;
    const elapsedSeconds = Math.max(0, resolvedDuration - resolvedRemaining);

    if (elapsedSeconds > 0) {
      const finishedAt = resolvedRemaining === 0 && timerEndAtRef.current ? timerEndAtRef.current : Date.now();
      queueSession(elapsedSeconds, finishedAt);
      if (showEnded) notifyTimerComplete(Math.max(1, Math.round(elapsedSeconds / 60)));
    }

    timerEndAtRef.current = null;
    setActiveDurationSec(resolvedDuration);
    setDurationMin(Math.max(1, Math.round(resolvedDuration / 60)));

    if (showEnded) {
      setStatus("ended");
      setRemainingSec(0);
      play("sessionComplete");
    } else {
      setStatus("idle");
      setRemainingSec(resolvedDuration);
    }

    if (shouldPersist) {
      await persistTimerState({
        timerStatus: "idle",
        timerDurationSec: resolvedDuration,
        timerRemainingSec: resolvedDuration,
        timerEndsAt: null,
      }, showEnded);
    }
  }

  function queueSession(elapsedSeconds: number, finishedAt = Date.now()) {
    if (savedRunRef.current || elapsedSeconds <= 0) return;
    savedRunRef.current = true;
    const owner = ownerRef.current;
    if (!owner) return; // Guest timers run locally; do not credit a later account.
    const id = runKeyRef.current ?? crypto.randomUUID();
    runKeyRef.current = id;
    // Stash the exact payload before sending or clearing any visible timer state.
    // All retries use the same identifier, timezone, minutes and start/end timestamps.
    void outbox.submit(makePendingSession(owner, id, elapsedSeconds, finishedAt, getBrowserTimeZone()));
  }

  const applyDuration = (minutes: number) => {
    // Only apply duration changes when timer is idle
    if (status !== "idle") return;
    cancelWheelSave();

    const nextMinutes = clamp(minutes, 1, 180);
    const nextSeconds = clamp(Math.round(nextMinutes * 60), 60, 60 * 180);

    setDurationMin(nextMinutes);
    savedRunRef.current = false;
    setStatus("idle");
    setRemainingSec(nextSeconds);
    setActiveDurationSec(nextSeconds);
    timerEndAtRef.current = null;
    broadcastTimerState({ timerStatus: "idle", timerDurationSec: nextSeconds, timerRemainingSec: nextSeconds, timerEndsAt: null });
    void persistTimerState({
      timerStatus: "idle",
      timerDurationSec: nextSeconds,
      timerRemainingSec: nextSeconds,
      timerEndsAt: null,
    });
  };

  const updateLatestMinutes = async (minutes: number) => {
    setLatestMinutes(minutes);
    try {
      await fetch("/api/timer-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ latestMinutes: minutes }),
      });
    } catch (error) {
      console.error("Failed to save latest minutes:", error);
    }
  };

  const updateFavoriteMinutes = async (minutes: number) => {
    setFavoriteMinutes(minutes);
    try {
      await fetch("/api/timer-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ favoriteMinutes: minutes }),
      });
    } catch (error) {
      console.error("Failed to save favorite minutes:", error);
    }
  };

  const start = () => {
    if (status === "running") return;
    cancelWheelSave();

    if (status !== "paused") {
      // fresh start
      setActiveDurationSec(durationSec);
      setRemainingSec(durationSec);
      timerEndAtRef.current = Date.now() + durationSec * 1000;
      rememberRun(timerEndAtRef.current);
      savedRunRef.current = false;
      void updateLatestMinutes(durationMin);
      playTimerAnimation();
      broadcastTimerState({ timerStatus: "running", timerDurationSec: durationSec, timerRemainingSec: durationSec, timerEndsAt: new Date(timerEndAtRef.current).toISOString() });
      void persistTimerState({
        timerStatus: "running",
        timerDurationSec: durationSec,
        timerRemainingSec: durationSec,
        timerEndsAt: new Date(timerEndAtRef.current).toISOString(),
      });
    } else {
      // resuming from pause
      timerEndAtRef.current = Date.now() + remainingSec * 1000;
      rememberRun(timerEndAtRef.current);
      resumeAudio();
      broadcastTimerState({ timerStatus: "running", timerDurationSec: activeDurationSec, timerRemainingSec: remainingSec, timerEndsAt: new Date(timerEndAtRef.current).toISOString() });
      void persistTimerState({
        timerStatus: "running",
        timerDurationSec: activeDurationSec,
        timerRemainingSec: remainingSec,
        timerEndsAt: new Date(timerEndAtRef.current).toISOString(),
      });
    }

    setStatus("running");
    startTicking(status === "paused" ? activeDurationSec : durationSec);
  };

  const pause = () => {
    if (status !== "running") return;
    cancelWheelSave();
    const pausedRemaining = timerEndAtRef.current ? Math.max(0, Math.ceil((timerEndAtRef.current - Date.now()) / 1000)) : remainingSec;
    timerEndAtRef.current = null;
    setRemainingSec(pausedRemaining);
    setStatus("paused");
    pauseAudio();
    stopTick();
    broadcastTimerState({ timerStatus: "paused", timerDurationSec: activeDurationSec, timerRemainingSec: pausedRemaining, timerEndsAt: null });
    void persistTimerState({
      timerStatus: "paused",
      timerDurationSec: activeDurationSec,
      timerRemainingSec: pausedRemaining,
      timerEndsAt: null,
    });
  };

  const restart = async () => {
    cancelWheelSave();
    const resolvedRemaining = timerEndAtRef.current ? Math.max(0, Math.ceil((timerEndAtRef.current - Date.now()) / 1000)) : remainingSec;
    // Resetting an already completed timer must not create another session.
    if (status === "running" || status === "paused") {
      queueSession(activeDurationSec - resolvedRemaining, resolvedRemaining === 0 && timerEndAtRef.current ? timerEndAtRef.current : Date.now());
    }
    stopTick();
    stopAudio();
    timerEndAtRef.current = null;
    setActiveDurationSec(durationSec);
    setRemainingSec(durationSec);
    setStatus("idle");
    const idle = { timerStatus: "idle" as const, timerDurationSec: durationSec, timerRemainingSec: durationSec, timerEndsAt: null };
    broadcastTimerState(idle);
    void persistTimerState(idle);
  };

  useEffect(() => {
    return () => {
      stopTick();
      stopAudio();
    };
  }, []);

  useEffect(() => {
    if (status !== "running" || shouldAudioPlayRef.current) return;
    playTimerAnimation();
  }, [status, soundUrl]);

  const R = 85;
  const C = 2 * Math.PI * R;
  const dashOffset = C * (1 - progress);
  const statusLabel =
    status === "running"
      ? "In focus"
      : status === "paused"
        ? "Paused"
        : status === "ended"
          ? "Complete"
          : "Ready";

  const primaryButtonLabel = status === "paused" ? "Resume" : status === "running" ? "Pause" : "Start";
  const resetLabel = status === "ended" ? "Restart" : "Reset";

  const playAdjustmentSound = async (frequency: number = 800) => {
    const nowMs = Date.now();
    if (nowMs - lastAdjustmentSoundAtRef.current < 80) return;
    lastAdjustmentSoundAtRef.current = nowMs;

    try {
      const AudioContextCtor =
        window.AudioContext ||
        (window as Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextCtor) return;

      const ctx = audioContextRef.current || new AudioContextCtor();
      audioContextRef.current = ctx;
      
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(frequency, now);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.1);
    } catch {
      // Silent fail if audio context unavailable
    }
  };

  const playTimerAnimation = () => {
    // Create particle burst animation
    stopAudio();
    const particles = Array.from({ length: 8 }).map((_, i) => ({
      id: particleCountRef.current++,
      x: Math.cos((i / 8) * Math.PI * 2) * 100,
      y: Math.sin((i / 8) * Math.PI * 2) * 100,
    }));
    setAnimationParticles(particles);

    // Auto-remove particles after animation
    setTimeout(() => {
      setAnimationParticles([]);
    }, 800);

    const resolvedSoundUrl = normalizeSoundUrl(soundUrl);
    if (!resolvedSoundUrl || soundMutedRef.current) return;

    const existingAudio = timerAudioRef.current;
    if (existingAudio) {
      existingAudio.pause();
      existingAudio.currentTime = 0;
      existingAudio.src = resolvedSoundUrl;
    } else {
      timerAudioRef.current = new Audio(resolvedSoundUrl);
    }

    const audio = timerAudioRef.current;
    if (!audio) return;

    audio.loop = true;
    audio.onerror = () => {
      if (audio.src.includes("/media/water.mp3")) return;
      audio.src = "/media/water.mp3";
      if (shouldAudioPlayRef.current) {
        void audio.play().catch(() => {
          // Silent fail
        });
      }
    };
    audio.onended = () => {
      // Fallback loop for browsers/devices where loop can be inconsistent.
      if (!shouldAudioPlayRef.current) return;
      audio.currentTime = 0;
      void audio.play().catch(() => {
        // Silent fail
      });
    };
    audio.currentTime = 0;
    shouldAudioPlayRef.current = true;
    void audio.play().catch(() => {
      shouldAudioPlayRef.current = false;
    });
  };

  const pauseAudio = () => {
    shouldAudioPlayRef.current = false;
    const audio = timerAudioRef.current;
    if (audio) {
      try {
        audio.pause();
      } catch {
        // Silent fail
      }
    }
  };

  const resumeAudio = () => {
    if (soundMutedRef.current) {
      shouldAudioPlayRef.current = false;
      return;
    }
    shouldAudioPlayRef.current = true;
    const audio = timerAudioRef.current;
    if (audio) {
      try {
        void audio.play();
      } catch {
        // Silent fail
      }
    }
  };

  const stopAudio = () => {
    shouldAudioPlayRef.current = false;
    const audio = timerAudioRef.current;
    if (audio) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // Silent fail
      }
    }
  };

  const applySoundMuted = (muted: boolean) => {
    soundMutedRef.current = muted;
    setSoundMuted(muted);
    window.localStorage.setItem(TIMER_SOUND_MUTED_KEY, String(muted));
    if (muted) pauseAudio();
    else if (timerStatusRef.current === "running") {
      if (timerAudioRef.current) resumeAudio();
      else playTimerAnimation();
    }
  };
  soundPreferenceHandlerRef.current = applySoundMuted;

  const updateSoundMuted = (muted: boolean) => {
    applySoundMuted(muted);
    const channel = new BroadcastChannel(TIMER_AUDIO_CHANNEL);
    channel.postMessage({ muted });
    channel.close();
  };

  const handleContextMenu = (e: React.MouseEvent<SVGSVGElement>) => {
    e.preventDefault();
    if (status !== "idle") return;
    
    setIsDragging(true);
    dragStartRef.current = { y: e.clientY, time: remainingSec };
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  useEffect(() => {
    if (!isDragging) return;

    const handleWindowMove = (e: MouseEvent) => {
      if (!isDragging || status !== "idle") return;

      const deltaY = e.clientY - dragStartRef.current.y;
      // Every 30px = 1 minute adjustment (via right-click + mouse movement)
      const minuteAdjustment = Math.round((-deltaY / 30) * 1);
      
      if (minuteAdjustment !== 0) {
        const newMinutes = clamp(durationMin + minuteAdjustment, 1, 180);
        const newSeconds = newMinutes * 60;
        
        setDurationMin(newMinutes);
        setRemainingSec(newSeconds);
        setActiveDurationSec(newSeconds);
        
        // Play sound for adjustment (higher frequency for increase, lower for decrease)
        const freq = minuteAdjustment > 0 ? 880 : 700;
        void playAdjustmentSound(freq);
        
        dragStartRef.current = { y: e.clientY, time: newSeconds };
      }
    };

    const handleWindowUp = () => {
      setIsDragging(false);
    };

    window.addEventListener("mousemove", handleWindowMove);
    window.addEventListener("mouseup", handleWindowUp);

    return () => {
      window.removeEventListener("mousemove", handleWindowMove);
      window.removeEventListener("mouseup", handleWindowUp);
    };
  }, [isDragging, status, durationMin]);

  const adjustDurationByWheel = (direction: TimuWheelDirection) => {
    if (status !== "idle") return;
    const newMinutes = clamp((wheelDurationMinRef.current ?? durationMin) + direction, 1, 180);
    const newSeconds = newMinutes * 60;
    wheelDurationMinRef.current = newMinutes;
    setDurationMin(newMinutes);
    setRemainingSec(newSeconds);
    setActiveDurationSec(newSeconds);
    broadcastTimerState({ timerStatus: "idle", timerDurationSec: newSeconds, timerRemainingSec: newSeconds, timerEndsAt: null });

    if (wheelSaveTimeoutRef.current !== null) window.clearTimeout(wheelSaveTimeoutRef.current);
    wheelSaveTimeoutRef.current = window.setTimeout(() => {
      wheelSaveTimeoutRef.current = null;
      const durationSec = (wheelDurationMinRef.current ?? newMinutes) * 60;
      wheelDurationMinRef.current = null;
      void persistTimerState({
        timerStatus: "idle",
        timerDurationSec: durationSec,
        timerRemainingSec: durationSec,
        timerEndsAt: null,
      });
    }, 3000);

    void playAdjustmentSound(direction > 0 ? 880 : 700);
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    if (status !== "idle") return;
    e.preventDefault();
    if (e.deltaY !== 0) adjustDurationByWheel(e.deltaY > 0 ? -1 : 1);
  };

  const toggleTimer = () => {
    if (status === "running") {
      pause();
      return;
    }

    if (status === "paused") {
      start();
      return;
    }

    start();
  };

  const setFavoriteFromPrompt = async () => {
    if (status !== "idle") return;
    setFavoriteInputValue(String(favoriteMinutes));
    setShowFavoriteModal(true);
  };

  const handleFavoriteSave = async () => {
    const parsed = Number.parseInt(favoriteInputValue, 10);
    if (Number.isNaN(parsed)) return;

    const next = clamp(parsed, 1, 180);
    applyDuration(next);
    await updateFavoriteMinutes(next);
    setShowFavoriteModal(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="relative flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border/40 bg-card/50 p-6"
    >
      <div className="absolute right-5 top-5 z-10"><AlarmDock remainingSec={remainingSec} status={status} soundMuted={soundMuted} onStart={start} onPause={pause} onReset={restart} onWheelAdjust={adjustDurationByWheel} onSoundMutedChange={updateSoundMuted} /></div>
      <TimerCustomizer onSettingsChange={(newSettings) => {
        setAnimationIcon(newSettings.animationIcon);
        setSoundType(newSettings.soundType);
        if (newSettings.soundUrl) setSoundUrl(newSettings.soundUrl);
      }} />
      
      <div className=" space-y-2">
        <div className="text-xs uppercase tracking-wider text-muted-foreground">Pomodoro timer</div>
        <h3 className="text-lg font-semibold">Focus session</h3>
      </div>

      {outbox.items.length > 0 && (
        <div role="status" aria-live="polite" className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-sm">
          <span>{outbox.sending ? "Saving" : "Not synced:"} {outbox.items.reduce((sum, item) => sum + item.durationMinutes, 0)} focus min{outbox.sending ? "…" : ". Your session is kept for retry."}</span>
          {!outbox.sending && <Button variant="outline" size="sm" onClick={() => void outbox.retry()}>Retry save</Button>}
        </div>
      )}
      {!userId && <p className="mt-1 text-xs text-muted-foreground">Sign in to save completed sessions.</p>}

      <div className="flex flex-1 min-h-0 flex-col items-center justify-start gap-5 pt-8 text-center">
        <motion.div
          initial={{ scale: 0.95 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="flex flex-wrap items-center justify-center gap-3 mb-4"
        >
          {[
            { dur: latestMinutes, id: "latest", icon: History, title: `Latest ${latestMinutes}m` },
            { dur: 25, id: "focus", title: "25m Focus" },
            { dur: 5, id: "short", title: "5m Short" },
            { dur: 15, id: "long", title: "15m Long" },
            { dur: favoriteMinutes, id: "favorite", icon: Heart, title: `${favoriteMinutes}m Favorite` },
          ].map((item, i) => {
            const selected = durationMin === item.dur;
            const Icon = item.icon;
            const handleClick = async () => {
              if (item.id === "favorite") {
                await setFavoriteFromPrompt();
                return;
              }


              
              applyDuration(item.dur);
            };
            return (
              <motion.button
                key={item.id}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.15 + i * 0.05 }}
                onClick={handleClick}
                title={item.title}
                className={
                  (Icon
                    ? "inline-flex items-center justify-center h-8 w-8 rounded-full border transition "
                    : "inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition ") +
                  (selected ? "bg-primary text-primary-foreground border-primary" : "border-border/60 text-muted-foreground hover:border-primary/60")
                }
              >
                {Icon ? <Icon className="h-4 w-4" /> : item.title}
              </motion.button>
            );
          })}
        </motion.div>

        <motion.svg
          ref={svgRef}
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.2 }}
          width="160"
          height="160"
          viewBox="0 0 200 200"
          className={`mb-6 motion-reduce:!transform-none motion-reduce:!opacity-100 ${status === "idle" ? "cursor-grab active:cursor-grabbing" : ""}`}
          onContextMenu={handleContextMenu}
          onWheel={handleWheel}
          onMouseLeave={handleMouseUp}
          style={{ userSelect: "none" }}
        >
          <circle cx="100" cy="100" r="85" fill="none" stroke="currentColor" strokeWidth="10" className="stroke-secondary/40" />
          <circle
            cx="100"
            cy="100"
            r="85"
            fill="none"
            stroke="currentColor"
            strokeWidth="10"
            strokeDasharray={C}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            transform="rotate(-90 100 100)"
            className={`stroke-primary transition-all motion-reduce:!transition-none ${isDragging ? "stroke-primary/80" : ""}`}
            style={{ transition: isDragging ? "none" : "stroke-dashoffset 200ms linear" }}
          />
          <FocusOrbit status={status} remainingSec={remainingSec} durationSec={status === "idle" ? durationSec : activeDurationSec} />
          <text x="100" y="95" textAnchor="middle" dominantBaseline="middle" className="text-3xl font-semibold fill-foreground pointer-events-none">
            {fmt(remainingSec)}
          </text>
          <motion.text
            x="100"
            y="125"
            textAnchor="middle"
            dominantBaseline="middle"
            className="text-xs fill-muted-foreground pointer-events-none"
            initial={{ opacity: 1 }}
            animate={{ opacity: isDragging ? 0.5 : 1 }}
          >
            {status === "idle" ? (isDragging ? "Adjust time" : "Right-click drag / Scroll") : statusLabel}
          </motion.text>
        </motion.svg>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.3 }}
          className="flex items-center gap-3 justify-center"
        >
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Button onClick={toggleTimer} className="h-11 gap-2 px-6">
              {status === "running" ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {primaryButtonLabel}
            </Button>
          </motion.div>
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Button
              onClick={() => updateSoundMuted(!soundMuted)}
              variant="outline"
              size="icon"
              aria-label={soundMuted ? "Unmute timer sound" : "Mute timer sound"}
              aria-pressed={soundMuted}
              title={soundMuted ? "Unmute timer sound" : "Mute timer sound"}
            >
              <motion.span
                key={soundMuted ? "muted" : "unmuted"}
                initial={{ scale: 0.7, rotate: -20, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={{ duration: 0.18 }}
              >
                {soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </motion.span>
            </Button>
          </motion.div>
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Button onClick={restart} variant="outline" size="icon">
              <RotateCcw className="h-4 w-4" />
            </Button>
          </motion.div>
        </motion.div>
      </div>

      {/* Favorite Minutes Modal */}
      {showFavoriteModal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-background/70 flex items-center justify-center z-50"
          onClick={() => setShowFavoriteModal(false)}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-card/90 border border-border/40 rounded-lg p-6 w-96 shadow-lg backdrop-blur-md"
          >
            <h2 className="text-lg font-semibold mb-4">Set Favorite Duration</h2>
            <div className="space-y-4">
              <div>
                <label className="text-sm text-muted-foreground mb-2 block">Minutes (1-180)</label>
                <input
                  type="number"
                  min="1"
                  max="180"
                  value={favoriteInputValue}
                  onChange={(e) => setFavoriteInputValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      void handleFavoriteSave();
                    }
                  }}
                  autoFocus
                  className="w-full h-9 rounded-lg border border-border/40 bg-secondary/20 px-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
              </div>
              <div className="flex gap-3 justify-end">
                <Button
                  variant="outline"
                  onClick={() => setShowFavoriteModal(false)}
                  className="px-4"
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => void handleFavoriteSave()}
                  className="px-4"
                >
                  Save
                </Button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </motion.div>
  );
}

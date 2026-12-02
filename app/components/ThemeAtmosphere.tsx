"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { ColorThemeId } from "@/lib/color-themes";

interface ThemeAtmosphereProps {
  theme: ColorThemeId;
}

const particles = [
  { left: "7%", top: "21%", size: 3, delay: -1.2 },
  { left: "16%", top: "68%", size: 2, delay: -3.1 },
  { left: "24%", top: "37%", size: 4, delay: -2.4 },
  { left: "35%", top: "83%", size: 2, delay: -4.7 },
  { left: "46%", top: "15%", size: 3, delay: -0.8 },
  { left: "57%", top: "57%", size: 2, delay: -3.8 },
  { left: "66%", top: "29%", size: 4, delay: -2.1 },
  { left: "74%", top: "76%", size: 2, delay: -5.2 },
  { left: "83%", top: "43%", size: 3, delay: -1.7 },
  { left: "93%", top: "17%", size: 2, delay: -4.2 },
  { left: "89%", top: "84%", size: 3, delay: -2.9 },
  { left: "41%", top: "52%", size: 2, delay: -0.4 },
];

export function ThemeAtmosphere({ theme }: ThemeAtmosphereProps) {
  const reduceMotion = useReducedMotion();
  const isAurora = theme === "aurora";
  const isCosmic = theme === "cosmic-tide";
  const isAnimatedTheme = isAurora || isCosmic;

  return (
    <AnimatePresence initial={false}>
      {isAnimatedTheme && (
        <motion.div
          key={theme}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 1.1 }}
        >
          <motion.div
            className="absolute -left-[18%] -top-[28%] h-[72vh] w-[72vw] rounded-full blur-[100px]"
            style={{
              background: isAurora
                ? "radial-gradient(circle, rgba(52, 211, 183, 0.30), rgba(54, 160, 219, 0.14) 42%, transparent 72%)"
                : "radial-gradient(circle, rgba(160, 111, 255, 0.30), rgba(75, 120, 255, 0.14) 45%, transparent 72%)",
            }}
            animate={
              reduceMotion
                ? { opacity: 0.75 }
                : { x: ["-2%", "12%", "-2%"], y: ["0%", "8%", "0%"], scale: [0.94, 1.08, 0.94], opacity: [0.6, 1, 0.6] }
            }
            transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            className="absolute -bottom-[34%] -right-[14%] h-[78vh] w-[70vw] rounded-full blur-[110px]"
            style={{
              background: isAurora
                ? "radial-gradient(circle, rgba(45, 174, 193, 0.24), rgba(89, 113, 226, 0.14) 46%, transparent 72%)"
                : "radial-gradient(circle, rgba(82, 202, 231, 0.22), rgba(185, 87, 255, 0.17) 48%, transparent 74%)",
            }}
            animate={
              reduceMotion
                ? { opacity: 0.7 }
                : { x: ["3%", "-10%", "3%"], y: ["0%", "-8%", "0%"], scale: [1.04, 0.92, 1.04], opacity: [0.5, 0.95, 0.5] }
            }
            transition={{ duration: 26, repeat: Infinity, ease: "easeInOut", delay: -7 }}
          />

          <svg
            className="absolute inset-x-0 bottom-0 h-[48vh] w-full opacity-75 blur-[18px]"
            viewBox="0 0 1440 420"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id={`theme-wave-${theme}`} x1="0" x2="1" y1="0" y2="1">
                <stop offset="0%" stopColor={isAurora ? "#48dfc1" : "#b18cff"} stopOpacity="0.14" />
                <stop offset="52%" stopColor={isAurora ? "#479fff" : "#70cfff"} stopOpacity="0.28" />
                <stop offset="100%" stopColor={isAurora ? "#a5f3d7" : "#ee83ff"} stopOpacity="0.12" />
              </linearGradient>
            </defs>
            <motion.path
              d="M0 210 C190 118 360 295 600 204 C840 112 1065 286 1440 164 L1440 420 L0 420 Z"
              fill={`url(#theme-wave-${theme})`}
              animate={
                reduceMotion
                  ? { opacity: 0.8 }
                  : { x: ["-1.5%", "1.5%", "-1.5%"], y: [0, -13, 0], opacity: [0.65, 1, 0.65] }
              }
              transition={{ duration: 19, repeat: Infinity, ease: "easeInOut" }}
            />
            <motion.path
              d="M0 284 C260 170 410 362 700 260 C1010 154 1200 318 1440 224 L1440 420 L0 420 Z"
              fill={`url(#theme-wave-${theme})`}
              animate={
                reduceMotion
                  ? { opacity: 0.55 }
                  : { x: ["1.5%", "-1.5%", "1.5%"], y: [0, 10, 0], opacity: [0.45, 0.8, 0.45] }
              }
              transition={{ duration: 24, repeat: Infinity, ease: "easeInOut", delay: -5 }}
            />
          </svg>

          <div className="absolute inset-0">
            {particles.map((particle, index) => (
              <motion.span
                key={`${theme}-${index}`}
                className="absolute rounded-full"
                style={{
                  left: particle.left,
                  top: particle.top,
                  width: particle.size * 1.5,
                  height: particle.size * 1.5,
                  backgroundColor: isAurora ? "#b9ffe9" : "#e4d7ff",
                  boxShadow: isAurora
                    ? "0 0 18px 5px rgba(109, 255, 218, 0.48)"
                    : "0 0 19px 5px rgba(191, 147, 255, 0.52)",
                }}
                animate={
                  reduceMotion
                    ? { opacity: 0.5 }
                    : { y: [0, -16 - (index % 4) * 4, 0], x: [0, index % 2 ? 5 : -5, 0], opacity: [0.18, 0.85, 0.18], scale: [0.75, 1.2, 0.75] }
                }
                transition={{
                  duration: 4.5 + (index % 5) * 1.3,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: particle.delay,
                }}
              />
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

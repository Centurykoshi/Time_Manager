"use client";

import type { ReactNode } from "react";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "framer-motion";
import styles from "./startup-timer.module.css";

// This is the licensed, flattened display image, not a credential. Nothing is
// fetched from Storyset at runtime and no asset is distributed in source.
const cat = process.env.NEXT_PUBLIC_FOCUSFLOW_LOADING_CAT || "";
const illustration = "https://storyset.com/illustration/cat-astronaut/rafiki";

export function StartupArtCredit() {
  return cat ? <a className={styles.credit} href={illustration} target="_blank" rel="noopener noreferrer">
    Illustration by Storyset
  </a> : null;
}

function OpeningCard() {
  const present = useIsPresent();
  const reduce = useReducedMotion();
  return (
    <motion.section aria-label="Focus timer" aria-hidden={!present} data-workspace-opening=""
      className={styles.artCard} initial={false} animate={{ opacity: 1 }}
      exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.24, ease: "easeOut" }}
      style={{ pointerEvents: "none" }}>
      <div className={styles.scene}>
        {cat && <span className={styles.cat}>
          {/* This single local WebP is embedded at build time and requires no network request. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cat} width="176" height="155" alt="" />
        </span>}
        <h2 className={styles.title}>Focus timer</h2>
        <p role="status" className={styles.status}>Getting your workspace ready…</p>
        {cat && <a className={styles.credit} href={illustration} target="_blank" rel="noopener noreferrer"
          tabIndex={present ? 0 : -1} style={{pointerEvents: present ? "auto" : "none"}}>
          Illustration by Storyset
        </a>}
      </div>
    </motion.section>
  );
}

export function StartupTimerFrame({ pending, failed, children }:
  { pending: boolean; failed: boolean; children?: ReactNode }) {
  return (
    <div className={styles.frame}>
      {/* No animation gate around children: as soon as ownership is verified,
          timer controls mount and accept input while the old card fades out. */}
      {children}
      {failed && <section aria-label="Focus timer" className={styles.failed}>
        <h2 className={styles.title}>Focus timer</h2>
        <p className={styles.status}>Waiting for the sign-in check. Use “Try again” above.</p>
      </section>}
      <AnimatePresence initial={false}>{pending && <OpeningCard key="opening" />}</AnimatePresence>
    </div>
  );
}

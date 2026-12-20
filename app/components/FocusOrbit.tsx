import styles from "./focus-orbit.module.css";

type Props = {
  status: "idle" | "running" | "paused" | "ended";
  remainingSec: number;
  durationSec: number;
};

const milestones = [
  [58, 54], [76, 41], [100, 36], [124, 41], [142, 54],
] as const;

export function FocusOrbit({ status, remainingSec, durationSec }: Props) {
  const safeDuration = Math.max(1, durationSec);
  const elapsed = Math.max(0, Math.min(1, 1 - remainingSec / safeDuration));
  const progress = status === "ended" ? 1 : status === "idle" ? 0 : elapsed;
  const resolved = status === "ended";
  // The idle arrangement previews the selected length without implying elapsed time.
  const previewCount = durationSec < 600 ? 1 : durationSec < 1200 ? 3 : 5;

  return (
    <g aria-hidden="true" className={styles.orbit} data-focus-orbit={status}>
      <path d="M51 64 Q100 5 149 64" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" className={styles.guide} />
      <path d="M51 64 Q100 5 149 64" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - progress} fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" className={styles.trace} />
      {milestones.map(([x, y], i) => {
        const reached = progress >= (i + 1) / milestones.length;
        const preview = status === "idle" && Math.abs(i - 2) <= (previewCount - 1) / 2;
        return (
          <g key={x} transform={`translate(${x} ${y})`}>
            <path d="M0 -5 Q1.1 -1.1 5 0 Q1.1 1.1 0 5 Q-1.1 1.1 -5 0 Q-1.1 -1.1 0 -5Z" fill="currentColor" data-star={reached ? "lit" : preview ? "preview" : "dim"} className={styles.star} />
          </g>
        );
      })}
      <g transform="translate(100 152)">
        {resolved ? (
          <g className={styles.resolve}>
            <circle r="11" fill="none" stroke="currentColor" strokeWidth="1" opacity=".42" />
            <path d="m-4 0 2.7 2.7L4 -3" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.65" />
          </g>
        ) : (
          <path d="M-8 0H8" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity=".24" />
        )}
      </g>
    </g>
  );
}

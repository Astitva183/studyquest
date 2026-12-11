import { motion } from "motion/react";

/** Loading mark: a quill drawing a looping ink line. */
export function Quill({ label = "Loading", dark = false }: { label?: string; dark?: boolean }) {
  const ink = dark ? "var(--color-mint)" : "var(--color-ink)";
  return (
    <div className="flex flex-col items-center gap-3 py-10" role="status" aria-live="polite">
      <svg viewBox="0 0 160 60" className="w-40" aria-hidden>
        <motion.path d="M10 40 C 30 10, 50 10, 60 35 S 95 60, 105 30 S 140 10, 150 30" fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: [0, 1, 1], opacity: [1, 1, 0] }} transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }} />
      </svg>
      <p className={`font-serif italic ${dark ? "text-mint/80" : "text-ink-soft"}`}>{label}…</p>
    </div>
  );
}

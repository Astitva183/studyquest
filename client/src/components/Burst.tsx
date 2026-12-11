import { motion } from "motion/react";
import { useMemo } from "react";

/** One-shot particle burst. Re-key it to fire again. */
export function Burst({ color = "#E2B340", count = 18, spread = 140, className = "" }: { color?: string; count?: number; spread?: number; className?: string }) {
  const parts = useMemo(() => Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const d = spread * (0.45 + Math.random() * 0.55);
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, s: 4 + Math.random() * 6, r: Math.random() * 360, dur: 0.72 + Math.random() * 0.3 };
  }), [count, spread]);
  return (
    <div className={`pointer-events-none absolute left-1/2 top-1/2 ${className}`} aria-hidden>
      {parts.map((p, i) => (
        <motion.span key={i} className="absolute block rounded-[2px]"
          style={{ width: p.s, height: p.s, background: color, boxShadow: `0 0 10px ${color}` }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 1 }}
          animate={{ x: p.x, y: p.y + 30, opacity: 0, rotate: p.r, scale: 0.3 }}
          transition={{ duration: p.dur, ease: [0.15, 0.8, 0.3, 1] }} />
      ))}
    </div>
  );
}

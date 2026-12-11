import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useEffect } from "react";

/** Animated number that counts to its new value. */
export function CountUp({ value, className, duration = 0.8 }: { value: number; className?: string; duration?: number }) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => Math.round(v).toLocaleString());
  useEffect(() => {
    const c = animate(mv, value, { duration, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [value, mv, duration]);
  return <motion.span className={className}>{text}</motion.span>;
}

/** XP bar. "paper" sits on vellum (gilt ink); "neon" glows on the battle stage. */
export function XpBar({ into, needed, variant = "paper", className = "" }: { into: number; needed: number; variant?: "paper" | "neon"; className?: string }) {
  const p = Math.max(0, Math.min(1, into / needed));
  const neon = variant === "neon";
  return (
    <div
      className={`relative h-3 overflow-hidden rounded-full ${neon ? "bg-night-3 ring-1 ring-mint/25" : "bg-ink/15 ring-1 ring-ink/40"} ${className}`}
      role="progressbar" aria-valuemin={0} aria-valuemax={needed} aria-valuenow={into} aria-label="Experience toward next level"
    >
      <motion.div
        className={`absolute inset-y-0 left-0 rounded-full ${neon ? "bg-gradient-to-r from-mint/70 to-mint shadow-[0_0_14px_rgba(124,245,200,0.8)]" : "bg-gradient-to-r from-gilt-deep to-gilt"}`}
        initial={false} animate={{ width: `${p * 100}%` }} transition={{ type: "spring", stiffness: 90, damping: 18 }}
      />
      <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_18px,rgba(30,35,64,0.18)_18px_19px)]" />
    </div>
  );
}

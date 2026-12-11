import type { ReactNode } from "react";

/** Wax seal with a gilt dotted ring — the recurring "earned" mark. */
export function Seal({ size = 56, color = "var(--color-wax)", children, className = "" }: { size?: number; color?: string; children?: ReactNode; className?: string }) {
  return (
    <div className={`relative grid shrink-0 place-items-center ${className}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full drop-shadow-[0_3px_3px_rgba(60,20,10,0.35)]" aria-hidden>
        <path d="M32 3c5 0 6 3 10 4s7-1 10 3 1 7 3 10 5 5 5 10-3 6-4 10 1 7-3 10-7 1-10 3-5 5-11 5-6-3-10-4-7 1-10-3-1-7-3-10S3 37 3 32s3-6 4-10-1-7 3-10 7-1 10-3 7-6 12-6z" fill={color} />
        <circle cx="32" cy="32" r="21" fill="none" stroke="var(--color-gilt)" strokeWidth="1.8" strokeDasharray="2.5 3.5" opacity="0.9" />
        <circle cx="32" cy="32" r="24" fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth="1" />
      </svg>
      <div className="relative text-moon-light">{children}</div>
    </div>
  );
}

/** Level medallion: gilt coin with the level number in the pixel face. */
export function LevelMedallion({ level, size = 46 }: { level: number; size?: number }) {
  return (
    <div className="relative grid shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#f4d27a] to-gilt-deep ring-2 ring-ink shadow-[inset_0_2px_0_rgba(255,255,255,0.5),0_3px_0_#1e2340]"
      style={{ width: size, height: size }} aria-label={`Level ${level}`}>
      <div className="absolute inset-[4px] rounded-full ring-1 ring-night/40" />
      <span className="pixel text-night" style={{ fontSize: size * 0.38 }}>{level}</span>
    </div>
  );
}

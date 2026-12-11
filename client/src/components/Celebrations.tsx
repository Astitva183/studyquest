import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { GiTrophyCup } from "react-icons/gi";
import { TROPHY_ICONS } from "../lib/icons";
import { sfx } from "../lib/sfx";
import { useGame } from "../lib/store";
import { Burst } from "./Burst";
import { LevelMedallion } from "./Seal";

/** Full-screen level-up and trophy moments, shown one at a time from a queue. */
export function Celebrations() {
  const current = useGame((s) => s.celebrations[0]);
  const next = useGame((s) => s.nextCelebration);

  useEffect(() => {
    if (!current) return;
    if (current.kind === "level") sfx.levelUp(); else sfx.coin();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === "Escape" || e.key === " ") { e.preventDefault(); next(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, next]);

  return (
    <AnimatePresence>
      {current && (
        <motion.div key={current.id} className="fixed inset-0 z-[90] grid place-items-center bg-night/80 backdrop-blur-[2px]"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={next}
          role="dialog" aria-modal="true" aria-label={current.kind === "level" ? `Level ${current.level}` : `Trophy: ${current.trophy.name}`}>
          {/* rotating rays */}
          <motion.div className="absolute h-[140vmax] w-[140vmax] opacity-40"
            style={{ background: "repeating-conic-gradient(from 0deg, rgba(226,179,64,0.35) 0deg 6deg, transparent 6deg 18deg)", maskImage: "radial-gradient(circle, #000 0%, transparent 45%)" }}
            animate={{ rotate: 360 }} transition={{ duration: 40, repeat: Infinity, ease: "linear" }} />
          <div className="relative flex flex-col items-center text-center" onClick={(e) => e.stopPropagation()}>
            <Burst key={current.id} count={34} spread={260} color={current.kind === "level" ? "#E2B340" : "#7CF5C8"} />
            {current.kind === "level" ? (
              <>
                <motion.div initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 220, damping: 12 }}>
                  <LevelMedallion level={current.level} size={132} />
                </motion.div>
                <motion.h2 className="mt-6 font-display text-5xl font-black text-gilt glow-gilt sm:text-6xl"
                  initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.25 }}>
                  Level {current.level}
                </motion.h2>
                <motion.p className="mt-2 font-serif text-xl italic text-moon" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45 }}>
                  You are now {/^[aeiou]/i.test(current.rank) ? "an" : "a"} {current.rank}. A new region of the map may be open.
                </motion.p>
              </>
            ) : (
              <>
                <motion.div className="grid h-32 w-32 place-items-center rounded-full bg-gradient-to-b from-[#f4d27a] to-gilt-deep text-ink ring-4 ring-night text-night shadow-[0_0_60px_rgba(226,179,64,0.6)]"
                  initial={{ rotateY: 180, scale: 0.3 }} animate={{ rotateY: 0, scale: 1 }} transition={{ type: "spring", stiffness: 160, damping: 12 }}>
                  {(() => { const I = TROPHY_ICONS[current.trophy.key] ?? GiTrophyCup; return <I size={64} />; })()}
                </motion.div>
                <motion.p className="mt-6 font-serif text-lg italic text-mint glow-mint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>Trophy earned</motion.p>
                <motion.h2 className="mt-1 font-display text-4xl font-black text-moon-light sm:text-5xl" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }}>
                  {current.trophy.name}
                </motion.h2>
                <p className="mt-2 font-serif text-lg text-moon/85">{current.trophy.desc}</p>
              </>
            )}
            <motion.button className="btn-ink mt-8 bg-gilt! text-night!" onClick={next} autoFocus initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}>
              Continue
            </motion.button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

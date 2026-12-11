import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { GiMoon, GiSparkles, GiSun } from "react-icons/gi";
import { useTheme } from "../lib/theme";
import { Burst } from "./Burst";

/** Day/night switch: a sun or moon knob that springs across its track. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const theme = useTheme((s) => s.theme);
  const toggle = useTheme((s) => s.toggle);
  const dark = theme === "dark";
  return (
    <button
      type="button" role="switch" aria-checked={dark} aria-label="Dark theme"
      title={dark ? "Switch to the light theme" : "Switch to the dark theme"}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        toggle({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
      }}
      className={`relative flex h-8 w-[60px] shrink-0 items-center rounded-full p-[3px] ring-2 transition-[background-color,box-shadow] duration-300 ${dark
        ? "bg-night ring-arcane/70 shadow-[0_0_16px_-2px_rgba(139,108,255,0.85)]"
        : "bg-[#f6dd9c] ring-ink/70 shadow-[inset_0_2px_4px_rgba(60,35,10,0.28)]"} ${className}`}
    >
      <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
        {dark ? (
          <>
            <span className="absolute left-[9px] top-[8px] h-[3px] w-[3px] rounded-full bg-white/90 flicker" />
            <span className="absolute left-[19px] top-[17px] h-[2px] w-[2px] rounded-full bg-white/70" />
            <span className="absolute left-[27px] top-[7px] h-[2px] w-[2px] rounded-full bg-mint flicker" />
          </>
        ) : (
          <span className="absolute right-[7px] top-[10px] h-[9px] w-[18px] rounded-full bg-white/70 shadow-[6px_-3px_0_-1px_rgba(255,255,255,0.7)]" />
        )}
      </span>
      <motion.span initial={false} animate={{ x: dark ? 28 : 0 }} transition={{ type: "spring", stiffness: 650, damping: 26 }}
        className={`relative grid h-[26px] w-[26px] place-items-center rounded-full ${dark
          ? "bg-[#d9d2ff] text-[#2a1f7a] shadow-[0_0_12px_rgba(164,141,255,0.95)]"
          : "bg-gilt text-[#7a4b0c] shadow-[0_2px_0_#9b6a1c]"}`}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={theme} className="grid place-items-center"
            initial={{ rotate: -140, scale: 0 }} animate={{ rotate: 0, scale: 1 }} exit={{ rotate: 140, scale: 0 }}
            transition={{ type: "spring", stiffness: 520, damping: 18 }}>
            {dark ? <GiMoon size={16} /> : <GiSun size={18} />}
          </motion.span>
        </AnimatePresence>
      </motion.span>
    </button>
  );
}

const POP = {
  dark: { rings: ["#2EF2A0", "#8B6CFF", "#FF4F79"], bursts: ["#2EF2A0", "#A48DFF"], icon: GiMoon, iconColor: "#E4DEFF", glow: "rgba(139,108,255,0.95)", flash: "rgba(124,77,255,0.45)", label: "Night mode", labelColor: "text-mint glow-mint" },
  light: { rings: ["#E2B340", "#C8463B", "#1E2340"], bursts: ["#E2B340", "#C8463B"], icon: GiSun, iconColor: "#F2B632", glow: "rgba(226,179,64,0.95)", flash: "rgba(255,226,150,0.6)", label: "Day mode", labelColor: "text-[#7a4b0c] [text-shadow:0_0_10px_#fff8e6,0_0_2px_#fff8e6]" },
} as const;

/** The pop that marks a theme change: shockwave rings, a spinning sun or moon, sparks and a pixel label. */
export function ThemePop() {
  const pop = useTheme((s) => s.pop);
  const clear = useTheme((s) => s.clearPop);
  useEffect(() => {
    if (!pop) return;
    const t = setTimeout(() => clear(pop.id), 1500);
    return () => clearTimeout(t);
  }, [pop, clear]);
  if (!pop) return null;
  const p = POP[pop.to];
  const Icon = p.icon;
  const below = pop.y < window.innerHeight / 2;
  // Keep the label on screen when the toggle sits in a corner.
  const labelShift = Math.min(Math.max(pop.x, 90), window.innerWidth - 90) - pop.x;
  return (
    <div key={pop.id} className="pointer-events-none fixed inset-0 z-[120] overflow-hidden" aria-hidden>
      {/* a quick wash of light (or night) across the screen */}
      <motion.div className="absolute inset-0"
        style={{ background: `radial-gradient(circle at ${pop.x}px ${pop.y}px, ${p.flash}, transparent 55%)` }}
        initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0] }} transition={{ duration: 0.9, times: [0, 0.2, 1] }} />
      <div className="absolute" style={{ left: pop.x, top: pop.y }}>
        {p.rings.map((c, i) => (
          <motion.span key={i} className="absolute left-0 top-0 rounded-full"
            style={{ x: "-50%", y: "-50%", border: `${4 - i}px solid ${c}`, boxShadow: pop.to === "dark" ? `0 0 18px ${c}, inset 0 0 12px ${c}` : "none" }}
            initial={{ width: 0, height: 0, opacity: 1 }} animate={{ width: 200 + i * 150, height: 200 + i * 150, opacity: 0 }}
            transition={{ duration: 0.85, delay: 0.05 + i * 0.09, ease: [0.15, 0.85, 0.3, 1] }} />
        ))}
        <Burst color={p.bursts[0]} count={22} spread={170} />
        <Burst color={p.bursts[1]} count={14} spread={120} />
        {pop.to === "dark" && [0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2 + 0.4;
          return (
            <motion.span key={i} className="absolute left-0 top-0 text-gilt"
              style={{ x: "-50%", y: "-50%" }}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: [0, 1.3, 0], opacity: [0, 1, 0], left: Math.cos(a) * 95, top: Math.sin(a) * 95 }}
              transition={{ duration: 0.9, delay: 0.15 + i * 0.06 }}>
              <GiSparkles size={22} />
            </motion.span>
          );
        })}
        <motion.div className="absolute left-0 top-0" style={{ x: "-50%", y: "-50%" }}
          initial={{ scale: 0, rotate: -80, opacity: 1 }}
          animate={{ scale: [0, 1.7, 1.25, 1.25, 0], rotate: [-80, 18, 0, 0, 60], opacity: [1, 1, 1, 1, 0] }}
          transition={{ duration: 1.2, times: [0, 0.28, 0.42, 0.78, 1], ease: "easeOut" }}>
          <Icon size={74} style={{ color: p.iconColor, filter: `drop-shadow(0 0 16px ${p.glow})` }} />
        </motion.div>
        <motion.p className={`pixel absolute left-0 top-0 whitespace-nowrap text-xl ${p.labelColor}`}
          style={{ x: "-50%", marginLeft: labelShift }}
          initial={{ y: below ? 40 : -60, scale: 0.4, opacity: 0 }}
          animate={{ y: below ? 72 : -96, scale: [0.4, 1.25, 1, 1], opacity: [0, 1, 1, 0] }}
          transition={{ duration: 1.3, times: [0, 0.3, 0.75, 1], ease: "easeOut" }}>
          {p.label}
        </motion.p>
      </div>
    </div>
  );
}

import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { GiBrokenHeart, GiCrystalBall, GiHearts, GiLightningFrequency, GiMagicShield, GiSwordsPower, GiVanillaFlower } from "react-icons/gi";
import type { Battle, Card, SpellKey } from "../api/types";
import { CardPicture } from "./CardPicture";

/** Full-screen layers render into <body>: inside the shaking battle stage, "fixed" would be clipped to it. */
export function Overlay({ children }: { children: React.ReactNode }) {
  return createPortal(children, document.body);
}

// ---------- Spells ----------

export const SPELL_LIST: { key: SpellKey; name: string; cost: number; desc: string; hotkey: string; Icon: typeof GiCrystalBall; color: string }[] = [
  { key: "scry", name: "Scry", cost: 1, desc: "See the flashcard this question is about", hotkey: "Q", Icon: GiCrystalBall, color: "#a48dff" },
  { key: "banish", name: "Banish", cost: 2, desc: "Remove two wrong answers", hotkey: "W", Icon: GiVanillaFlower, color: "#ff7a9a" },
  { key: "shield", name: "Shield", cost: 2, desc: "Block the boss's next strike", hotkey: "E", Icon: GiMagicShield, color: "#3cc8ff" },
  { key: "double", name: "Double strike", cost: 3, desc: "Your next hit deals double damage", hotkey: "R", Icon: GiSwordsPower, color: "#ffc93c" },
];

/** Whether a spell is already in effect (so casting it again makes no sense). */
export function spellActive(b: Battle, key: SpellKey) {
  if (key === "shield") return b.shield;
  if (key === "double") return b.double;
  if (key === "banish") return (b.current?.banished.length ?? 0) > 0;
  return false;
}

export function SpellBook({ battle, disabled, onCast }: { battle: Battle; disabled: boolean; onCast: (k: SpellKey) => void }) {
  return (
    <div className="rounded-lg border border-white/10 bg-night-2/70 p-3">
      <p className="px-1 pb-2 font-serif text-sm italic text-moon/70">Spells cost mana. Land hits to charge up.</p>
      <div className="grid gap-2">
        {SPELL_LIST.map((s) => {
          const active = spellActive(battle, s.key);
          const affordable = battle.mana >= s.cost;
          const off = disabled || active || !affordable;
          return (
            <motion.button key={s.key} onClick={() => onCast(s.key)} disabled={off} whileTap={off ? undefined : { scale: 0.95 }}
              aria-keyshortcuts={s.hotkey} aria-label={`${s.name}, ${s.cost} mana: ${s.desc}${active ? " (active)" : ""}`}
              className={`group flex w-full min-w-0 items-center gap-3 rounded-md border px-3 py-2 text-left transition ${active ? "border-current bg-white/10" : "border-white/10 bg-night/60"} ${off && !active ? "opacity-45" : "hover:-translate-y-0.5 hover:border-current hover:bg-white/5"}`}
              style={{ color: s.color }}>
              <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full ring-1 ring-current" style={{ boxShadow: affordable && !disabled ? `0 0 14px -2px ${s.color}` : undefined }}>
                <s.Icon size={20} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-serif font-semibold leading-tight text-moon-light">{s.name}{active && <span className="pixel ml-2 text-[10px]" style={{ color: s.color }}>Active</span>}</span>
                <span className="block font-serif text-[13px] leading-snug text-moon/70">{s.desc}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span className="flex gap-0.5" aria-hidden>{Array.from({ length: s.cost }, (_, i) => <span key={i} className="h-2 w-2 rotate-45 bg-[#7ad7ff]" />)}</span>
                <kbd className="pixel hidden rounded bg-white/10 px-1 text-[10px] text-moon/70 lg:inline">{s.hotkey}</kbd>
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

// ---------- Hearts & mana ----------

export function Hearts({ hearts, max, shield }: { hearts: number; max: number; shield: boolean }) {
  return (
    <div className={`relative flex items-center gap-1 rounded-full px-2.5 py-1 transition ${shield ? "bg-[#3cc8ff]/15 ring-2 ring-[#3cc8ff] shadow-[0_0_18px_-2px_#3cc8ff]" : ""}`}
      role="img" aria-label={`${hearts} of ${max} hearts${shield ? ", shield up" : ""}`}>
      {Array.from({ length: max }, (_, i) => {
        const full = i < hearts;
        return (
          <motion.span key={i} className="relative" initial={false}
            animate={full ? { scale: 1, rotate: 0, opacity: 1 } : { scale: [1.7, 0.8, 1], rotate: [0, -25, 0], opacity: 0.4 }}
            transition={{ duration: 0.5 }}>
            {full
              ? <GiHearts size={24} className="text-wax-bright drop-shadow-[0_0_8px_rgba(255,79,121,0.8)]" aria-hidden />
              : <GiBrokenHeart size={24} className="text-moon/50" aria-hidden />}
          </motion.span>
        );
      })}
      <AnimatePresence>
        {shield && (
          <motion.span className="ml-1 text-[#3cc8ff]" initial={{ scale: 0, rotate: -40 }} animate={{ scale: [0, 1.4, 1], rotate: 0 }} exit={{ scale: 2, opacity: 0 }}>
            <GiMagicShield size={22} aria-hidden />
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ManaOrbs({ mana, max, double }: { mana: number; max: number; double: boolean }) {
  return (
    <div className="flex items-center gap-2" role="img" aria-label={`${mana} of ${max} mana${double ? ", double strike charged" : ""}`}>
      <AnimatePresence>
        {double && (
          <motion.span className="pixel flex items-center gap-1 rounded-full bg-gilt/15 px-2 py-0.5 text-[11px] text-gilt ring-1 ring-gilt glow-gilt"
            initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
            <GiSwordsPower aria-hidden /> ×2 ready
          </motion.span>
        )}
      </AnimatePresence>
      <span className="flex gap-1.5">
        {Array.from({ length: max }, (_, i) => (
          <motion.span key={i} className="h-3.5 w-3.5 rotate-45 rounded-[3px] ring-1 ring-[#7ad7ff]/60" initial={false}
            animate={i < mana
              ? { backgroundColor: "#7ad7ff", boxShadow: "0 0 12px #7ad7ff", scale: [1.6, 1] }
              : { backgroundColor: "rgba(122,215,255,0.06)", boxShadow: "0 0 0px #7ad7ff", scale: 1 }}
            transition={{ duration: 0.35 }} />
        ))}
      </span>
      <span className="pixel text-xs text-[#7ad7ff]">{mana}</span>
    </div>
  );
}

// ---------- Quick-answer (crit) bar ----------

export function CritBar({ questionId, crit, hidden }: { questionId: number; crit: { windowMs: number; msLeft: number | null }; hidden: boolean }) {
  const live = !hidden && crit.msLeft !== null && crit.msLeft > 0;
  return (
    <div className="h-7" aria-hidden>
      <AnimatePresence mode="wait">
        {live && (
          <motion.div key={questionId} className="flex items-center gap-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.3 } }}>
            <span className="pixel flex shrink-0 items-center gap-1 text-[11px] text-gilt"><GiLightningFrequency /> Quick answer ×1.5 damage</span>
            <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <motion.span className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-gilt-deep to-gilt shadow-[0_0_10px_#ffc93c]"
                initial={{ width: `${(crit.msLeft! / crit.windowMs) * 100}%` }} animate={{ width: "0%" }}
                transition={{ duration: crit.msLeft! / 1000, ease: "linear" }} />
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ---------- Boss voice ----------

const LINES = {
  intro: ["So you came. Show me what you studied.", "Another student? I've sent many back to their notes.", "Answer my questions, if you can.", "You'll need more than luck here."],
  hit: ["Hmph. Lucky guess.", "You've been studying…", "That one stung.", "Not bad. Not bad at all."],
  crit: ["So fast?!", "You knew that already?!", "Argh! Right through my guard!"],
  double: ["Twice the pain?!", "What sorcery is this?!"],
  miss: ["Wrong! Take this!", "Ha! Back to your notes.", "My turn.", "Too slow to think, too quick to guess."],
  blocked: ["A shield?! Clever.", "Blocked… this time."],
  lastHeart: ["One more mistake and you're finished.", "I can smell your fear."],
  enrage: ["Enough! Face my hardest questions!", "Now you've made me angry."],
  scry: ["Peeking at your notes? Fine.", "The cards won't save you."],
  banish: ["My decoys! Gone!", "Fewer choices won't save you."],
} as const;
export type TauntKind = keyof typeof LINES;

export function pickLine(kind: TauntKind) {
  const l = LINES[kind];
  return l[Math.floor(Math.random() * l.length)];
}

export function Taunt({ taunt }: { taunt: { id: number; text: string } | null }) {
  return (
    <div className="h-12" aria-live="polite">
      <AnimatePresence mode="wait">
        {taunt && (
          <motion.p key={taunt.id} className="relative mx-auto w-fit max-w-xs rounded-lg bg-moon-light px-3 py-1.5 text-center font-serif text-[15px] italic text-night shadow-[0_4px_18px_rgba(0,0,0,0.4)]"
            initial={{ scale: 0.4, opacity: 0, y: 8 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 22 }}>
            {taunt.text}
            <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-moon-light" aria-hidden />
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

// ---------- Full-screen effects ----------

export type StrikeFx = { id: number; kind: "slash" | "blocked" };

/** The boss's attack: claw slashes and a red flash, or a shield shattering. */
export function StrikeLayer({ fx, onDone }: { fx: StrikeFx[]; onDone: (id: number) => void }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-40" aria-hidden>
      <AnimatePresence>
        {fx.map((f) => f.kind === "slash" ? (
          <motion.div key={f.id} className="absolute inset-0" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: 0.45, duration: 0.4 }}
            onAnimationComplete={() => onDone(f.id)}>
            <motion.div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(255,40,80,0.55)_100%)]"
              initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.6] }} transition={{ duration: 0.3 }} />
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
              {[0, 1, 2].map((i) => (
                <g key={i}>
                  <motion.path d={`M${18 + i * 14} 12 Q ${46 + i * 12} 48 ${70 + i * 10} 88`} fill="none" stroke="#ff4f79" strokeWidth="9" strokeLinecap="round"
                    style={{ filter: "drop-shadow(0 0 10px #ff2850)" }} vectorEffect="non-scaling-stroke"
                    initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: i * 0.05, duration: 0.18, ease: "easeOut" }} />
                  <motion.path d={`M${18 + i * 14} 12 Q ${46 + i * 12} 48 ${70 + i * 10} 88`} fill="none" stroke="#fff4f6" strokeWidth="2.5" strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                    initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: i * 0.05, duration: 0.18, ease: "easeOut" }} />
                </g>
              ))}
            </svg>
          </motion.div>
        ) : (
          <motion.div key={f.id} className="absolute inset-0 grid place-items-center"
            initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: 0.6, duration: 0.35 }} onAnimationComplete={() => onDone(f.id)}>
            <motion.div className="flex flex-col items-center text-[#3cc8ff]" initial={{ scale: 0.3 }} animate={{ scale: [0.3, 1.25, 1] }} transition={{ duration: 0.4 }}>
              <GiMagicShield size={140} className="drop-shadow-[0_0_30px_#3cc8ff]" />
              <span className="pixel -mt-2 text-3xl glow-mint">Blocked!</span>
            </motion.div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** One-time enrage banner. */
export function EnrageBanner({ show, name, onDone }: { show: boolean; name: string; onDone: () => void }) {
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(onDone, 2200);
    return () => clearTimeout(t);
  }, [show, onDone]);
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="pointer-events-none fixed inset-x-0 top-1/3 z-40 flex flex-col items-center" role="status"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="w-full bg-gradient-to-r from-transparent via-[#ff2850]/80 to-transparent py-4 text-center"
            initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ type: "spring", stiffness: 400, damping: 20 }}>
            <motion.p className="pixel text-4xl text-moon-light sm:text-6xl" style={{ textShadow: "0 0 20px #ff2850, 0 0 40px #ff2850" }}
              initial={{ scale: 2.5, letterSpacing: "0.5em" }} animate={{ scale: 1, letterSpacing: "0.12em", x: [0, -6, 6, -4, 0] }}
              transition={{ duration: 0.5 }}>
              Enraged
            </motion.p>
            <p className="mt-1 font-serif text-lg italic text-moon-light">{name} is furious. The hardest questions come next.</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Scry: the matching flashcard, shown face-up. */
export function ScryCard({ card, onClose }: { card: Card | null; onClose: () => void }) {
  useEffect(() => {
    if (!card) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [card, onClose]);
  return (
    <AnimatePresence>
      {card && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-night/70 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={onClose} role="dialog" aria-modal="true" aria-label={`Scry: ${card.front}`}>
          <motion.div className="vellum-card ink-frame relative flex w-full max-w-md flex-col items-center rounded-lg px-7 pb-7 pt-8 text-center text-ink"
            initial={{ rotateY: 90, scale: 0.7 }} animate={{ rotateY: 0, scale: 1 }} exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }} onClick={(e) => e.stopPropagation()}>
            <p className="pixel absolute left-4 top-3 flex items-center gap-1 text-[11px] text-arcane"><GiCrystalBall /> Scry</p>
            <CardPicture card={card} />
            <p className="mt-4 font-serif text-2xl font-semibold">{card.front}</p>
            <p className="mt-2 font-serif text-lg leading-snug text-ink-soft">{card.back}</p>
            <button className="btn-ink mt-5" onClick={onClose} autoFocus>Back to the fight</button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { GiCastle, GiCheckMark, GiCrystalBall, GiExitDoor, GiFlame, GiTrophyCup } from "react-icons/gi";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { useRefreshProgress } from "../api/hooks";
import type { AnswerResult, Battle as B, HintResult } from "../api/types";
import { Burst } from "../components/Burst";
import { Quill } from "../components/Quill";
import { LevelMedallion, Seal } from "../components/Seal";
import { CountUp, XpBar } from "../components/XpBar";
import { bossIcon, TROPHY_ICONS } from "../lib/icons";
import { sfx } from "../lib/sfx";
import { useGame } from "../lib/store";
import { useStartBattle } from "../lib/useStartBattle";

const LETTERS = ["A", "B", "C", "D"];
const KIND_LABEL = { boss: "Boss fight", redemption: "Redemption round, 1.5× XP", review: "Review patrol", final: "The final exam" } as const;

export function Battle() {
  const id = Number(useParams().battleId);
  const q = useQuery({ queryKey: ["battle", id], queryFn: () => api.get<B>(`/battles/${id}`), staleTime: Infinity, gcTime: 0 });
  if (q.error) {
    return (
      <div className="night-sky grid min-h-full place-items-center p-6 text-center text-vellum">
        <div><p className="font-serif text-xl">{q.error instanceof ApiError ? q.error.message : "Couldn't load this battle."}</p><Link to="/map" className="btn-ink mt-5 bg-vellum! text-ink!">Back to the map</Link></div>
      </div>
    );
  }
  return (
    <InkFlood>
      {q.data ? <Stage key={q.data.id} initial={q.data} /> : <div className="grid min-h-full place-items-center"><Quill dark label="The boss approaches" /></div>}
    </InkFlood>
  );
}

/** The paper page floods with ink from the node you clicked, and the night battle stage appears. */
function InkFlood({ children }: { children: React.ReactNode }) {
  const origin = useGame((s) => s.inkOrigin);
  const setOrigin = useGame((s) => s.setInkOrigin);
  const o = useRef(origin ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 }).current;
  useEffect(() => () => setOrigin(null), [setOrigin]);
  return (
    <div className="vellum fixed inset-0">
      <motion.div className="night-sky absolute inset-0 overflow-y-auto"
        initial={{ clipPath: `circle(0px at ${o.x}px ${o.y}px)` }}
        animate={{ clipPath: `circle(150vmax at ${o.x}px ${o.y}px)` }}
        transition={{ duration: origin ? 0.85 : 0.01, ease: [0.65, 0, 0.35, 1] }}>
        {children}
      </motion.div>
    </div>
  );
}

type Fx = { id: number; dmg: number; crit: boolean };

function Stage({ initial }: { initial: B }) {
  const [battle, setBattle] = useState<B>(initial);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [ghostHp, setGhostHp] = useState(initial.hp);
  const [fx, setFx] = useState<Fx[]>([]);
  const [copilot, setCopilot] = useState(false);
  const [ended, setEnded] = useState<AnswerResult | null>(initial.status !== "active" ? ({ battle: initial } as AnswerResult) : null);
  const bossCtl = useAnimationControls();
  const stageCtl = useAnimationControls();
  const toast = useGame((s) => s.toast);
  const celebrate = useGame((s) => s.celebrate);
  const refresh = useRefreshProgress();
  const nav = useNavigate();

  const current = battle.current;
  const revealed = !!result;

  // The pale "recent damage" bar catches up with the real HP a moment later, like an arcade fighter.
  useEffect(() => {
    const t = setTimeout(() => setGhostHp(battle.hp), 650);
    return () => clearTimeout(t);
  }, [battle.hp]);

  const answer = useCallback(async (choice: number) => {
    if (!current || revealed || busy) return;
    setBusy(true);
    setChosen(choice);
    try {
      const r = await api.post<AnswerResult>(`/battles/${battle.id}/answer`, { questionId: current.id, choice });
      setResult(r);
      setBattle((b) => ({ ...r.battle, current: b.current })); // keep showing this question until "Next"
      if (r.correct) {
        const crit = r.combo >= 5;
        crit ? sfx.crit() : sfx.hit();
        setFx((f) => [...f, { id: Date.now(), dmg: r.damage, crit }]);
        void bossCtl.start({ x: [0, -16, 14, -9, 6, 0], filter: ["brightness(1)", "brightness(2.4)", "brightness(1)"], transition: { duration: 0.45 } });
      } else {
        sfx.miss();
        void stageCtl.start({ x: [0, -10, 9, -6, 4, 0], transition: { duration: 0.4 } });
      }
      if (r.levelUp) celebrate({ kind: "level", level: r.levelUp.to, rank: r.levelUp.rank });
      for (const t of r.trophies) celebrate({ kind: "trophy", trophy: t });
      if (r.daily) toast(`Daily quests complete! +${r.daily.bonus} XP and a ${r.daily.dailyStreak}-day streak.`, "good");
      if (r.battle.status !== "active") void refresh();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "That answer didn't go through. Try again.", "bad");
      setChosen(null);
      if (e instanceof ApiError && e.status === 409) {
        const fresh = await api.get<B>(`/battles/${battle.id}`);
        setBattle(fresh);
      }
    } finally {
      setBusy(false);
    }
  }, [current, revealed, busy, battle.id, bossCtl, stageCtl, celebrate, toast, refresh]);

  const next = useCallback(() => {
    if (!result) return;
    sfx.tap();
    if (result.battle.status !== "active") {
      setEnded(result);
      result.battle.status === "won" ? setTimeout(() => sfx.victory(), 250) : sfx.retreat();
      return;
    }
    setBattle(result.battle);
    setResult(null);
    setChosen(null);
    setCopilot(false);
  }, [result]);

  const retreat = async () => {
    sfx.retreat();
    await api.post(`/battles/${battle.id}/retreat`).catch(() => {});
    await refresh();
    nav("/map");
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input,textarea")) return;
      if (ended || e.defaultPrevented || useGame.getState().celebrations.length > 0) return;
      const k = e.key.toLowerCase();
      const idx = ["1", "2", "3", "4"].indexOf(k) >= 0 ? Number(k) - 1 : ["a", "b", "c", "d"].indexOf(k);
      if (idx >= 0 && !revealed) { e.preventDefault(); void answer(idx); }
      else if ((e.key === "Enter" || e.key === " ") && revealed) { e.preventDefault(); next(); }
      else if (k === "h" && !revealed) setCopilot((c) => !c);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [answer, next, revealed, ended]);

  const BossIcon = battle.kind === "final" ? GiCastle : bossIcon(battle.topicName ?? "boss");
  const bossName = battle.kind === "final" ? "The Exam Castle" : battle.topicName ?? "Boss";
  const hpPct = (battle.hp / battle.maxHp) * 100;

  return (
    <motion.div className="relative mx-auto flex min-h-full max-w-5xl flex-col px-4 pb-10 pt-4 text-vellum sm:px-6" animate={stageCtl}>
      {/* top bar */}
      <div className="flex items-center gap-3">
        <button className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-serif font-semibold text-vellum/80 transition hover:bg-white/5 hover:text-vellum" onClick={retreat}>
          <GiExitDoor size={20} aria-hidden /> Retreat
        </button>
        <p className="hidden font-serif italic text-vellum/70 sm:block">{KIND_LABEL[battle.kind]}</p>
        <div className="ml-auto flex items-center gap-3">
          <span className="pixel text-sm text-vellum/70">{battle.remaining} left</span>
          <LevelMedallion level={battle.player.level} size={34} />
          <div className="w-28 sm:w-40">
            <p className="pixel text-right text-[11px] text-mint/90"><CountUp value={battle.player.into} />/{battle.player.needed} XP</p>
            <XpBar into={battle.player.into} needed={battle.player.needed} variant="neon" className="mt-0.5 h-2!" />
          </div>
        </div>
      </div>

      {/* boss */}
      <div className="relative mt-4 flex flex-col items-center">
        <div className="relative">
          <motion.div animate={bossCtl} className="relative">
            <BossSigil Icon={BossIcon} weak={battle.kind === "redemption"} defeated={battle.hp === 0} />
          </motion.div>
          <AnimatePresence>
            {fx.map((f) => (
              <motion.div key={f.id} className="pointer-events-none absolute left-1/2 top-1/3 z-10 -translate-x-1/2"
                initial={{ y: 0, opacity: 1, scale: 0.5 }} animate={{ y: -110, opacity: [1, 1, 0], scale: f.crit ? 1.5 : 1.15 }}
                transition={{ duration: 1.1, ease: "easeOut" }} onAnimationComplete={() => setFx((x) => x.filter((y) => y.id !== f.id))}>
                <span className={`pixel whitespace-nowrap text-4xl ${f.crit ? "text-gilt glow-gilt" : "text-vellum-light glow-mint"}`}>−{f.dmg}</span>
                {f.crit && <span className="pixel mt-1 block text-center text-sm text-gilt">Combo hit!</span>}
              </motion.div>
            ))}
          </AnimatePresence>
          {fx.map((f) => <Burst key={f.id} color={f.crit ? "#E2B340" : "#7CF5C8"} count={f.crit ? 28 : 16} spread={f.crit ? 180 : 120} />)}
        </div>
        <h1 className="mt-2 text-center font-display text-3xl font-black text-vellum-light sm:text-4xl">{bossName}</h1>
        <div className="mt-3 w-full max-w-md">
          <div className="relative h-4 overflow-hidden rounded-sm bg-night-3 ring-1 ring-wax-bright/50" role="progressbar" aria-label="Boss health" aria-valuemin={0} aria-valuemax={battle.maxHp} aria-valuenow={battle.hp}>
            <motion.div className="absolute inset-y-0 left-0 bg-vellum/70" animate={{ width: `${(ghostHp / battle.maxHp) * 100}%` }} transition={{ duration: 0.5 }} />
            <motion.div className="absolute inset-y-0 left-0 bg-gradient-to-r from-wax to-wax-bright shadow-[0_0_14px_rgba(200,70,59,0.9)]" animate={{ width: `${hpPct}%` }} transition={{ type: "spring", stiffness: 200, damping: 24 }} />
            <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_9px,rgba(14,18,48,0.45)_9px_10px)]" />
          </div>
          <div className="mt-1 flex justify-between pixel text-xs">
            <span className="text-wax-bright glow-wax">HP {battle.hp}/{battle.maxHp}</span>
            <ComboMeter combo={battle.combo} />
          </div>
        </div>
      </div>

      {/* question */}
      {current && !ended && (
        <div className="relative mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <AnimatePresence mode="wait">
              <motion.div key={current.id} className="vellum-card ink-frame relative rounded-sm px-6 py-6 text-ink sm:px-8"
                initial={{ opacity: 0, y: 24, rotateX: -12 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} exit={{ opacity: 0, y: -16 }}
                transition={{ type: "spring", stiffness: 260, damping: 24 }}>
                <div className="flex items-center justify-between gap-3">
                  <span className="flex gap-1" aria-label={`Difficulty ${current.difficulty} of 3`}>
                    {[1, 2, 3].map((d) => <span key={d} className={`h-2.5 w-2.5 rotate-45 ${d <= current.difficulty ? "bg-wax" : "bg-ink/20"}`} />)}
                  </span>
                  {current.isRetry && <span className="font-serif text-sm italic text-wax">You missed this one earlier</span>}
                </div>
                <p className="mt-3 text-balance font-serif text-[1.45rem] font-semibold leading-snug sm:text-[1.6rem]">{current.prompt}</p>
              </motion.div>
            </AnimatePresence>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {current.options.map((opt, i) => {
                const isRight = revealed && result!.answerIndex === i;
                const isWrong = revealed && chosen === i && !result!.correct;
                return (
                  <motion.button key={`${current.id}-${i}`} className={`btn-rune flex items-center gap-3 px-4 py-3.5 ${isRight ? "border-mint! bg-mint/20! shadow-[0_0_26px_-2px_rgba(124,245,200,0.7)]!" : ""} ${isWrong ? "border-wax-bright! bg-wax/30!" : ""} ${revealed && !isRight && !isWrong ? "opacity-45" : ""}`}
                    disabled={revealed || busy} onClick={() => void answer(i)}
                    initial={{ opacity: 0, y: 14 }} animate={isWrong ? { opacity: 1, y: 0, x: [0, -8, 7, -4, 0] } : { opacity: 1, y: 0 }}
                    transition={{ delay: revealed ? 0 : 0.06 * i }} aria-keyshortcuts={`${i + 1}`}>
                    <span className={`pixel grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm ring-1 ${isRight ? "bg-mint text-night ring-mint" : isWrong ? "bg-wax-bright text-vellum-light ring-wax-bright" : "text-mint ring-mint/50"}`}>
                      {isRight ? <GiCheckMark size={18} /> : LETTERS[i]}
                    </span>
                    <span className="font-serif text-[1.1rem] leading-snug">{opt}</span>
                  </motion.button>
                );
              })}
            </div>

            <AnimatePresence>
              {revealed && result && (
                <motion.div className="mt-5 flex flex-col gap-4 rounded-md border border-white/10 bg-night-2/80 p-5 sm:flex-row sm:items-center" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <div className="min-w-0 flex-1">
                    <p className={`font-serif text-xl font-bold ${result.correct ? "text-mint glow-mint" : "text-wax-bright"}`}>
                      {result.correct ? `Hit! +${result.xpGained} XP` : "Missed. It'll come back at the end of the fight."}
                    </p>
                    {result.correct && result.hinted && <p className="font-serif text-sm italic text-vellum/70">You used a hint, so your combo held instead of growing.</p>}
                    {result.explanation && <p className="mt-1 font-serif text-[1.05rem] leading-snug text-vellum/90">{result.explanation}</p>}
                  </div>
                  <button className="btn-ink shrink-0 bg-mint! text-night! shadow-[0_0_20px_rgba(124,245,200,0.5)]!" onClick={next} autoFocus>
                    {result.battle.status === "active" ? "Next question" : "See how it went"}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
            {!revealed && (
              <p className="mt-4 hidden font-serif text-sm italic text-vellum/50 sm:block">Press 1–4 to answer, H for the co-pilot.</p>
            )}
          </div>

          <Copilot battle={battle} open={copilot} setOpen={setCopilot} disabled={revealed} onBattle={setBattle} />
        </div>
      )}

      <AnimatePresence>{ended && <EndScreen result={ended} />}</AnimatePresence>
    </motion.div>
  );
}

function BossSigil({ Icon, weak, defeated }: { Icon: React.ComponentType<{ size?: number; className?: string }>; weak: boolean; defeated: boolean }) {
  return (
    <motion.div className="relative grid h-44 w-44 place-items-center sm:h-52 sm:w-52"
      animate={defeated ? { scale: 0, rotate: 120, opacity: 0 } : { scale: 1, rotate: 0, opacity: 1 }}
      transition={defeated ? { duration: 0.7, ease: "backIn" } : { type: "spring", stiffness: 140, damping: 12 }}
      initial={{ scale: 0.3, opacity: 0 }}>
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <radialGradient id="boss-core">
            <stop offset="0%" stopColor={weak ? "#a88bff" : "#c8463b"} stopOpacity="0.75" />
            <stop offset="70%" stopColor="#171c45" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#0e1230" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="100" cy="100" r="96" fill="url(#boss-core)" />
        <g className="spin-slow">
          <circle cx="100" cy="100" r="88" fill="none" stroke="#e2b340" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="2 6" />
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d="M100 8 l4 8 l-4 4 l-4 -4Z" fill="#e2b340" fillOpacity="0.7" transform={`rotate(${i * 30} 100 100)`} />
          ))}
        </g>
        <g className="spin-rev">
          <circle cx="100" cy="100" r="72" fill="none" stroke="#7cf5c8" strokeOpacity="0.35" strokeWidth="1.2" />
          {Array.from({ length: 24 }, (_, i) => (
            <line key={i} x1="100" y1="28" x2="100" y2={i % 3 ? 33 : 38} stroke="#7cf5c8" strokeOpacity="0.5" strokeWidth="1.5" transform={`rotate(${i * 15} 100 100)`} />
          ))}
        </g>
      </svg>
      <motion.div animate={{ y: [0, -6, 0] }} transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}>
        <Icon size={92} className={`relative drop-shadow-[0_0_18px_rgba(200,70,59,0.8)] ${weak ? "text-arcane" : "text-vellum-light"}`} />
      </motion.div>
    </motion.div>
  );
}

function ComboMeter({ combo }: { combo: number }) {
  const mult = Math.min(2, 1 + combo * 0.1);
  return (
    <AnimatePresence mode="popLayout">
      <motion.span key={combo} className={`flex items-center gap-1 ${combo >= 5 ? "text-gilt glow-gilt" : combo > 0 ? "text-mint glow-mint" : "text-vellum/50"}`}
        initial={{ scale: 1.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 500, damping: 18 }}
        aria-label={`Combo ${combo}, next hit times ${mult.toFixed(1)}`}>
        {combo > 0 && <GiFlame size={14} aria-hidden />} Combo {combo} · ×{mult.toFixed(1)}
      </motion.span>
    </AnimatePresence>
  );
}

/** The co-pilot: Socratic hints bought with XP, revealed like a typed message. */
function Copilot({ battle, open, setOpen, disabled, onBattle }: { battle: B; open: boolean; setOpen: (o: boolean) => void; disabled: boolean; onBattle: (b: B) => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [fresh, setFresh] = useState<number | null>(null);
  const toast = useGame((s) => s.toast);
  const refresh = useRefreshProgress();
  const cur = battle.current!;
  const canAfford = battle.player.xp >= battle.hintCost;

  const buy = async () => {
    setBusy(true);
    try {
      const r = await api.post<HintResult>(`/battles/${battle.id}/hint`, msg.trim() ? { message: msg.trim() } : {});
      sfx.hint();
      setFresh(r.hint.tier);
      setMsg("");
      onBattle(r.battle);
      void refresh();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "The co-pilot couldn't answer. Try again.", "bad");
      sfx.miss();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="lg:w-[320px]">
      <button className={`flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left transition ${open ? "border-arcane/70 bg-arcane/15" : "border-arcane/30 bg-night-2/70 hover:border-arcane/70"}`}
        onClick={() => { sfx.tap(); setOpen(!open); }} aria-expanded={open}>
        <motion.span animate={{ rotate: open ? 0 : [0, -8, 8, 0] }} transition={{ duration: 2.4, repeat: open ? 0 : Infinity, repeatDelay: 3 }}>
          <GiCrystalBall size={34} className="text-arcane drop-shadow-[0_0_10px_rgba(168,139,255,0.8)]" aria-hidden />
        </motion.span>
        <span className="min-w-0">
          <span className="block font-serif font-semibold text-vellum-light">Ask the co-pilot</span>
          <span className="block font-serif text-sm text-vellum/70">{cur.hintsLeft > 0 ? `Hint ${cur.hints.length + 1} of 3 costs ${battle.hintCost} XP` : "All 3 hints used"}</span>
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="overflow-hidden" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            <div className="mt-2 space-y-3 rounded-lg border border-arcane/30 bg-night-2/80 p-4">
              {cur.hints.length === 0 && (
                <p className="font-serif text-[15px] italic text-vellum/75">The co-pilot won't tell you the answer. It asks the questions that get you there, step by step.</p>
              )}
              {cur.hints.map((h) => (
                <div key={h.tier} className="rounded-md bg-arcane/10 p-3">
                  <p className="pixel text-[11px] text-arcane">Hint {h.tier}</p>
                  <p className="mt-1 font-serif text-[15px] leading-snug text-vellum-light">{fresh === h.tier ? <Typewriter text={h.text} /> : h.text}</p>
                </div>
              ))}
              {cur.hintsLeft > 0 && (
                <>
                  <label className="block font-serif text-sm text-vellum/75">
                    Tell it what you're thinking (optional)
                    <input value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={300} disabled={disabled}
                      className="mt-1 w-full rounded-md border border-white/15 bg-night px-3 py-2 font-serif text-vellum outline-none focus:border-arcane"
                      placeholder="I think it's B because…" onKeyDown={(e) => e.key === "Enter" && !busy && canAfford && void buy()} />
                  </label>
                  <button className="btn-ink w-full bg-arcane! text-night! shadow-[0_0_18px_rgba(168,139,255,0.45)]!" onClick={buy} disabled={busy || disabled || !canAfford}>
                    {busy ? "Consulting the stars…" : canAfford ? `Spend ${battle.hintCost} XP for hint ${cur.hints.length + 1}` : `You need ${battle.hintCost} XP for a hint`}
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Typewriter({ text }: { text: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setN(text.length); return; }
    const t = setInterval(() => setN((x) => (x >= text.length ? (clearInterval(t), x) : x + 2)), 18);
    return () => clearInterval(t);
  }, [text]);
  return <>{text.slice(0, n)}<span className="sr-only">{text}</span></>;
}

function EndScreen({ result }: { result: AnswerResult }) {
  const b = result.battle;
  const won = b.status === "won";
  const { start, busy } = useStartBattle();
  return (
    <motion.div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-night/85 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      role="dialog" aria-modal="true" aria-labelledby="end-title">
      <motion.div className="vellum-card ink-frame relative w-full max-w-lg rounded-sm px-7 pb-8 pt-14 text-center text-ink sm:px-10"
        initial={{ y: 60, scale: 0.9, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 220, damping: 22, delay: 0.1 }}>
        <motion.div className="absolute -top-12 left-1/2 -translate-x-1/2"
          initial={{ scale: 3, opacity: 0, rotate: -30 }} animate={{ scale: 1, opacity: 1, rotate: -8 }} transition={{ delay: 0.45, type: "spring", stiffness: 500, damping: 15 }}
          onAnimationStart={() => setTimeout(() => sfx.stamp(), 420)}>
          <Seal size={104} color={won ? "#9E2B25" : "#4a4c63"}>
            {won ? <GiTrophyCup size={44} /> : <GiExitDoor size={40} />}
          </Seal>
          {won && <Burst count={30} spread={200} color="#E2B340" />}
        </motion.div>
        <h2 id="end-title" className="font-display text-4xl font-black sm:text-5xl">{won ? "Victory" : "The boss still stands"}</h2>
        <p className="mt-3 font-serif text-lg text-ink-soft">
          {result.outcome?.message ?? (won ? "Well fought." : "You ran out of questions before its HP hit zero. Study the flashcards and try again.")}
        </p>
        <div className="mt-6 flex justify-center gap-8">
          <div><p className="pixel text-4xl text-gilt-deep">+<CountUp value={b.xpEarned} duration={1.4} /></p><p className="font-serif text-sm italic text-ink-soft">XP earned</p></div>
          {result.daily && <div><p className="pixel text-4xl text-verdigris">+{result.daily.bonus}</p><p className="font-serif text-sm italic text-ink-soft">daily bonus</p></div>}
        </div>
        {result.trophies?.length > 0 && (
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {result.trophies.map((t) => {
              const I = TROPHY_ICONS[t.key] ?? GiTrophyCup;
              return <span key={t.key} className="flex items-center gap-1.5 rounded-full bg-ink px-3 py-1 font-serif text-sm text-gilt"><I aria-hidden /> {t.name}</span>;
            })}
          </div>
        )}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/map" className="btn-ink">Back to the map</Link>
          {!won && b.topicId && <Link to={`/cards/${b.topicId}`} className="btn-ghost">Study the flashcards</Link>}
          {b.topicId && b.kind !== "review" && (
            <button className="btn-ink btn-wax" disabled={busy} onClick={(e) => start(b.kind === "redemption" ? "redemption" : "boss", b.topicId!, { x: e.clientX, y: e.clientY })}>
              {won ? "Fight again" : "Try again"}
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

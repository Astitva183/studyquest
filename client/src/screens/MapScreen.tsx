import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { GiCardRandom, GiCastle, GiCrossedSwords, GiCycle, GiMagicSwirl, GiPadlock } from "react-icons/gi";
import { Link, Navigate } from "react-router-dom";
import { ApiError } from "../api/client";
import { useMap } from "../api/hooks";
import type { MapTopic, MapWorld, QuestMap as QM } from "../api/types";
import { Quill } from "../components/Quill";
import { QuestMap } from "../map/QuestMap";
import { bossIcon } from "../lib/icons";
import { clickPoint, useStartBattle } from "../lib/useStartBattle";
import { pct } from "../lib/util";

export function MapScreen() {
  const { data: map, error, isLoading, refetch } = useMap();
  const [selected, setSelected] = useState<number | "castle" | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  // On narrow screens the map is wider than the viewport: start scrolled to where the player stands.
  useEffect(() => {
    const el = scroller.current;
    const anchor = el?.querySelector("[data-player-anchor]");
    if (!el || !anchor || el.scrollWidth <= el.clientWidth) return;
    const a = anchor.getBoundingClientRect(), b = el.getBoundingClientRect();
    el.scrollLeft += a.left - b.left - el.clientWidth / 2;
  }, [map]);

  if (error instanceof ApiError && error.code === "no_quest") return <Navigate to="/setup" replace />;
  if (error) return (
    <div className="py-16 text-center">
      <p className="font-serif text-lg text-wax">{error instanceof ApiError ? error.message : "Couldn't load the quest map."}</p>
      <button className="btn-ink mt-4" onClick={() => void refetch()}>Try again</button>
    </div>
  );
  if (isLoading || !map) return <Quill label="Unrolling the map" />;

  const all = map.worlds.flatMap((w) => w.topics.map((t) => ({ t, w })));
  const sel = selected === "castle" ? "castle" : all.find((x) => x.t.id === selected) ?? null;

  return (
    <div className="pb-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-black text-ink sm:text-5xl">{map.exam.subject}</h1>
          <p className="mt-1 font-serif text-lg italic text-ink-soft">
            {map.exam.daysLeft > 0 ? `The exam is in ${map.exam.daysLeft} day${map.exam.daysLeft === 1 ? "" : "s"}.` : map.exam.daysLeft === 0 ? "Exam day is here." : "Exam day has passed."} {all.filter((x) => x.t.cleared).length} of {all.length} topics cleared.
          </p>
        </div>
        <Readiness value={map.readiness} />
      </div>

      <div className="relative mt-5">
        <div ref={scroller} className="vellum-card ink-frame overflow-x-auto rounded-sm p-2 scrollbar-thin sm:p-4">
          <div className="min-w-[860px]">
            <QuestMap map={map} selected={selected} onSelect={(s) => setSelected(s === selected ? null : s)} />
          </div>
        </div>
        <AnimatePresence>
          {sel && (
            <TopicPanel key={sel === "castle" ? "castle" : sel.t.id} map={map} sel={sel} onClose={() => setSelected(null)} />
          )}
        </AnimatePresence>
      </div>
      <Legend />
    </div>
  );
}

function Readiness({ value }: { value: number }) {
  const r = 26, c = 2 * Math.PI * r;
  return (
    <div className="flex items-center gap-3" title="Exam readiness: cleared topics weighted by your recent accuracy">
      <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90" aria-hidden>
        <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(30,35,64,0.15)" strokeWidth="7" />
        <motion.circle cx="32" cy="32" r={r} fill="none" stroke="var(--color-verdigris)" strokeWidth="7" strokeLinecap="round" strokeDasharray={c}
          initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value / 100) }} transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }} />
      </svg>
      <div>
        <p className="pixel text-2xl leading-none text-ink">{value}%</p>
        <p className="font-serif text-sm italic text-ink-soft">exam ready</p>
      </div>
    </div>
  );
}

function TopicPanel({ map, sel, onClose }: { map: QM; sel: "castle" | { t: MapTopic; w: MapWorld }; onClose: () => void }) {
  const { start, busy } = useStartBattle();
  return (
    <motion.aside
      className="vellum-card ink-frame absolute right-2 top-2 z-20 w-[min(92%,360px)] rounded-sm p-6 sm:right-5 sm:top-5"
      initial={{ opacity: 0, x: 40, rotate: 2 }} animate={{ opacity: 1, x: 0, rotate: 0 }} exit={{ opacity: 0, x: 30 }}
      transition={{ type: "spring", stiffness: 320, damping: 28 }} aria-live="polite">
      <button className="btn-ghost absolute right-3 top-3 p-1.5! text-xl leading-none" onClick={onClose} aria-label="Close">×</button>
      {sel === "castle" ? (
        <>
          <GiCastle size={44} className="text-wax" aria-hidden />
          <h2 className="mt-2 font-display text-2xl font-black text-ink">Exam Castle</h2>
          <p className="mt-2 font-serif text-ink-soft">
            The final boss: a mixed mock exam across every topic. {map.finalBossOpen ? "The gates are open." : "The gates open on exam day, or as soon as every topic is cleared."}
          </p>
          <p className="mt-3 font-serif text-ink">You are <span className="pixel">{map.readiness}%</span> ready.</p>
          <button className="btn-ink btn-wax mt-5 w-full" disabled={!map.finalBossOpen || busy} onClick={(e) => start("final", undefined, clickPoint(e))}>
            <GiCrossedSwords aria-hidden /> Storm the castle
          </button>
        </>
      ) : (
        <TopicDetails t={sel.t} w={sel.w} start={start} busy={busy} />
      )}
    </motion.aside>
  );
}

function TopicDetails({ t, w, start, busy }: { t: MapTopic; w: MapWorld; start: ReturnType<typeof useStartBattle>["start"]; busy: boolean }) {
  const Boss = bossIcon(t.name);
  const locked = t.state === "locked";
  const status = {
    locked: "Locked. Clear the node before it on the trail.",
    open: "Ready. The boss hasn't been challenged yet.",
    in_progress: "You've fought here, but the boss still stands.",
    weak: "Weak. Your recent accuracy here is under 60%.",
    cleared: "Cleared. The boss is defeated.",
  }[t.state];
  return (
    <>
      <div className="flex items-start gap-3">
        <div className={`grid h-14 w-14 shrink-0 place-items-center rounded-full ring-2 ring-ink ${t.weak ? "bg-wax text-moon-light" : locked ? "bg-ink/10 text-ink/40" : "bg-night text-gilt"}`}>
          {locked ? <GiPadlock size={28} /> : <Boss size={32} />}
        </div>
        <div className="min-w-0 pr-6">
          <p className="font-serif text-sm italic text-ink-soft">{w.name}</p>
          <h2 className="font-display text-2xl font-black leading-tight text-ink">{t.name}</h2>
        </div>
      </div>
      {t.summary && <p className="mt-3 font-serif text-[17px] leading-snug text-ink">{t.summary}</p>}
      <p className={`mt-3 font-serif italic ${t.weak ? "text-wax" : "text-ink-soft"}`}>{status}</p>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        {[["Accuracy", pct(t.accuracy)], ["Cards seen", `${t.cardsSeen}/${t.cardCount}`], ["Questions", String(t.questionCount)]].map(([k, v]) => (
          <div key={k} className="rounded bg-ink/[0.06] py-2">
            <dd className="pixel text-lg text-ink">{v}</dd>
            <dt className="font-serif text-xs italic text-ink-soft">{k}</dt>
          </div>
        ))}
      </dl>
      {!locked && (
        <div className="mt-5 flex flex-col gap-2">
          {t.weak ? (
            <button className="btn-ink btn-wax w-full" disabled={busy} onClick={(e) => start("redemption", t.id, clickPoint(e))}>
              <GiMagicSwirl aria-hidden /> Redemption round (1.5× XP)
            </button>
          ) : (
            <button className="btn-ink btn-wax w-full" disabled={busy} onClick={(e) => start("boss", t.id, clickPoint(e))}>
              <GiCrossedSwords aria-hidden /> {t.cleared ? "Fight the boss again" : "Fight the boss"}
            </button>
          )}
          {t.reviewDue && !t.weak && (
            <button className="btn-ink w-full bg-[#5b46b8]!" disabled={busy} onClick={(e) => start("review", t.id, clickPoint(e))}>
              <GiCycle aria-hidden /> Review patrol is due
            </button>
          )}
          <Link to={`/cards/${t.id}`} className="btn-ghost w-full justify-center"><GiCardRandom aria-hidden /> Study the flashcards first</Link>
        </div>
      )}
    </>
  );
}

function Legend() {
  const item = (svg: React.ReactNode, label: string) => (
    <span className="flex items-center gap-1.5"><svg viewBox="-14 -14 28 28" className="h-5 w-5" aria-hidden>{svg}</svg>{label}</span>
  );
  return (
    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 font-serif text-sm italic text-ink-soft">
      {item(<circle r="11" fill="var(--map-gilt)" stroke="var(--map-ink)" strokeWidth="2" />, "Ready to fight")}
      {item(<circle r="11" fill="var(--map-done)" stroke="var(--map-ink)" strokeWidth="2" />, "Cleared")}
      {item(<circle r="11" fill="var(--map-weak)" stroke="var(--map-ink)" strokeWidth="2" strokeDasharray="3 2" />, "Weak, needs redemption")}
      {item(<circle r="8" fill="var(--map-paper)" stroke="var(--map-ink)" strokeWidth="2" />, "Locked")}
      {item(<circle r="8" fill="var(--map-review)" stroke="var(--map-ink)" strokeWidth="2" />, "Review due")}
    </div>
  );
}

import { motion } from "motion/react";
import { GiCardRandom, GiCrossedSwords, GiCycle, GiMagicSwirl } from "react-icons/gi";
import { Link, Navigate } from "react-router-dom";
import { ApiError } from "../api/client";
import { useMe, useToday } from "../api/hooks";
import type { Today } from "../api/types";
import { Quill } from "../components/Quill";
import { Seal } from "../components/Seal";
import { clickPoint, useStartBattle } from "../lib/useStartBattle";
import { pct } from "../lib/util";

export function QuestLog() {
  const { data: today, error, isLoading, refetch } = useToday();
  const { data: me } = useMe();
  const { start, busy } = useStartBattle();

  if (error instanceof ApiError && error.code === "no_quest") return <Navigate to="/setup" replace />;
  if (error) return (
    <div className="py-16 text-center">
      <p className="font-serif text-lg text-wax">{error instanceof ApiError ? error.message : "Couldn't load your quest log."}</p>
      <button className="btn-ink mt-4" onClick={() => void refetch()}>Try again</button>
    </div>
  );
  if (isLoading || !today || !me) return <Quill label="Reading the quest log" />;

  const dq = today.dailyQuest;
  const done = dq.items.filter((i) => i.done).length;

  return (
    <div className="grid gap-6 pb-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="space-y-6">
        <h1 className="font-display text-4xl font-black text-ink sm:text-5xl">Welcome back, {me.name.split(" ")[0]}</h1>
        <Countdown today={today} />
      </div>

      <div className="space-y-6 lg:pt-3">
        <section className="vellum-card ink-frame relative rounded-sm p-6 sm:p-8" aria-labelledby="today-h">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="today-h" className="font-display text-2xl font-black text-ink">Today's quests</h2>
            <p className="pixel text-sm text-ink-soft" aria-label={`${done} of ${dq.items.length} done`}>{done}/{dq.items.length}</p>
          </div>
          <p className="mt-1 font-serif italic text-ink-soft">
            {dq.items.length === 0
              ? "Nothing due today. Every topic is cleared, so take on reviews or storm the castle."
              : `Beat ${dq.items.length === 1 ? "this boss" : "these bosses"} today for a +${dq.bonus} XP bonus. Missed days just spread over the days left.`}
          </p>
          <ol className="mt-5 space-y-3">
            {dq.items.map((it, i) => (
              <motion.li key={it.topicId} className="flex items-center gap-4"
                initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.08 * i }}>
                <InkCheck done={it.done} />
                <div className="min-w-0 flex-1">
                  <p className={`font-serif text-lg font-semibold ${it.done ? "text-ink-soft line-through decoration-wax decoration-2" : "text-ink"}`}>{it.name}</p>
                  <p className="font-serif text-sm italic text-ink-soft">
                    {it.done ? "Cleared today" : it.kind === "redemption" ? "Redemption round, worth 1.5× XP" : it.state === "locked" ? "Opens when you clear the node before it" : "Boss fight"}
                  </p>
                </div>
                {!it.done && it.state !== "locked" && (
                  <div className="flex items-center gap-1">
                    <Link to={`/cards/${it.topicId}`} className="btn-ghost p-2!" aria-label={`Flashcards for ${it.name}`}><GiCardRandom size={20} /></Link>
                    <button className={`btn-ink ${it.kind === "redemption" ? "btn-wax" : ""} px-4! py-2! text-base!`} disabled={busy}
                      onClick={(e) => start(it.kind, it.topicId, clickPoint(e))}>
                      {it.kind === "redemption" ? <GiMagicSwirl aria-hidden /> : <GiCrossedSwords aria-hidden />} Fight
                    </button>
                  </div>
                )}
              </motion.li>
            ))}
          </ol>
          {dq.completed && (
            <motion.div className="absolute -right-3 -top-5 rotate-12" initial={{ scale: 2.4, opacity: 0, rotate: -20 }} animate={{ scale: 1, opacity: 1, rotate: 12 }}
              transition={{ type: "spring", stiffness: 400, damping: 14 }}>
              <Seal size={86}><span className="block text-center font-display text-[11px] font-black leading-tight">Done<br />+{dq.bonus}</span></Seal>
            </motion.div>
          )}
        </section>

        {today.redemptions.length > 0 && (
          <section className="rounded-sm border-2 border-wax/60 bg-wax/[0.07] p-6" aria-labelledby="red-h">
            <h2 id="red-h" className="flex items-center gap-2 font-display text-xl font-black text-wax"><GiMagicSwirl aria-hidden /> Topics that need redeeming</h2>
            <p className="mt-1 font-serif italic text-ink-soft">Your accuracy slipped under 60% here. Redemption rounds focus on what you missed and pay 1.5× XP.</p>
            <ul className="mt-4 space-y-2">
              {today.redemptions.map((r) => (
                <li key={r.topicId} className="flex items-center justify-between gap-3">
                  <span className="font-serif text-lg text-ink">{r.name} <span className="pixel text-sm text-wax">{pct(r.accuracy)}</span></span>
                  <button className="btn-ink btn-wax px-4! py-2! text-base!" disabled={busy} onClick={(e) => start("redemption", r.topicId, clickPoint(e))}>Redeem</button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {today.reviews.length > 0 && (
          <section className="rounded-sm border-2 border-[#5b46b8]/50 bg-[#5b46b8]/[0.07] p-6" aria-labelledby="rev-h">
            <h2 id="rev-h" className="flex items-center gap-2 font-display text-xl font-black text-patrol"><GiCycle aria-hidden /> Review patrols</h2>
            <p className="mt-1 font-serif italic text-ink-soft">Short check-ins on cleared topics, spaced 1, 3 and 7 days apart so they stick.</p>
            <ul className="mt-4 space-y-2">
              {today.reviews.map((r) => (
                <li key={r.topicId} className="flex items-center justify-between gap-3">
                  <span className="font-serif text-lg text-ink">{r.name}</span>
                  <button className="btn-ink bg-[#5b46b8]! px-4! py-2! text-base!" disabled={busy} onClick={(e) => start("review", r.topicId, clickPoint(e))}>Patrol</button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

/** A window into the night: the castle on the horizon and the days left in glowing pixels. */
function Countdown({ today }: { today: Today }) {
  const d = today.exam.daysLeft;
  const { start, busy } = useStartBattle();
  return (
    <section className="night-sky relative overflow-hidden rounded-sm p-6 text-moon ring-2 ring-ink dark:ring-arcane/45 shadow-[0_18px_40px_-18px_rgba(14,18,48,0.8)] sm:p-8" aria-labelledby="cd-h">
      <svg viewBox="0 0 400 140" className="absolute inset-x-0 bottom-0 w-full opacity-90" aria-hidden preserveAspectRatio="xMidYMax slice">
        <path d="M0 120 Q80 95 160 110 T320 100 T400 108 V140 H0Z" fill="#171c45" />
        <g fill="#0b0e26">
          <rect x="250" y="62" width="80" height="50" /><rect x="238" y="40" width="22" height="72" /><rect x="320" y="40" width="22" height="72" /><rect x="279" y="20" width="22" height="92" />
          <path d="M235 40 l14 -20 l14 20Z M317 40 l14 -20 l14 20Z M276 20 l14 -22 l14 22Z" />
        </g>
        <motion.rect x="285" y="45" width="10" height="14" fill="#E2B340" animate={{ opacity: [0.4, 1, 0.6, 1] }} transition={{ duration: 3, repeat: Infinity }} />
        <path d="M290 -2 l0 -12 l18 5 l-18 5" fill="#9E2B25" />
      </svg>
      <div className="relative">
        <h2 id="cd-h" className="font-serif text-lg italic text-moon/80">{today.exam.subject} exam</h2>
        <p className="mt-2 flex items-baseline gap-3">
          <span className="pixel text-7xl leading-none text-gilt glow-gilt sm:text-8xl">{Math.abs(d)}</span>
          <span className="font-serif text-2xl text-moon">{d === 1 ? "day left" : d === -1 ? "day since" : d < 0 ? "days since" : "days left"}</span>
        </p>
        <div className="mt-6 max-w-[16rem]">
          <div className="flex justify-between font-serif text-sm text-moon/80"><span>Exam readiness</span><span className="pixel">{today.readiness}%</span></div>
          <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-night-3 ring-1 ring-mint/25">
            <motion.div className="h-full rounded-full bg-mint shadow-[0_0_12px_rgba(124,245,200,0.8)]" initial={{ width: 0 }} animate={{ width: `${today.readiness}%` }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }} />
          </div>
          <p className="mt-2 font-serif text-sm italic text-moon/70">{today.topicsLeft} topic{today.topicsLeft === 1 ? "" : "s"} left to clear</p>
        </div>
        <div className="mt-24 flex flex-wrap gap-3 sm:mt-16">
          <Link to="/map" className="btn-ink bg-moon! text-night!">Open the map</Link>
          {today.finalBossOpen && (
            <button className="btn-ink btn-wax" disabled={busy} onClick={(e) => start("final", undefined, clickPoint(e))}>Storm the castle</button>
          )}
        </div>
      </div>
    </section>
  );
}

/** Hand-inked checkbox; the tick draws itself when the quest is done. */
function InkCheck({ done }: { done: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden>
      <path d="M5 6 Q16 4 27 5 Q28 16 27 27 Q16 28 5 27 Q4 16 5 6Z" fill="none" stroke="currentColor" strokeWidth="2.2" />
      {done && (
        <motion.path d="M8 16 L14 23 L27 6" fill="none" stroke="var(--color-wax)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, ease: "easeOut" }} />
      )}
    </svg>
  );
}

import { motion } from "motion/react";
import { GiTrophyCup } from "react-icons/gi";
import { ApiError } from "../api/client";
import { useProfile } from "../api/hooks";
import { Quill } from "../components/Quill";
import { LevelMedallion } from "../components/Seal";
import { XpBar } from "../components/XpBar";
import { TROPHY_ICONS } from "../lib/icons";
import { pct } from "../lib/util";

export function Hall() {
  const { data: p, error, isLoading, refetch } = useProfile();
  if (error) return (
    <div className="py-16 text-center">
      <p className="font-serif text-lg text-wax">{error instanceof ApiError ? error.message : "Couldn't load your trophies."}</p>
      <button className="btn-ink mt-4" onClick={() => void refetch()}>Try again</button>
    </div>
  );
  if (isLoading || !p) return <Quill label="Polishing the trophies" />;
  const max = Math.max(50, ...p.xpByDay.map((d) => d.xp));
  const stats: [string, string][] = [
    ["Questions answered", String(p.totals.answered)],
    ["Accuracy", pct(p.totals.accuracy)],
    ["Best combo", String(p.player.bestCombo)],
    ["Best daily streak", String(p.player.bestDailyStreak)],
  ];
  return (
    <div className="space-y-8 pb-10">
      <section className="flex flex-wrap items-center gap-6">
        <LevelMedallion level={p.player.level} size={96} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-4xl font-black text-ink sm:text-5xl">{p.player.name}</h1>
          <p className="mt-1 font-serif text-lg italic text-ink-soft">{p.player.rank}, level {p.player.level}, with {p.player.xp.toLocaleString()} XP in total</p>
          <div className="mt-3 max-w-sm">
            <XpBar into={p.player.into} needed={p.player.needed} />
            <p className="pixel mt-1 text-xs text-ink-soft">{p.player.needed - p.player.into} XP to level {p.player.level + 1}</p>
          </div>
        </div>
      </section>

      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {stats.map(([k, v], i) => (
          <motion.div key={k} className="vellum-card rounded-sm p-4" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
            <dd className="pixel text-3xl text-ink">{v}</dd>
            <dt className="font-serif text-sm italic text-ink-soft">{k}</dt>
          </motion.div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="vellum-card ink-frame rounded-sm p-6" aria-labelledby="xp-h">
          <h2 id="xp-h" className="font-display text-2xl font-black text-ink">XP over the last two weeks</h2>
          <div className="mt-6 flex h-44 items-end gap-1.5" role="img" aria-label={`XP per day: ${p.xpByDay.map((d) => `${d.day} ${d.xp}`).join(", ")}`}>
            {p.xpByDay.map((d, i) => {
              const today = i === p.xpByDay.length - 1;
              return (
                <div key={d.day} className="group relative flex h-full flex-1 flex-col justify-end">
                  <motion.div className={`rounded-t-sm ${today ? "bg-wax" : "bg-ink/80"} ${d.xp === 0 ? "opacity-20" : ""}`}
                    initial={{ height: 0 }} animate={{ height: `${Math.max(3, (d.xp / max) * 100)}%` }} transition={{ delay: i * 0.03, type: "spring", stiffness: 120, damping: 16 }} />
                  <span className="pixel pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] text-ink opacity-0 transition group-hover:opacity-100">{d.xp}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between font-serif text-xs italic text-ink-soft"><span>Two weeks ago</span><span>Today</span></div>
        </section>

        <section className="vellum-card ink-frame rounded-sm p-6" aria-labelledby="acc-h">
          <h2 id="acc-h" className="font-display text-2xl font-black text-ink">Accuracy by topic</h2>
          {p.topics.length === 0 ? <p className="mt-3 font-serif italic text-ink-soft">Fight a boss to see your accuracy here.</p> : (
            <ul className="mt-4 space-y-2.5">
              {p.topics.map((t) => (
                <li key={t.id} className="grid grid-cols-[minmax(0,1fr)_7rem_3rem] items-center gap-3">
                  <span className={`truncate font-serif ${t.state === "locked" ? "text-ink/40" : "text-ink"}`}>{t.name}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-ink/10">
                    <motion.span className={`block h-full rounded-full ${t.state === "weak" ? "bg-wax" : "bg-verdigris"}`} initial={{ width: 0 }} animate={{ width: `${(t.accuracy ?? 0) * 100}%` }} transition={{ duration: 0.9 }} />
                  </span>
                  <span className="pixel text-right text-xs text-ink">{pct(t.accuracy)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="tro-h">
        <h2 id="tro-h" className="font-display text-3xl font-black text-ink">Trophies</h2>
        <ul className="mt-5 grid grid-cols-2 gap-5 sm:grid-cols-4 lg:grid-cols-7">
          {p.trophies.map((t, i) => {
            const I = TROPHY_ICONS[t.key] ?? GiTrophyCup;
            return (
              <motion.li key={t.key} className="flex flex-col items-center text-center" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.05 * i }}>
                <div className={`grid h-20 w-20 place-items-center rounded-full ring-2 ${t.earned
                  ? "bg-gradient-to-b from-[#f4d27a] to-gilt-deep text-night ring-ink shadow-[0_4px_0_#1e2340,0_10px_20px_-8px_rgba(179,131,42,0.8)]"
                  : "bg-ink/[0.06] text-ink/25 ring-ink/20 shadow-[inset_0_2px_6px_rgba(30,35,64,0.25)]"}`}>
                  <I size={38} aria-hidden />
                </div>
                <p className={`mt-2 font-serif font-semibold ${t.earned ? "text-ink" : "text-ink/45"}`}>{t.name}</p>
                <p className="font-serif text-xs italic text-ink-soft">{t.desc}</p>
              </motion.li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

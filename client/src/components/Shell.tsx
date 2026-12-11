import { motion } from "motion/react";
import { useState } from "react";
import { GiCastle, GiFlame, GiLaurelsTrophy, GiQuill, GiScrollUnfurled, GiSpeaker, GiSpeakerOff, GiTreasureMap } from "react-icons/gi";
import { Navigate, NavLink, Outlet, useLocation } from "react-router-dom";
import { useMap, useMe } from "../api/hooks";
import { daysLabel } from "../lib/util";
import { setSoundEnabled, sfx, soundEnabled } from "../lib/sfx";
import { Quill } from "./Quill";
import { ThemeToggle } from "./ThemeToggle";
import { LevelMedallion } from "./Seal";
import { CountUp, XpBar } from "./XpBar";

const NAV = [
  { to: "/log", label: "Quest log", icon: GiScrollUnfurled },
  { to: "/map", label: "Map", icon: GiTreasureMap },
  { to: "/hall", label: "Trophies", icon: GiLaurelsTrophy },
  { to: "/settings", label: "Settings", icon: GiQuill },
];

/** The paper world: HUD ribbon on top, page content below. */
export function Shell() {
  const { data: me, isLoading } = useMe();
  const loc = useLocation();
  if (isLoading) return <div className="vellum min-h-full"><Quill label="Opening your journal" /></div>;
  if (!me) return <Navigate to="/" replace />;
  return (
    <div className="vellum min-h-full pb-24 md:pb-10">
      <Hud />
      {/* Fade each page in. (No exit fade: an exiting <Outlet> re-renders as the new route and can stall.) */}
      <motion.main key={loc.pathname} className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6"
        initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
        <Outlet />
      </motion.main>
      <nav className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t-2 border-ink/70 bg-vellum-light/95 py-1.5 backdrop-blur md:hidden" aria-label="Main">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} onClick={() => sfx.tap()}
            className={({ isActive }) => `flex flex-col items-center gap-0.5 rounded px-3 py-1 text-xs font-semibold ${isActive ? "text-wax" : "text-ink-soft"}`}>
            <n.icon size={24} aria-hidden />
            {n.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

function Hud() {
  const { data: me } = useMe();
  const { data: map } = useMap(!!me);
  const [sound, setSound] = useState(soundEnabled());
  if (!me) return null;
  return (
    <header className="sticky top-0 z-40 border-b-2 border-ink/80 bg-vellum-light/92 backdrop-blur-sm shadow-[0_6px_18px_-10px_rgba(30,35,64,0.5)]">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2 sm:gap-5 sm:px-6">
        <NavLink to="/log" className="flex items-center gap-2" aria-label="StudyQuest home">
          <img src="/favicon.svg" alt="" className="h-9 w-9 drop-shadow-[0_2px_2px_rgba(60,20,10,0.35)]" />
          <span className="hidden font-display text-xl font-black text-ink xl:inline">StudyQuest</span>
        </NavLink>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} onClick={() => sfx.tap()}
              className={({ isActive }) => `relative flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-[15px] font-semibold transition-colors ${isActive ? "text-wax" : "text-ink-soft hover:text-ink"}`}>
              {({ isActive }) => (
                <>
                  <n.icon size={19} aria-hidden />
                  {n.label}
                  {isActive && <motion.span layoutId="nav-ink" className="absolute inset-x-2 -bottom-[9px] h-[3px] rounded-full bg-wax" />}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3 sm:gap-4">
          {map && (
            <div className="hidden items-center gap-1.5 text-ink sm:flex" title={`Exam on ${map.exam.examDate}`}>
              <GiCastle size={22} className="text-wax" aria-hidden />
              <span className="pixel whitespace-nowrap text-sm">{daysLabel(map.exam.daysLeft)}</span>
            </div>
          )}
          <div className="flex items-center gap-1 text-ink" title="Daily streak: days in a row you finished your daily quests">
            <motion.span animate={me.dailyStreak > 0 ? { scale: [1, 1.15, 1] } : {}} transition={{ duration: 1.6, repeat: Infinity }}>
              <GiFlame size={22} className={me.dailyStreak > 0 ? "text-[#E07A2E]" : "text-ink/30"} aria-hidden />
            </motion.span>
            <span className="pixel text-sm" aria-label={`${me.dailyStreak} day streak`}>{me.dailyStreak}</span>
          </div>
          <div className="flex items-center gap-2">
            <LevelMedallion level={me.level} size={40} />
            <div className="w-28 sm:w-32">
              <div className="flex items-baseline justify-between text-[12px] leading-none">
                <span className="font-semibold italic text-ink-soft">{me.rank}</span>
                <span className="pixel text-ink"><CountUp value={me.into} />/{me.needed}</span>
              </div>
              <XpBar into={me.into} needed={me.needed} className="mt-1" />
            </div>
          </div>
          <ThemeToggle />
          <button className="btn-ghost p-1.5!" onClick={() => { setSoundEnabled(!sound); setSound(!sound); if (!sound) sfx.coin(); }}
            aria-label={sound ? "Mute sound" : "Turn sound on"} aria-pressed={sound}>
            {sound ? <GiSpeaker size={22} /> : <GiSpeakerOff size={22} />}
          </button>
        </div>
      </div>
    </header>
  );
}

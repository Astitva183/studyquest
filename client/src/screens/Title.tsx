import { useQueryClient } from "@tanstack/react-query";
import { ThemeToggle } from "../components/ThemeToggle";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { useMe } from "../api/hooks";
import type { Player, QuestMap as QM } from "../api/types";
import { Quill } from "../components/Quill";
import { QuestMap } from "../map/QuestMap";
import { sfx } from "../lib/sfx";
import { useGame } from "../lib/store";

/** A fixed sample map for the title screen (same world as the deck's slide 7). */
const PREVIEW: QM = {
  exam: { id: 7, subject: "Cell Biology", examDate: "", daysLeft: 12 },
  readiness: 30, finalBossOpen: false,
  worlds: [
    { id: 1, name: "The Cell Coast", biome: "coast", position: 0, unlockLevel: 1, open: true, cleared: true, topics: [
      t(1, "Cell Wall Cove", "cleared"), t(2, "Membrane Woods", "cleared"), t(3, "Nucleus Harbor", "weak")] },
    { id: 2, name: "Energy Highlands", biome: "mountain", position: 1, unlockLevel: 2, open: true, cleared: false, topics: [
      t(4, "Mitochondria Mines", "open"), t(5, "Respiration Keep", "locked")] },
    { id: 3, name: "Division Peaks", biome: "forest", position: 2, unlockLevel: 3, open: false, cleared: false, topics: [
      t(6, "Mitosis Pass", "locked"), t(7, "Meiosis Ridge", "locked")] },
  ],
};
function t(id: number, name: string, state: "cleared" | "weak" | "open" | "locked") {
  return { id, name, summary: "", position: id, state, cleared: state === "cleared" || state === "weak", weak: state === "weak",
    accuracy: null, answered: 0, questionCount: 8, cardCount: 4, cardsSeen: 0, reviewDue: false, nextReviewAt: null };
}

export function Title() {
  const { data: me, isLoading } = useMe();
  const [dialog, setDialog] = useState<null | "login" | "register">(null);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const nav = useNavigate();
  const toast = useGame((s) => s.toast);

  if (isLoading) return <div className="vellum min-h-full"><Quill label="Unrolling the map" /></div>;
  if (me) return <Navigate to="/log" replace />;

  const guest = async () => {
    setBusy(true);
    sfx.stamp();
    try {
      const r = await api.post<{ player: Player }>("/auth/guest");
      qc.setQueryData(["me"], r.player);
      nav("/setup");
    } catch (err) {
      toast(err instanceof ApiError ? err.message : "Couldn't reach the server. Check that it's running.", "bad");
      sfx.miss();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="vellum relative min-h-full overflow-hidden">
      <div className="absolute right-5 top-5 z-20"><ThemeToggle /></div>
      <div className="mx-auto grid min-h-dvh max-w-7xl items-center gap-10 px-5 py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
        <div className="relative z-10 max-w-xl">
          <motion.h1 className="font-display text-[clamp(3rem,8vw,6.2rem)] font-black leading-none text-ink"
            initial={{ opacity: 0, filter: "blur(8px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} transition={{ duration: 1.1 }}>
            Study<span className="block text-wax">Quest</span>
          </motion.h1>
          <motion.p className="mt-6 max-w-md font-serif text-[1.35rem] leading-snug text-ink"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
            Your syllabus becomes a map. Every topic is a boss, every right answer is a hit, and your exam is the castle at the end of the trail.
          </motion.p>
          <motion.ul className="mt-5 space-y-1.5 font-serif text-[1.05rem] text-ink-soft" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}>
            <li>Paste your notes or a PDF and the map draws itself.</li>
            <li>Earn XP, build streaks, and win back the topics you keep missing.</li>
            <li>Stuck? Spend XP on a hint that guides you without giving the answer away.</li>
          </motion.ul>
          <motion.div className="mt-8 flex flex-wrap items-center gap-3" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1 }}>
            <button className="btn-ink btn-wax text-lg!" onClick={guest} disabled={busy}>
              {busy ? "Opening your journal…" : "Play as a guest"}
            </button>
            <button className="btn-ink" onClick={() => { sfx.tap(); setDialog("register"); }}>Create an account</button>
            <button className="btn-ghost" onClick={() => { sfx.tap(); setDialog("login"); }}>Log in</button>
          </motion.div>
          <p className="mt-4 font-serif text-sm italic text-ink-soft">Guest progress is saved on this device. You can turn it into an account later.</p>
        </div>

        <motion.div className="relative -mx-5 lg:mx-0" aria-hidden
          initial={{ opacity: 0, rotate: -4, scale: 0.94 }} animate={{ opacity: 1, rotate: -1.5, scale: 1 }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}>
          <div className="vellum-card ink-frame pointer-events-none rounded-sm p-3 sm:p-5">
            <QuestMap map={PREVIEW} selected={null} onSelect={() => {}} preview />
          </div>
        </motion.div>
      </div>

      <AnimatePresence>{dialog && <AuthDialog mode={dialog} onMode={setDialog} onClose={() => setDialog(null)} />}</AnimatePresence>
    </div>
  );
}

function AuthDialog({ mode, onMode, onClose }: { mode: "login" | "register"; onMode: (m: "login" | "register") => void; onClose: () => void }) {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const nav = useNavigate();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = mode === "login" ? { email: form.email, password: form.password } : form;
      const r = await api.post<{ player: Player }>(`/auth/${mode}`, body);
      sfx.stamp();
      qc.setQueryData(["me"], r.player);
      nav(mode === "register" ? "/setup" : "/log");
    } catch (err) {
      const msg = err instanceof ApiError
        ? ((err.data as { issues?: { message: string }[] })?.issues?.[0]?.message ?? err.message)
        : "Couldn't reach the server. Check that it's running.";
      setError(msg);
      sfx.miss();
    } finally {
      setBusy(false);
    }
  };

  const field = "mt-1 w-full rounded-md border-2 border-ink/50 bg-vellum-light px-3 py-2.5 font-serif text-lg text-ink outline-none focus:border-ink focus:ring-2 focus:ring-gilt";
  return (
    <motion.div className="fixed inset-0 z-50 grid place-items-center bg-night/60 p-4 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.form onSubmit={submit} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="auth-title"
        className="vellum-card ink-frame w-full max-w-md rounded-sm p-8"
        initial={{ y: 30, scale: 0.96, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 26 }}>
        <h2 id="auth-title" className="font-display text-3xl font-black text-ink">{mode === "login" ? "Welcome back" : "Create your hero"}</h2>
        <div className="mt-6 space-y-4">
          {mode === "register" && (
            <label className="block font-semibold text-ink">Hero name
              <input className={field} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={40} autoFocus />
            </label>
          )}
          <label className="block font-semibold text-ink">Email
            <input className={field} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required autoFocus={mode === "login"} autoComplete="email" />
          </label>
          <label className="block font-semibold text-ink">Password
            <input className={field} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={mode === "register" ? 8 : 1}
              autoComplete={mode === "login" ? "current-password" : "new-password"} />
            {mode === "register" && <span className="mt-1 block text-sm font-normal italic text-ink-soft">At least 8 characters.</span>}
          </label>
        </div>
        <AnimatePresence>
          {error && <motion.p className="mt-4 rounded bg-wax/10 px-3 py-2 font-serif text-wax" initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: [6, -4, 0] }} role="alert">{error}</motion.p>}
        </AnimatePresence>
        <div className="mt-7 flex items-center justify-between gap-3">
          <button type="button" className="btn-ghost" onClick={() => { setError(null); onMode(mode === "login" ? "register" : "login"); }}>
            {mode === "login" ? "New here? Create an account" : "Have an account? Log in"}
          </button>
          <button className="btn-ink btn-wax" disabled={busy}>{busy ? "One moment…" : mode === "login" ? "Log in" : "Create account"}</button>
        </div>
      </motion.form>
    </motion.div>
  );
}

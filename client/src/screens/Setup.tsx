import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { GiScrollUnfurled } from "react-icons/gi";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { useProviders, useRefreshProgress } from "../api/hooks";
import type { QuestMap } from "../api/types";
import { sfx } from "../lib/sfx";
import { useGame } from "../lib/store";

const inDays = (n: number) => {
  const d = new Date(Date.now() + n * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const FORGING = [
  "Reading your notes", "Sorting topics into regions", "Naming the islands", "Hiding bosses in the forests",
  "Writing flashcards", "Sharpening quiz questions", "Inking the trail", "Raising the Exam Castle",
];

export function Setup() {
  const [subject, setSubject] = useState("");
  const [examDate, setExamDate] = useState(inDays(14));
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const nav = useNavigate();
  const refresh = useRefreshProgress();
  const toast = useGame((s) => s.toast);
  const { data: prov } = useProviders();

  const pickFile = (f: File | null) => {
    if (!f) { setFile(null); return; }
    const okType = f.type === "application/pdf" || f.type.startsWith("text/") || /\.(pdf|txt|md|markdown)$/i.test(f.name);
    if (!okType) { setError("Upload a PDF, .txt or .md file."); sfx.miss(); return; }
    if (f.size > 10 * 1024 * 1024) { setError("That file is over the 10 MB limit."); sfx.miss(); return; }
    setError(null);
    setFile(f);
  };

  const create = async (demo: boolean) => {
    setError(null);
    if (!demo && !notes.trim() && !file && !subject.trim()) {
      setError("Add your notes, upload a file, or at least name the subject.");
      sfx.miss();
      return;
    }
    setBusy(true);
    sfx.stamp();
    try {
      const fd = new FormData();
      fd.set("examDate", examDate);
      if (subject.trim()) fd.set("subject", subject.trim());
      if (demo) fd.set("demo", "true");
      else {
        if (notes.trim()) fd.set("notes", notes);
        if (file) fd.set("file", file);
      }
      const r = await api.form<{ provider: string; demo: boolean; fellBack: boolean; map: QuestMap }>("/quests", fd);
      if (r.demo && !demo) {
        const hasRealAi = (prov?.providers.length ?? 0) > 1;
        toast(hasRealAi
          ? "Demo mode is selected in Settings, so you got the Cell Biology demo quest."
          : "No AI key is set on the server yet, so you got the Cell Biology demo quest.", "info");
      } else if (r.fellBack) toast(`Your chosen AI was unavailable, so ${r.provider} drew the map.`, "info");
      sessionStorage.removeItem("sq.trailDrawn");
      await refresh();
      sfx.victory();
      nav("/map");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't reach the server. Check that it's running.");
      sfx.miss();
    } finally {
      setBusy(false);
    }
  };

  const field = "w-full rounded-md border-2 border-ink/45 bg-vellum-light/80 px-3 py-2.5 font-serif text-lg text-ink outline-none transition focus:border-ink focus:bg-vellum-light focus:ring-2 focus:ring-gilt";

  return (
    <div className="mx-auto max-w-3xl pb-10">
      <h1 className="font-display text-4xl font-black text-ink sm:text-5xl">Chart a new quest</h1>
      <p className="mt-3 max-w-xl font-serif text-lg text-ink-soft">
        Tell us what you're studying and when the exam is. Your notes become regions, topics, flashcards and boss fights.
      </p>

      <motion.form className="vellum-card ink-frame mt-8 rounded-sm p-6 sm:p-9" onSubmit={(e) => { e.preventDefault(); void create(false); }}
        initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <div className="grid gap-5 sm:grid-cols-[1fr_auto]">
          <label className="block font-semibold text-ink">Subject
            <input className={`${field} mt-1`} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Cell Biology" maxLength={80} />
          </label>
          <label className="block font-semibold text-ink">Exam date
            <input className={`${field} mt-1 pixel text-base!`} type="date" value={examDate} min={inDays(0)} onChange={(e) => setExamDate(e.target.value)} required />
          </label>
        </div>

        <label className="mt-6 block font-semibold text-ink">Your notes or syllabus
          <textarea className={`${field} mt-1 h-48 resize-y leading-relaxed scrollbar-thin`} value={notes} onChange={(e) => setNotes(e.target.value)}
            placeholder="Paste the topics, your class notes, or the exam specification." />
        </label>

        <div
          className={`mt-4 flex cursor-pointer items-center gap-4 rounded-md border-2 border-dashed px-4 py-4 transition ${drag ? "border-wax bg-wax/5" : "border-ink/40 hover:border-ink/70"}`}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) pickFile(f); }}
          role="button" tabIndex={0} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), fileRef.current?.click())}
          aria-label="Upload a PDF, .txt or .md file">
          <GiScrollUnfurled size={36} className="shrink-0 text-ink" aria-hidden />
          <div className="min-w-0 font-serif">
            {file ? (
              <p className="truncate text-ink"><span className="font-semibold">{file.name}</span> <button type="button" className="ml-2 text-wax underline" onClick={(e) => { e.stopPropagation(); setFile(null); }}>Remove</button></p>
            ) : (
              <p className="text-ink"><span className="font-semibold">Drop a PDF here</span> or click to choose one. Text and Markdown files work too.</p>
            )}
          </div>
          <input ref={fileRef} type="file" accept=".pdf,.txt,.md,.markdown,application/pdf,text/plain" hidden onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
        </div>

        <AnimatePresence>
          {error && <motion.p role="alert" className="mt-4 rounded bg-wax/10 px-3 py-2 font-serif text-wax" initial={{ opacity: 0 }} animate={{ opacity: 1, x: [8, -5, 0] }} exit={{ opacity: 0 }}>{error}</motion.p>}
        </AnimatePresence>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <button type="button" className="btn-ghost" onClick={() => void create(true)} disabled={busy}>Try the Cell Biology demo instead</button>
          <button className="btn-ink btn-wax text-lg!" disabled={busy}>Draw my map</button>
        </div>
      </motion.form>

      <AnimatePresence>{busy && <Forging />}</AnimatePresence>
    </div>
  );
}

/** Full-screen "the map is being drawn" moment while the AI works (can take a minute). */
function Forging() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % FORGING.length), 2200);
    return () => clearInterval(t);
  }, []);
  return (
    <motion.div className="fixed inset-0 z-50 grid place-items-center bg-night/85 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="status" aria-live="polite">
      <div className="flex flex-col items-center px-6 text-center">
        <svg viewBox="0 0 300 200" className="w-[min(80vw,420px)]" aria-hidden>
          <motion.path d="M60 120 C 40 80, 90 40, 140 60 S 230 50, 240 100 S 200 170, 140 160 S 70 160, 60 120 Z" fill="none" stroke="#E6D3A3" strokeWidth="3"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 3, repeat: Infinity, repeatType: "reverse", ease: "easeInOut" }} />
          <motion.path d="M90 130 Q 120 95 150 115 T 210 95" fill="none" stroke="#E2B340" strokeWidth="3" strokeDasharray="8 7"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2.4, repeat: Infinity, repeatType: "reverse", delay: 0.6 }} />
          {[[90, 130], [150, 115], [210, 95]].map(([x, y], k) => (
            <motion.circle key={k} cx={x} cy={y} r="8" fill="#9E2B25" stroke="#E6D3A3" strokeWidth="2"
              animate={{ scale: [0, 1.2, 1] }} transition={{ delay: 1 + k * 0.5, duration: 0.5, repeat: Infinity, repeatDelay: 2.6 }} style={{ transformOrigin: `${x}px ${y}px` }} />
          ))}
        </svg>
        <AnimatePresence mode="wait">
          <motion.p key={i} className="mt-4 font-serif text-2xl italic text-moon" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
            {FORGING[i]}…
          </motion.p>
        </AnimatePresence>
        <p className="mt-2 font-serif text-moon/60">This can take up to a minute with long notes.</p>
      </div>
    </motion.div>
  );
}

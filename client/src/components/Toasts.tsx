import { AnimatePresence, motion } from "motion/react";
import { useGame } from "../lib/store";

export function Toasts() {
  const toasts = useGame((s) => s.toasts);
  const dismiss = useGame((s) => s.dismissToast);
  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-[80] flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button key={t.id} onClick={() => dismiss(t.id)}
            initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className={`pointer-events-auto vellum-card rounded-md px-4 py-3 text-left font-serif text-[15px] text-ink ring-1 ${t.tone === "bad" ? "ring-wax" : t.tone === "good" ? "ring-verdigris" : "ring-ink/30"}`}>
            <span className={`mr-2 inline-block h-2 w-2 rounded-full align-middle ${t.tone === "bad" ? "bg-wax" : t.tone === "good" ? "bg-verdigris" : "bg-gilt"}`} />
            {t.text}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}

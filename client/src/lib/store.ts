import { create } from "zustand";
import type { Trophy } from "../api/types";

type Toast = { id: number; text: string; tone: "info" | "good" | "bad" };
type Celebration =
  | { id: number; kind: "level"; level: number; rank: string }
  | { id: number; kind: "trophy"; trophy: Trophy };

type Store = {
  toasts: Toast[];
  celebrations: Celebration[];
  toast: (text: string, tone?: Toast["tone"]) => void;
  dismissToast: (id: number) => void;
  celebrate: (c: Omit<Celebration, "id"> & Record<string, unknown>) => void;
  nextCelebration: () => void;
  /** Screen point of the node the player entered battle from (for the ink-flood transition). */
  inkOrigin: { x: number; y: number } | null;
  setInkOrigin: (p: { x: number; y: number } | null) => void;
  /** Calm mode: hide the quick-answer timer in battle (fast answers can still crit as a surprise). */
  calm: boolean;
  setCalm: (on: boolean) => void;
};

let seq = 1;
export const useGame = create<Store>((set) => ({
  toasts: [],
  celebrations: [],
  toast: (text, tone = "info") => {
    const id = seq++;
    set((s) => ({ toasts: [...s.toasts, { id, text, tone }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 4200);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  celebrate: (c) => set((s) => ({ celebrations: [...s.celebrations, { ...c, id: seq++ } as Celebration] })),
  nextCelebration: () => set((s) => ({ celebrations: s.celebrations.slice(1) })),
  inkOrigin: null,
  setInkOrigin: (p) => set({ inkOrigin: p }),
  calm: readCalm(),
  setCalm: (on) => { try { localStorage.setItem("sq.calm", on ? "on" : "off"); } catch { /* private mode */ } set({ calm: on }); },
}));

function readCalm() {
  try { return localStorage.getItem("sq.calm") === "on"; } catch { return false; }
}

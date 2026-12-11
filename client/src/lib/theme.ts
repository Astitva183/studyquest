import { flushSync } from "react-dom";
import { create } from "zustand";
import { sfx } from "./sfx";
import { prefersReducedMotion } from "./util";

export type Theme = "light" | "dark";
const KEY = "sq.theme";
const META = { light: "#E6D3A3", dark: "#060B1F" } as const;

/** The theme index.html already applied before React loaded (so there's no flash on reload). */
const initial = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

function apply(t: Theme) {
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", META[t]);
  try { localStorage.setItem(KEY, t); } catch { /* private mode: theme just won't persist */ }
}

type Pop = { id: number; x: number; y: number; to: Theme };
type ThemeStore = {
  theme: Theme;
  pop: Pop | null;
  /** Switch themes with the burst-out animation, starting from the screen point `at` (the toggle). */
  toggle: (at: { x: number; y: number }) => void;
  clearPop: (id: number) => void;
};

let seq = 1;
export const useTheme = create<ThemeStore>((set, get) => ({
  theme: initial(),
  pop: null,
  clearPop: (id) => { if (get().pop?.id === id) set({ pop: null }); },
  toggle: ({ x, y }) => {
    const to: Theme = get().theme === "dark" ? "light" : "dark";
    const switchNow = () => flushSync(() => { apply(to); set({ theme: to, pop: prefersReducedMotion() ? null : { id: seq++, x, y, to } }); });
    to === "dark" ? sfx.themeDark() : sfx.themeLight();

    const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
    if (!doc.startViewTransition || prefersReducedMotion()) { switchNow(); return; }

    // The new theme grows out of the toggle as a circle, over the old one.
    const vt = doc.startViewTransition(switchNow);
    vt.ready.then(() => {
      const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r * 0.18}px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`], offset: [0, 0.28, 1] },
        { duration: 760, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    }).catch(() => { /* transition skipped; the theme is already applied */ });
  },
}));

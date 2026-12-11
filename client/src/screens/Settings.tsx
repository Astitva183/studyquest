import { useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { useLogout, useMe, useProviders } from "../api/hooks";
import type { Player } from "../api/types";
import { sfx } from "../lib/sfx";
import { useGame } from "../lib/store";

const PROVIDER_NOTE: Record<string, string> = {
  claude: "Anthropic's Claude. Careful, step-by-step hints.",
  gemini: "Google's Gemini. Fast quest building.",
  deepseek: "DeepSeek. A low-cost option.",
  demo: "No AI. Built-in Cell Biology content and simple rule-based hints.",
};

export function Settings() {
  const { data: me } = useMe();
  const { data: prov } = useProviders();
  const qc = useQueryClient();
  const toast = useGame((s) => s.toast);
  const logout = useLogout();
  const nav = useNavigate();
  const [name, setName] = useState(me?.name ?? "");
  const [claim, setClaim] = useState({ email: "", password: "" });
  useEffect(() => { if (me?.name) setName(me.name); }, [me?.name]);
  if (!me) return null;

  const save = async (body: Record<string, unknown>, msg: string) => {
    try {
      const r = await api.patch<{ player: Player }>("/settings", body);
      qc.setQueryData(["me"], r.player);
      void qc.invalidateQueries({ queryKey: ["providers"] });
      toast(msg, "good");
      sfx.coin();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Couldn't save.", "bad");
    }
  };
  const doClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const r = await api.post<{ player: Player }>("/auth/claim", claim);
      qc.setQueryData(["me"], r.player);
      toast("Account created. Your progress is saved to it.", "good");
      sfx.stamp();
    } catch (err) {
      toast(err instanceof ApiError ? ((err.data as { issues?: { message: string }[] })?.issues?.[0]?.message ?? err.message) : "Couldn't create the account.", "bad");
    }
  };

  const selected = prov?.selected ?? prov?.providers.find((p) => p.name !== "demo")?.name ?? "demo";
  const field = "mt-1 w-full rounded-md border-2 border-ink/45 bg-vellum-light px-3 py-2 font-serif text-lg text-ink outline-none focus:border-ink focus:ring-2 focus:ring-gilt";

  return (
    <div className="mx-auto max-w-3xl space-y-8 pb-10">
      <h1 className="font-display text-4xl font-black text-ink sm:text-5xl">Settings</h1>

      <section className="vellum-card ink-frame rounded-sm p-6 sm:p-8" aria-labelledby="ai-h">
        <h2 id="ai-h" className="font-display text-2xl font-black text-ink">AI co-pilot</h2>
        <p className="mt-1 font-serif text-ink-soft">Builds your quests from notes and writes your hints. If the one you pick is down, the next available one takes over.</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="AI co-pilot">
          {(prov?.providers ?? []).map((p) => {
            const on = selected === p.name;
            return (
              <motion.button key={p.name} role="radio" aria-checked={on} whileTap={{ scale: 0.98 }}
                className={`rounded-md border-2 p-4 text-left transition ${on ? "border-wax bg-wax/[0.06]" : "border-ink/25 hover:border-ink/60"}`}
                onClick={() => save({ aiProvider: p.name }, `${p.label} is now your co-pilot.`)}>
                <span className="flex items-center gap-2 font-serif text-lg font-semibold text-ink">
                  <span className={`h-3.5 w-3.5 rounded-full ring-2 ring-ink ${on ? "bg-wax" : "bg-transparent"}`} />{p.label}
                </span>
                <span className="mt-1 block font-serif text-sm text-ink-soft">{PROVIDER_NOTE[p.name]}</span>
              </motion.button>
            );
          })}
        </div>
        {prov && prov.providers.length === 1 && (
          <p className="mt-4 font-serif text-sm italic text-ink-soft">To turn on Claude, Gemini or DeepSeek, add its API key to <code className="font-semibold not-italic text-ink">server/.env</code> and restart the server.</p>
        )}
      </section>

      <BattleSettings />

      <section className="vellum-card ink-frame rounded-sm p-6 sm:p-8" aria-labelledby="hero-h">
        <h2 id="hero-h" className="font-display text-2xl font-black text-ink">Your hero</h2>
        <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) { toast("Enter a hero name first.", "bad"); sfx.miss(); return; }
          void save({ name: name.trim() }, "Name saved.");
        }}>
          <label className="min-w-[14rem] flex-1 font-semibold text-ink">Hero name<input className={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required /></label>
          <button className="btn-ink">Save name</button>
        </form>
        {me.isGuest && (
          <form className="mt-8 border-t border-ink/20 pt-6" onSubmit={doClaim}>
            <h3 className="font-serif text-lg font-semibold text-ink">Keep your progress</h3>
            <p className="font-serif text-ink-soft">You're playing as a guest. Add an email and password to keep this save and log in from anywhere.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="font-semibold text-ink">Email<input className={field} type="email" required value={claim.email} onChange={(e) => setClaim({ ...claim, email: e.target.value })} autoComplete="email" /></label>
              <label className="font-semibold text-ink">Password<input className={field} type="password" required minLength={8} value={claim.password} onChange={(e) => setClaim({ ...claim, password: e.target.value })} autoComplete="new-password" /></label>
            </div>
            <button className="btn-ink btn-wax mt-4">Create my account</button>
          </form>
        )}
      </section>

      <section className="flex flex-wrap gap-3">
        <Link to="/setup" className="btn-ink">Start a new quest</Link>
        <button className="btn-ghost" onClick={async () => {
          try { await logout.mutateAsync(); nav("/"); }
          catch (e) { toast(e instanceof ApiError ? e.message : "Couldn't log out.", "bad"); }
        }}>Log out</button>
      </section>
    </div>
  );
}

function BattleSettings() {
  const calm = useGame((s) => s.calm);
  const setCalm = useGame((s) => s.setCalm);
  return (
    <section className="vellum-card ink-frame rounded-sm p-6 sm:p-8" aria-labelledby="battle-h">
      <h2 id="battle-h" className="font-display text-2xl font-black text-ink">Battles</h2>
      <label className="mt-4 flex cursor-pointer items-start gap-4">
        <input type="checkbox" className="mt-1.5 h-5 w-5 shrink-0 accent-[var(--color-verdigris)]" checked={calm}
          onChange={(e) => { setCalm(e.target.checked); sfx.tap(); }} />
        <span>
          <span className="block font-serif text-lg font-semibold text-ink">Calm mode</span>
          <span className="block font-serif text-ink-soft">Hide the quick-answer timer, so you can take your time on every question. Fast answers can still land a critical hit as a surprise.</span>
        </span>
      </label>
    </section>
  );
}

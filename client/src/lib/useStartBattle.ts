import type { BattleKind } from "@sq/shared";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { Battle } from "../api/types";
import { sfx } from "./sfx";
import { useGame } from "./store";

/** Start a fight and dive into it with the ink-flood transition from where the player clicked. */
export function useStartBattle() {
  const nav = useNavigate();
  const toast = useGame((s) => s.toast);
  const setInkOrigin = useGame((s) => s.setInkOrigin);
  const [busy, setBusy] = useState(false);

  const start = async (kind: BattleKind, topicId: number | undefined, at?: { x: number; y: number }) => {
    if (busy) return;
    setBusy(true);
    try {
      const b = await api.post<Battle>("/battles", { kind, topicId });
      setInkOrigin(at ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 });
      sfx.stamp();
      nav(`/battle/${b.id}`);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Couldn't start the battle.", "bad");
      sfx.miss();
    } finally {
      setBusy(false);
    }
  };
  return { start, busy };
}

export const clickPoint = (e: React.MouseEvent) => ({ x: e.clientX, y: e.clientY });

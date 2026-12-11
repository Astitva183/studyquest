import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, type PanInfo } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { GiCrossedSwords, GiMagicSwirl } from "react-icons/gi";
import { Link, useParams } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { useCards, useRefreshProgress } from "../api/hooks";
import type { Card, CardsResponse } from "../api/types";
import { CardPicture, PictureCredit, usePreloadPictures } from "../components/CardPicture";
import { Quill } from "../components/Quill";
import { clickPoint, useStartBattle } from "../lib/useStartBattle";
import { sfx } from "../lib/sfx";
import { useGame } from "../lib/store";

export function Flashcards() {
  const topicId = Number(useParams().topicId);
  const validId = Number.isInteger(topicId) && topicId > 0;
  const { data, error, isLoading } = useCards(validId ? topicId : 0);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [dir, setDir] = useState(1);
  const [floats, setFloats] = useState<{ id: number; xp: number }[]>([]);
  const floatSeq = useRef(1);
  const seenPending = useRef(new Set<number>());
  const qc = useQueryClient();
  const refresh = useRefreshProgress();
  const toast = useGame((s) => s.toast);
  const celebrate = useGame((s) => s.celebrate);
  const { start, busy } = useStartBattle();

  const cards = data?.cards ?? [];
  const card = cards[i];
  const finished = i >= cards.length && cards.length > 0;
  usePreloadPictures(cards, i + 1);

  const go = useCallback((delta: number) => {
    setDir(delta);
    setFlipped(false);
    setI((n) => Math.max(0, Math.min(cards.length, n + delta)));
    sfx.tap();
  }, [cards.length]);

  const flip = useCallback(async () => {
    if (!card) return;
    sfx.flip();
    setFlipped((f) => !f);
    if (!card.seenAt && !seenPending.current.has(card.id)) {
      seenPending.current.add(card.id);
      try {
        const r = await api.post<{ card: Card; xpGained: number; levelUp?: { from: number; to: number; rank: string } | null }>(`/cards/${card.id}/seen`);
        qc.setQueryData<CardsResponse>(["cards", topicId], (d) => d && { ...d, cards: d.cards.map((c) => (c.id === card.id ? r.card : c)) });
        if (r.xpGained > 0) {
          sfx.coin();
          setFloats((f) => [...f, { id: floatSeq.current++, xp: r.xpGained }]);
          if (r.levelUp) celebrate({ kind: "level", level: r.levelUp.to, rank: r.levelUp.rank });
          void refresh();
        }
      } catch { /* XP for cards is a bonus; never block studying */ } finally {
        seenPending.current.delete(card.id);
      }
    }
  }, [card, qc, topicId, refresh, celebrate]);

  const toggleTough = useCallback(async () => {
    if (!card) return;
    sfx.stamp();
    try {
      const r = await api.post<{ card: Card }>(`/cards/${card.id}/tough`, { tough: !card.tough });
      qc.setQueryData<CardsResponse>(["cards", topicId], (d) => d && { ...d, cards: d.cards.map((c) => (c.id === card.id ? r.card : c)) });
      if (r.card.tough) toast("Marked as tough. Questions about it will come up more in battle.", "info");
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Couldn't save that.", "bad");
    }
  }, [card, qc, topicId, toast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement;
      if (target.closest("input,textarea")) return;
      if (e.key === "ArrowRight") { if (!finished) go(1); }
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key.toLowerCase() === "t") { if (!finished) void toggleTough(); }
      else if (e.key === " " || e.key === "Enter") {
        if (target.closest("button,a") && !target.closest("[data-card-flip]")) return;
        if (!finished) { e.preventDefault(); void flip(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flip, go, toggleTough, finished]);

  if (!validId || error) return <p className="py-16 text-center font-serif text-lg text-wax">{error instanceof ApiError ? error.message : "Couldn't load these cards."} <Link className="underline" to="/map">Back to the map</Link></p>;
  if (isLoading || !data) return <Quill label="Shuffling the deck" />;
  if (cards.length === 0) return <p className="py-16 text-center font-serif text-lg text-ink-soft">No flashcards for this topic yet. <Link className="underline text-ink" to="/map">Back to the map</Link></p>;

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -90) go(1);
    else if (info.offset.x > 90) go(-1);
  };
  const weak = data.topic.state === "weak";

  return (
    <div className="mx-auto max-w-3xl pb-10">
      <Link to="/map" className="btn-ghost -ml-3">← Back to the map</Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-black text-ink">{data.topic.name}</h1>
          {data.topic.summary && <p className="mt-1 max-w-xl font-serif text-lg italic text-ink-soft">{data.topic.summary}</p>}
        </div>
        <div className="flex gap-1.5" aria-label={`Card ${Math.min(i + 1, cards.length)} of ${cards.length}`}>
          {cards.map((c, k) => (
            <motion.span key={c.id} className={`block h-2.5 rounded-full ${k === i ? "w-7 bg-wax" : c.seenAt ? "w-2.5 bg-ink" : "w-2.5 bg-ink/25"}`} layout />
          ))}
        </div>
      </div>

      <div className="relative mt-8 h-[360px] [perspective:1400px] sm:h-[400px]">
        {/* the rest of the deck, peeking out behind */}
        {!finished && cards.slice(i + 1, i + 3).map((c, k) => (
          <div key={c.id} className="vellum-card absolute inset-x-6 inset-y-0 rounded-lg" aria-hidden
            style={{ transform: `translateY(${(k + 1) * 10}px) rotate(${k % 2 ? 2.5 : -2}deg) scale(${1 - (k + 1) * 0.03})`, zIndex: 1 - k }} />
        ))}
        <AnimatePresence mode="popLayout" custom={dir}>
          {card && (
            <motion.div key={card.id} className="absolute inset-x-6 inset-y-0 z-10 cursor-grab active:cursor-grabbing"
              custom={dir} drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.6} onDragEnd={onDragEnd}
              initial={{ x: dir * 260, opacity: 0, rotate: dir * 6 }} animate={{ x: 0, opacity: 1, rotate: 0 }}
              exit={{ x: -dir * 320, opacity: 0, rotate: -dir * 10, transition: { duration: 0.25 } }}
              transition={{ type: "spring", stiffness: 300, damping: 28 }}>
              <motion.button data-card-flip className="relative h-full w-full [transform-style:preserve-3d]" onClick={() => void flip()}
                animate={{ rotateY: flipped ? 180 : 0 }} transition={{ type: "spring", stiffness: 220, damping: 22 }}
                aria-label={flipped ? `Answer: ${card.back}. Press to see the front again.` : `${card.front}. Press to reveal the answer.`}>
                <Face>
                  <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center overflow-y-auto px-2 pb-6 scrollbar-thin">
                    <CardPicture card={card} />
                    <p className={`max-w-lg text-balance font-serif font-semibold leading-tight text-ink ${card.visual ? "mt-3 text-2xl sm:text-3xl" : "mt-4 text-3xl sm:text-4xl"}`}>{card.front}</p>
                  </div>
                  <p className="mt-2 shrink-0 font-serif text-sm italic text-ink-soft">Tap or press space to turn the card over</p>
                </Face>
                <Face back>
                  <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center overflow-y-auto px-2 pb-6 scrollbar-thin">
                    <p className="max-w-lg text-balance font-serif text-2xl leading-snug text-ink sm:text-[1.7rem]">{card.back}</p>
                  </div>
                  <p className="mt-2 shrink-0 font-serif text-sm italic text-ink-soft">{card.front}</p>
                </Face>
              </motion.button>
              {card.tough && (
                <motion.div className="pointer-events-none absolute -right-3 -top-4 rotate-12 rounded bg-wax px-3 py-1 font-display text-sm font-black text-moon-light shadow-md"
                  initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 500, damping: 15 }}>
                  Tough
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {floats.map((f) => (
            <motion.span key={f.id} className="pixel pointer-events-none absolute left-1/2 -top-10 z-20 -translate-x-1/2 text-2xl text-gilt-deep"
              initial={{ y: 0, opacity: 0, scale: 0.6 }} animate={{ y: -60, opacity: [0, 1, 1, 0], scale: 1.1 }}
              transition={{ duration: 1.3 }} onAnimationComplete={() => setFloats((fs) => fs.filter((x) => x.id !== f.id))}>
              +{f.xp} XP
            </motion.span>
          ))}
        </AnimatePresence>

        {finished && (
          <motion.div className="vellum-card ink-frame absolute inset-x-6 inset-y-0 z-10 flex flex-col items-center justify-center rounded-lg p-8 text-center"
            initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            <p className="font-display text-3xl font-black text-ink">Deck finished</p>
            <p className="mt-2 max-w-sm font-serif text-lg text-ink-soft">The boss of {data.topic.name} is waiting. Questions about cards you marked tough will come up first.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button className="btn-ghost" onClick={() => { setI(0); setFlipped(false); }}>Go through again</button>
              <button className="btn-ink btn-wax" disabled={busy} onClick={(e) => start(weak ? "redemption" : "boss", topicId, clickPoint(e))}>
                {weak ? <GiMagicSwirl aria-hidden /> : <GiCrossedSwords aria-hidden />} {weak ? "Start the redemption round" : "Fight the boss"}
              </button>
            </div>
          </motion.div>
        )}
      </div>

      {!finished && <div className="mt-6"><PictureCredit card={card} /></div>}
      {!finished && (
        <div className="mt-3 flex items-center justify-center gap-3">
          <button className="btn-ghost text-lg" onClick={() => go(-1)} disabled={i === 0} aria-label="Previous card">←</button>
          <button className="btn-ink" onClick={() => void flip()}>Turn over</button>
          <button className={`btn-ink ${card?.tough ? "btn-wax" : "btn-muted"}`} onClick={() => void toggleTough()} aria-pressed={card?.tough}>
            {card?.tough ? "Marked tough" : "Mark as tough"}
          </button>
          <button className="btn-ghost text-lg" onClick={() => go(1)} aria-label="Next card">→</button>
        </div>
      )}
      <p className="mt-4 text-center font-serif text-sm italic text-ink-soft">Swipe or use the arrow keys to move through the deck. Press T to mark a card as tough. Each new card is worth +2 XP.</p>
    </div>
  );
}

function Face({ children, back = false }: { children: React.ReactNode; back?: boolean }) {
  return (
    <div className={`vellum-card ink-frame absolute inset-0 flex flex-col items-center justify-between rounded-lg p-6 text-center [backface-visibility:hidden] sm:p-8 ${back ? "[transform:rotateY(180deg)]" : ""}`}>
      {children}
    </div>
  );
}

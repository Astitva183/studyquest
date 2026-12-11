import { useEffect, useState } from "react";
import type { Card, CardVisual } from "../api/types";

/** The picture as an <img> source. AI drawings go through a data URL: an image can't run scripts or load anything. */
export function pictureSrc(v: CardVisual) {
  return v.kind === "svg" ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(v.svg)}` : v.url;
}

/**
 * The visual cue on the front of a flashcard: a picture on a light plate (diagrams are drawn
 * for paper, so the plate stays light in both themes), or the emoji when there's no picture
 * or it fails to load.
 */
export function CardPicture({ card }: { card: Card }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [card.id]);
  const v = card.visual;

  if (!v || broken) return <span className="text-6xl sm:text-7xl" aria-hidden>{card.cue}</span>;
  const alt = v.kind === "svg" ? `Diagram of ${card.front}` : v.title ? `Picture: ${v.title}` : `Picture of ${card.front}`;
  return (
    <span className="relative block h-40 w-full max-w-sm rounded-md bg-[#fbf6e6] p-2 shadow-[inset_0_0_0_1px_rgb(30_35_64/.25),0_6px_16px_-8px_rgb(30_35_64/.5)] dark:bg-[#f1f3ff] dark:shadow-[0_0_0_1px_rgb(139_108_255/.6),0_0_22px_-4px_rgb(139_108_255/.55)] sm:h-52">
      <img src={pictureSrc(v)} alt={alt} draggable={false} referrerPolicy="no-referrer" decoding="async"
        className="h-full w-full object-contain" onError={() => setBroken(true)} />
      <span className="absolute -right-2 -top-3 rotate-12 text-3xl drop-shadow" aria-hidden>{card.cue}</span>
    </span>
  );
}

const SOURCE: Record<string, string> = { wikimedia: "Wikimedia Commons", unsplash: "Unsplash", pexels: "Pexels" };

/** Credit line for a found picture (the libraries' licenses ask for it). AI drawings need none. */
export function PictureCredit({ card }: { card: Card | undefined }) {
  const v = card?.visual;
  if (!v || v.kind !== "image") return <p className="h-5" aria-hidden />;
  return (
    <p className="h-5 truncate text-center font-serif text-xs italic text-ink-soft">
      {v.source === "wikimedia" ? "Diagram" : "Photo"}
      {v.author ? ` by ${v.author}` : ""}
      {v.license ? `, ${v.license}` : ""}, from{" "}
      <a className="underline decoration-dotted underline-offset-2 hover:text-ink" href={v.link} target="_blank" rel="noreferrer noopener">
        {SOURCE[v.source]}
      </a>
    </p>
  );
}

/** Warm the browser cache for the next few cards' pictures so they appear instantly. */
export function usePreloadPictures(cards: Card[], from: number) {
  useEffect(() => {
    for (const c of cards.slice(from, from + 3)) {
      if (c.visual?.kind === "image") { const img = new Image(); img.referrerPolicy = "no-referrer"; img.src = c.visual.url; }
    }
  }, [cards, from]);
}

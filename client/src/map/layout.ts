import type { MapTopic, MapWorld, QuestMap } from "../api/types";
import { rng } from "../lib/util";
import { Art, C, defs, smooth } from "./art";

export const W = 1600;
export const H = 1000;

export type Island = { world: MapWorld; cx: number; cy: number; rx: number; ry: number; pts: [number, number][]; path: string; labelY: number };
export type Node = { topic: MapTopic; world: MapWorld; x: number; y: number; index: number };
export type Layout = {
  islands: Island[];
  nodes: Node[];
  start: { x: number; y: number };
  castle: { x: number; y: number };
  trail: string;
  /** Trail from the start up to the last cleared node (drawn solid). */
  doneTrail: string;
  staticSvg: string;
  fogSvg: string;
};

function islandPts(cx: number, cy: number, rx: number, ry: number, seed: number, bumps = 28): [number, number][] {
  const r = rng(seed), ph = [r() * 6, r() * 6, r() * 6];
  const pts: [number, number][] = [];
  for (let i = 0; i < bumps; i++) {
    const a = (i / bumps) * Math.PI * 2;
    const m = 1 + 0.09 * Math.sin(3 * a + ph[0]) + 0.06 * Math.sin(5 * a + ph[1]) + 0.05 * Math.sin(9 * a + ph[2]) + (r() - 0.5) * 0.05;
    pts.push([cx + Math.cos(a) * rx * m, cy + Math.sin(a) * ry * m]);
  }
  return pts;
}

const BIOMES = new Set(["forest", "lake", "mountain", "plains", "swamp", "desert", "castle"]);
const landColor = (biome: string) => (BIOMES.has(biome) ? C.biome(biome) : C.sand);

/** Lay out the whole quest map deterministically from the quest data. */
export function layoutMap(map: QuestMap, uid: string): Layout {
  const seed = map.exam.id * 7919 + 13;
  const art = new Art(uid);
  const worlds = map.worlds;
  const n = Math.max(1, worlds.length);
  const left = 90, right = 1290;
  const slot = (right - left) / n;

  const islands: Island[] = worlds.map((w, i) => {
    const cx = left + slot * (i + 0.5);
    const cy = n === 1 ? 520 : i % 2 === 0 ? 590 : 400;
    const rx = Math.min(Math.max(slot * 0.5, 165), 300);
    const ry = Math.max(175, Math.min(rx * 0.9, 250));
    const pts = islandPts(cx, cy, rx, ry, seed + i * 101);
    return { world: w, cx, cy, rx, ry, pts, path: smooth(pts, true), labelY: cy - ry - 26 };
  });

  const nodes: Node[] = [];
  let index = 0;
  islands.forEach((isl, i) => {
    const k = isl.world.topics.length;
    const r = rng(seed + i * 17);
    const phase = r() * Math.PI;
    isl.world.topics.forEach((t, j) => {
      const tt = k === 1 ? 0.5 : j / (k - 1);
      const x = isl.cx - isl.rx * 0.68 + tt * isl.rx * 1.36;
      const stagger = k >= 5 ? 0.34 : 0.22;
      const y = isl.cy + (j % 2 === 0 ? 1 : -1) * isl.ry * stagger + Math.sin(tt * Math.PI + phase) * isl.ry * 0.1;
      nodes.push({ topic: t, world: isl.world, x, y, index: index++ });
    });
  });

  const start = { x: 70, y: 880 };
  const castle = { x: 1462, y: 330 };
  const trailPts: [number, number][] = [[start.x, start.y], ...nodes.map((nd) => [nd.x, nd.y] as [number, number]), [castle.x, castle.y + 10]];
  // Gentle sea-crossing waypoints between islands so the trail curves instead of cutting straight.
  const pathPts: [number, number][] = [];
  trailPts.forEach((p, i) => {
    if (i > 0) {
      const q = trailPts[i - 1];
      const dist = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (dist > 220) pathPts.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + (i % 2 ? 46 : -46)]);
    }
    pathPts.push(p);
  });
  const trail = smooth(pathPts);
  let lastCleared = -1;
  for (const nd of nodes) {
    if (!nd.topic.cleared) break;
    lastCleared = nd.index;
  }
  const doneIdx = lastCleared < 0 ? 0 : pathPts.findIndex((p) => p[0] === nodes[lastCleared].x && p[1] === nodes[lastCleared].y);
  const doneTrail = doneIdx > 0 ? smooth(pathPts.slice(0, doneIdx + 1)) : "";

  // ---------- static art ----------
  const r = rng(seed);
  const onLand = (x: number, y: number, pad = 1.12) =>
    islands.some((s) => ((x - s.cx) / (s.rx * pad)) ** 2 + ((y - s.cy) / (s.ry * pad)) ** 2 < 1)
    || ((x - castle.x) / 170) ** 2 + ((y - castle.y) / 150) ** 2 < 1;
  const nearNode = (x: number, y: number, d = 62) => nodes.some((nd) => Math.hypot(nd.x - x, nd.y - y) < d)
    || pathPts.some((p) => Math.hypot(p[0] - x, p[1] - y) < 30);

  let g = "";
  // sea: ripples around islands, scattered waves
  for (const isl of islands) {
    for (const k of [1.06, 1.12, 1.19]) {
      const d = smooth(isl.pts.map(([x, y]) => [isl.cx + (x - isl.cx) * k, isl.cy + (y - isl.cy) * k] as [number, number]), true);
      g += `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="1.1" opacity="${((1.27 - k) * 2).toFixed(2)}" ${k > 1.15 ? 'stroke-dasharray="4 10"' : ""}/>`;
    }
  }
  for (let i = 0; i < 70; i++) {
    const x = 30 + r() * (W - 60), y = 30 + r() * (H - 60);
    if (!onLand(x, y, 1.25) && !(x < 520 && y < 190)) g += art.wave(x, y);
  }
  if (n < 4) g += art.seaMonster(760, 920);

  // land
  for (const isl of islands) {
    const color = landColor(isl.world.biome);
    g += art.wash(isl.path, color, 0.8);
    const inner = smooth(isl.pts.map(([x, y]) => [isl.cx + (x - isl.cx) * 0.8, isl.cy + (y - isl.cy) * 0.8] as [number, number]), true);
    g += art.wash(inner, C.inner, 0.22);
    g += `<path d="${isl.path}" fill="none" stroke="${C.ink}" stroke-width="2.6" stroke-linejoin="round"/>`;
  }
  // castle island
  const cPts = islandPts(castle.x, castle.y + 10, 135, 110, seed + 999, 22);
  const cPath = smooth(cPts, true);
  g += art.wash(cPath, C.castleLand, 0.8) + `<path d="${cPath}" fill="none" stroke="${C.ink}" stroke-width="2.6"/>`;
  for (const k of [1.07, 1.14]) {
    g += `<path d="${smooth(cPts.map(([x, y]) => [castle.x + (x - castle.x) * k, castle.y + 10 + (y - castle.y - 10) * k] as [number, number]), true)}" fill="none" stroke="${C.ink}" stroke-width="1.1" opacity="${((1.27 - k) * 2).toFixed(2)}"/>`;
  }

  // biome features, sorted by y so nearer things overlap farther ones
  for (const [i, isl] of islands.entries()) {
    const rr = rng(seed + i * 53 + 7);
    const items: { y: number; svg: string }[] = [];
    const tries = Math.round((isl.rx * isl.ry) / 1800);
    const spot = () => {
      for (let t = 0; t < 30; t++) {
        const a = rr() * Math.PI * 2, d = Math.sqrt(rr()) * 0.78;
        const x = isl.cx + Math.cos(a) * isl.rx * d, y = isl.cy + Math.sin(a) * isl.ry * d;
        if (!nearNode(x, y)) return [x, y];
      }
      return null;
    };
    const biome = isl.world.biome;
    if (biome === "lake") {
      const p = spot();
      if (p) items.push({ y: p[1] - 30, svg: art.lake(p[0], p[1], 52, 30, islandPts(p[0], p[1], 52, 30, seed + i, 12)) });
    }
    for (let t = 0; t < tries; t++) {
      const p = spot();
      if (!p) continue;
      const [x, y] = p;
      const roll = rr();
      let svg = "";
      switch (biome) {
        case "forest": svg = art.tree(x, y, 0.85 + rr() * 0.4, roll > 0.45); break;
        case "mountain": svg = roll > 0.35 ? art.mountain(x, y, 70 + rr() * 40, 60 + rr() * 50, roll > 0.75) : art.tree(x, y, 0.8, true, C.moss); break;
        case "swamp": svg = roll > 0.5 ? art.reeds(x, y) : art.tree(x, y, 0.75, false, C.moss); break;
        case "desert": svg = roll > 0.2 ? art.hill(x, y, 70 + rr() * 40, 22 + rr() * 16, C.dune) : art.tree(x, y, 0.7, false, C.sage); break;
        case "castle": svg = roll > 0.8 ? art.castle(x, y, 0.28) : roll > 0.4 ? art.hill(x, y, 60 + rr() * 30, 24, C.sage) : art.tree(x, y, 0.8, true); break;
        case "plains": svg = roll > 0.55 ? art.hill(x, y, 60 + rr() * 40, 20 + rr() * 14) : art.tree(x, y, 0.8, false); break;
        case "lake": svg = art.tree(x, y, 0.8 + rr() * 0.3, roll > 0.5); break;
        default: svg = roll > 0.7 ? art.tree(x, y, 0.8, false) : roll > 0.45 ? art.hill(x, y, 54, 18, C.dune) : "";
      }
      if (svg) items.push({ y, svg });
    }
    items.sort((a, b) => a.y - b.y).forEach((it) => (g += it.svg));
  }

  g += art.castle(castle.x, castle.y + 40, 0.62);
  g += art.ship(start.x + 10, start.y - 8);
  g += art.compass(1480, 800, 62);

  // fog over locked regions
  let fog = "";
  for (const isl of islands) {
    if (isl.world.open) continue;
    fog += `<path d="${isl.path}" fill="${C.paper}" opacity="0.62"/><path d="${isl.path}" fill="url(#${uid}-hatch)"/>`;
  }

  return {
    islands, nodes, start, castle, trail, doneTrail,
    staticSvg: `<defs>${defs(uid, seed % 997)}</defs><g class="map-art"><g filter="url(#${uid}-ink)">${g}</g></g>`,
    fogSvg: fog,
  };
}

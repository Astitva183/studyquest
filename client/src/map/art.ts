/**
 * Hand-drawn map pieces as SVG strings: ink outlines with a wobble filter and watercolor washes.
 * Ported from the pitch deck's art generator (deck/art.js) so the app and the deck share one look.
 */
const v = (n: string) => `var(--map-${n})`;
/** Map palette as CSS variables (defined in styles.css), so the same SVG re-colors with the theme. */
export const C = {
  ink: v("ink"), label: v("label"), paper: v("paper"), sand: v("sand"), sage: v("sage"), wax: v("wax"),
  gilt: v("gilt"), sea: v("sea"), stone: v("stone"), dune: v("dune"), moss: v("moss"), verdigris: v("verdigris"),
  done: v("done"), check: v("check"), weak: v("weak"), review: v("review"), locked: v("locked"),
  inner: v("inner"), castleLand: v("castle-land"),
  biome: (b: string) => v(b),
};

const f = (n: number) => n.toFixed(1);

export function smooth(pts: [number, number][], closed = false) {
  if (pts.length < 2) return "";
  const n = pts.length;
  const P = (i: number) => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(p2[0])},${f(p2[1])}`;
  }
  return d + (closed ? " Z" : "");
}

/** Filters, unique per map instance via `id` prefix. */
export const defs = (id: string, seed: number) => `
  <filter id="${id}-ink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="${seed}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3" xChannelSelector="R" yChannelSelector="G"/></filter>
  <filter id="${id}-wc" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="3" seed="${seed + 3}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="16" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="1.4"/></filter>
  <filter id="${id}-wc2" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="${seed + 9}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="22" xChannelSelector="G" yChannelSelector="R" result="d"/><feGaussianBlur in="d" stdDeviation="2.5"/></filter>
  <pattern id="${id}-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><line x1="0" y1="0" x2="0" y2="10" stroke="${C.ink}" stroke-width="1.2" opacity="0.35"/></pattern>`;

export class Art {
  constructor(private id: string) {}

  wash(d: string, color: string, op = 0.55) {
    return `<path d="${d}" fill="${color}" opacity="${op}" filter="url(#${this.id}-wc)"/>`
      + `<path d="${d}" fill="${color}" opacity="${op * 0.45}" filter="url(#${this.id}-wc2)" transform="translate(4,3)"/>`;
  }

  mountain(x: number, y: number, w: number, h: number, snow = false) {
    let s = this.wash(`M${x - w / 2},${y} Q${x - w * 0.22},${y - h * 0.55} ${x},${y - h} Q${x + w * 0.2},${y - h * 0.5} ${x + w / 2},${y} Z`, C.stone, 0.35);
    s += `<path d="M${x - w / 2},${y} Q${x - w * 0.22},${y - h * 0.55} ${x},${y - h} Q${x + w * 0.2},${y - h * 0.5} ${x + w / 2},${y}" fill="none" stroke="${C.ink}" stroke-width="2.2" stroke-linejoin="round"/>`;
    for (let k = 1; k <= 4; k++) {
      const t = k / 5.2, sx = x + w * 0.5 * t * 0.75, sy = y - h + h * t * 0.95;
      s += `<path d="M${f(sx)},${f(sy)} l${f(-w * 0.07)},${f(h * 0.2)}" stroke="${C.ink}" stroke-width="1.4" opacity="0.75"/>`;
    }
    if (snow) s += `<path d="M${f(x - w * 0.12)},${f(y - h * 0.78)} L${x},${y - h} L${f(x + w * 0.1)},${f(y - h * 0.8)} l-6,6 l-5,-5 l-5,6 Z" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.2"/>`;
    return s;
  }

  tree(x: number, y: number, s: number, conifer: boolean, color = C.sage) {
    if (conifer) {
      return `<path d="M${x},${y} l0,${-6 * s}" stroke="${C.ink}" stroke-width="2"/>`
        + this.wash(`M${x - 13 * s},${y - 6 * s} L${x},${y - 34 * s} L${x + 13 * s},${y - 6 * s} Z`, color, 0.65)
        + `<path d="M${x - 13 * s},${y - 6 * s} L${x},${y - 34 * s} L${x + 13 * s},${y - 6 * s} Z M${x - 9 * s},${y - 18 * s} L${x + 9 * s},${y - 18 * s}" fill="none" stroke="${C.ink}" stroke-width="1.7" stroke-linejoin="round"/>`;
    }
    return `<path d="M${x},${y} l0,${-12 * s}" stroke="${C.ink}" stroke-width="2"/>`
      + this.wash(`M${x - 13 * s},${y - 24 * s} a${13 * s},${13 * s} 0 1,0 ${26 * s},0 a${13 * s},${13 * s} 0 1,0 ${-26 * s},0`, color, 0.65)
      + `<circle cx="${x}" cy="${y - 24 * s}" r="${13 * s}" fill="none" stroke="${C.ink}" stroke-width="1.7"/>`;
  }

  hill(x: number, y: number, w: number, h: number, color = C.sage) {
    let s = this.wash(`M${x - w / 2},${y} Q${x},${y - h * 1.6} ${x + w / 2},${y} Z`, color, 0.35);
    s += `<path d="M${x - w / 2},${y} Q${x},${y - h * 1.6} ${x + w / 2},${y}" fill="none" stroke="${C.ink}" stroke-width="2"/>`;
    for (let k = 0; k < 3; k++) s += `<path d="M${f(x + w * (0.08 + k * 0.1))},${f(y - h * (0.55 - k * 0.12))} l${f(-w * 0.04)},${f(h * 0.25)}" stroke="${C.ink}" stroke-width="1.3" opacity="0.65"/>`;
    return s;
  }

  reeds(x: number, y: number) {
    let s = "";
    for (let i = -2; i <= 2; i++) s += `<path d="M${x + i * 4},${y} q${i},-10 ${i * 2},-${18 + Math.abs(i) * -3}" stroke="${C.ink}" stroke-width="1.5" fill="none"/>`;
    return s + `<ellipse cx="${x}" cy="${y - 20}" rx="2.5" ry="6" fill="${C.ink}"/>`;
  }

  lake(cx: number, cy: number, rx: number, ry: number, pts: [number, number][]) {
    const d = smooth(pts, true);
    return this.wash(d, C.sea, 0.85) + `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="1.8"/>`
      + `<path d="M${cx - rx * 0.5},${cy} q7,-5 14,0 t14,0 M${cx + rx * 0.05},${cy + ry * 0.35} q7,-5 14,0" fill="none" stroke="${C.ink}" stroke-width="1.3" opacity="0.6"/>`;
  }

  castle(cx: number, by: number, sc = 1) {
    const S = (v: number) => v * sc;
    const tower = (x: number, w: number, h: number) =>
      `<rect x="${x - w / 2}" y="${by - h}" width="${w}" height="${h}" fill="${C.paper}" stroke="${C.ink}" stroke-width="2.2"/>`
      + this.wash(`M${x - w / 2 - 4},${by - h} L${x},${by - h - w * 1.1} L${x + w / 2 + 4},${by - h} Z`, C.wax, 0.75)
      + `<path d="M${x - w / 2 - 4},${by - h} L${x},${by - h - w * 1.1} L${x + w / 2 + 4},${by - h} Z" fill="none" stroke="${C.ink}" stroke-width="2.2" stroke-linejoin="round"/>`
      + `<rect x="${x - S(4)}" y="${by - h + S(16)}" width="${S(8)}" height="${S(13)}" fill="${C.ink}"/>`;
    let s = `<rect x="${cx - S(85)}" y="${by - S(62)}" width="${S(170)}" height="${S(62)}" fill="${C.paper}" stroke="${C.ink}" stroke-width="2.2"/>`;
    for (let i = 0; i < 9; i++) s += `<rect x="${cx - S(85) + i * S(20)}" y="${by - S(72)}" width="${S(10)}" height="${S(10)}" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.8"/>`;
    s += tower(cx - S(85), S(38), S(110)) + tower(cx + S(85), S(38), S(110)) + tower(cx, S(52), S(150));
    s += `<path d="M${cx - S(16)},${by} l0,${-S(26)} a${S(16)},${S(16)} 0 0,1 ${S(32)},0 l0,${S(26)}" fill="${C.ink}"/>`;
    const top = by - S(150) - S(52) * 1.1;
    s += `<path d="M${cx},${top} l0,${-S(38)}" stroke="${C.ink}" stroke-width="2"/>`;
    s += this.wash(`M${cx},${top - S(38)} l${S(34)},${S(9)} l${-S(34)},${S(10)} Z`, C.gilt, 0.9);
    s += `<path d="M${cx},${top - S(38)} l${S(34)},${S(9)} l${-S(34)},${S(10)}" fill="none" stroke="${C.ink}" stroke-width="1.8"/>`;
    return s;
  }

  ship(x: number, y: number) {
    return this.wash(`M${x - 34},${y} Q${x},${y + 22} ${x + 38},${y} Z`, C.wax, 0.6)
      + `<path d="M${x - 34},${y} Q${x},${y + 22} ${x + 38},${y} Z" fill="none" stroke="${C.ink}" stroke-width="2"/>`
      + `<path d="M${x + 2},${y} l0,-58" stroke="${C.ink}" stroke-width="2"/>`
      + `<path d="M${x + 4},${y - 54} Q${x + 30},${y - 32} ${x + 4},${y - 8} Z" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.8"/>`
      + `<path d="M${x + 2},${y - 58} l-14,5 l14,4" fill="${C.gilt}" stroke="${C.ink}" stroke-width="1.2"/>`;
  }

  compass(cx: number, cy: number, r: number) {
    let s = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.ink}" stroke-width="${r / 40}"/>`
      + `<circle cx="${cx}" cy="${cy}" r="${r * 0.86}" fill="none" stroke="${C.ink}" stroke-width="${r / 90}"/>`;
    for (let a = 0; a < 360; a += 10) {
      const rad = (a * Math.PI) / 180, l = a % 90 === 0 ? 0.1 : 0.05;
      s += `<path d="M${f(cx + Math.sin(rad) * r * 0.86)},${f(cy - Math.cos(rad) * r * 0.86)} L${f(cx + Math.sin(rad) * r * (0.86 + l))},${f(cy - Math.cos(rad) * r * (0.86 + l))}" stroke="${C.ink}" stroke-width="${r / 110}"/>`;
    }
    const point = (ang: number, len: number, wid: number) => {
      const rad = (ang * Math.PI) / 180, tip = [cx + Math.sin(rad) * len, cy - Math.cos(rad) * len];
      const l = [cx + Math.sin(rad - Math.PI / 2) * wid, cy - Math.cos(rad - Math.PI / 2) * wid];
      const rr = [cx + Math.sin(rad + Math.PI / 2) * wid, cy - Math.cos(rad + Math.PI / 2) * wid];
      return `<path d="M${cx},${cy} L${f(l[0])},${f(l[1])} L${f(tip[0])},${f(tip[1])} Z" fill="${C.ink}" stroke="${C.ink}" stroke-width="${r / 100}" stroke-linejoin="round"/>`
        + `<path d="M${cx},${cy} L${f(rr[0])},${f(rr[1])} L${f(tip[0])},${f(tip[1])} Z" fill="${C.paper}" stroke="${C.ink}" stroke-width="${r / 100}" stroke-linejoin="round"/>`;
    };
    for (const a of [45, 135, 225, 315]) s += point(a, r * 0.62, r * 0.09);
    for (const a of [0, 90, 180, 270]) s += point(a, r, r * 0.13);
    s += `<circle cx="${cx}" cy="${cy}" r="${r * 0.06}" fill="${C.gilt}" stroke="${C.ink}" stroke-width="${r / 100}"/>`;
    s += `<text x="${cx}" y="${cy - r * 1.1}" font-family="Cinzel Decorative, serif" font-weight="700" font-size="${r * 0.28}" fill="${C.ink}" text-anchor="middle">N</text>`;
    return s;
  }

  wave(x: number, y: number) {
    return `<path d="M${f(x)},${f(y)} q7,-7 14,0 t14,0" fill="none" stroke="${C.ink}" stroke-width="1.5" opacity="0.5" stroke-linecap="round"/>`;
  }

  seaMonster(x: number, y: number) {
    return `<path d="M${x - 40},${y} q10,-26 22,0 q10,-30 24,0 q10,-22 22,0" fill="none" stroke="${C.ink}" stroke-width="2.2" stroke-linecap="round"/>`
      + this.wash(`M${x - 40},${y} q10,-26 22,0 q10,-30 24,0 q10,-22 22,0 Z`, C.verdigris, 0.35)
      + `<path d="M${x + 28},${y} q8,-14 18,-10 q-4,4 -2,8" fill="none" stroke="${C.ink}" stroke-width="2"/><circle cx="${x + 40}" cy="${y - 8}" r="1.8" fill="${C.ink}"/>`;
  }
}


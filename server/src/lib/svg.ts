/**
 * Accept an AI-drawn SVG only if it is a small, self-contained drawing.
 *
 * Two layers of safety: the client only ever shows these through <img src="data:image/svg+xml,…">
 * (browsers run no scripts and load nothing external inside an image), and here we refuse anything
 * that could script, link, embed or fetch, rather than trying to clean it. Returns null if rejected.
 */
export const SVG_MAX_CHARS = 6000;

const FORBIDDEN = [
  /<script/i, /<foreignobject/i, /<iframe/i, /<object/i, /<embed/i, /<image\b/i, /<use\b/i, /<a\b/i,
  /<style/i, /<!doctype/i, /<!entity/i, /<\?xml-stylesheet/i, /<animate/i, /<set\b/i, /<handler/i,
  /<feimage/i, /<audio/i, /<video/i, /<link\b/i, /<meta\b/i, /<base\b/i,
  /\son[a-z]+\s*=/i, // event handlers: onload=, onclick=…
  /(?:xlink:)?href\s*=/i, // no links or references to anything
  /javascript:/i, /data:/i, /url\s*\(/i, /@import/i, /&#/, // no encoded tricks, external resources or CSS urls
];

export function sanitizeSvg(input: string | null | undefined): string | null {
  if (!input) return null;
  let svg = input.trim();
  // Models sometimes wrap the drawing in a markdown fence.
  svg = svg.replace(/^```(?:svg|xml)?\s*/i, "").replace(/\s*```$/, "").trim();
  if (svg.length < 30 || svg.length > SVG_MAX_CHARS) return null;
  if (!/^<svg[\s>]/i.test(svg) || !/<\/svg>$/i.test(svg)) return null;
  if ((svg.match(/<svg[\s>]/gi) ?? []).length !== 1) return null; // one root, no nesting tricks
  if (FORBIDDEN.some((re) => re.test(svg))) return null;
  const open = svg.slice(0, svg.indexOf(">") + 1);
  if (!/viewBox\s*=\s*["'][\d.\s-]+["']/i.test(open)) return null; // must scale cleanly
  // An SVG shown as an image needs its namespace.
  if (!/xmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(open)) {
    svg = svg.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return svg;
}

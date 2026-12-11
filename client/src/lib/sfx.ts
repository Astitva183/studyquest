/**
 * Tiny synthesized sound kit (Web Audio). No audio files to ship.
 * Every sound is a few oscillators/noise bursts with short envelopes.
 */
let ctx: AudioContext | null = null;
let enabled = localStorage.getItem("sq.sound") !== "off";

export function setSoundEnabled(on: boolean) {
  enabled = on;
  localStorage.setItem("sq.sound", on ? "on" : "off");
}
export const soundEnabled = () => enabled;

function ac() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; at?: number; slide?: number } = {}) {
  const c = ac();
  const t = c.currentTime + (opts.at ?? 0);
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = opts.type ?? "triangle";
  o.frequency.setValueAtTime(freq, t);
  if (opts.slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * opts.slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(opts.vol ?? 0.18, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(dur: number, opts: { vol?: number; at?: number; freq?: number; q?: number } = {}) {
  const c = ac();
  const t = c.currentTime + (opts.at ?? 0);
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = opts.freq ?? 1200;
  f.Q.value = opts.q ?? 0.8;
  const g = c.createGain();
  g.gain.value = opts.vol ?? 0.25;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

const play = (fn: () => void) => () => { if (enabled) try { fn(); } catch { /* audio unavailable */ } };

export const sfx = {
  tap: play(() => tone(660, 0.06, { type: "square", vol: 0.05 })),
  flip: play(() => noise(0.16, { freq: 2400, vol: 0.18, q: 0.6 })),
  coin: play(() => { tone(988, 0.08, { type: "square", vol: 0.07 }); tone(1319, 0.22, { type: "square", vol: 0.07, at: 0.07 }); }),
  hit: play(() => { noise(0.12, { freq: 900, vol: 0.35 }); tone(180, 0.18, { type: "sawtooth", vol: 0.12, slide: 0.4 }); tone(880, 0.1, { type: "square", vol: 0.06, at: 0.02 }); }),
  crit: play(() => { noise(0.18, { freq: 700, vol: 0.4 }); tone(140, 0.3, { type: "sawtooth", vol: 0.15, slide: 0.35 }); [784, 988, 1319].forEach((f, i) => tone(f, 0.12, { type: "square", vol: 0.06, at: 0.03 + i * 0.05 })); }),
  miss: play(() => { tone(330, 0.35, { type: "sawtooth", vol: 0.08, slide: 0.5 }); noise(0.2, { freq: 300, vol: 0.15 }); }),
  stamp: play(() => { noise(0.09, { freq: 200, vol: 0.6, q: 0.5 }); tone(90, 0.25, { type: "sine", vol: 0.35, slide: 0.6 }); }),
  hint: play(() => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, { type: "sine", vol: 0.05, at: i * 0.06 }))),
  victory: play(() => {
    [523, 659, 784].forEach((f, i) => tone(f, 0.18, { type: "square", vol: 0.07, at: i * 0.11 }));
    [1047, 1319].forEach((f) => tone(f, 0.7, { type: "triangle", vol: 0.1, at: 0.36 }));
  }),
  /** Night falls: a descending sparkle, then a soft low swell. */
  themeDark: play(() => {
    [1568, 1319, 1047, 784].forEach((f, i) => tone(f, 0.16, { type: "square", vol: 0.05, at: i * 0.055 }));
    tone(196, 0.55, { type: "sine", vol: 0.16, at: 0.2, slide: 0.7 });
    noise(0.35, { freq: 3200, vol: 0.06, at: 0.05, q: 0.8 });
  }),
  /** Day breaks: a rising pop and a bright chime. */
  themeLight: play(() => {
    tone(220, 0.14, { type: "sine", vol: 0.2, slide: 2.6 });
    [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.18, { type: "triangle", vol: 0.07, at: 0.08 + i * 0.05 }));
  }),
  levelUp: play(() => {
    [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, { type: "square", vol: 0.06, at: i * 0.08 }));
    [784, 988, 1175, 1568].forEach((f) => tone(f, 1.1, { type: "triangle", vol: 0.06, at: 0.45 }));
  }),
  /** The boss lunges: a low growl and a slash. */
  bossStrike: play(() => { tone(110, 0.32, { type: "sawtooth", vol: 0.16, slide: 0.5 }); noise(0.22, { freq: 2600, vol: 0.3, q: 1.4, at: 0.06 }); }),
  heartBreak: play(() => { tone(523, 0.12, { type: "square", vol: 0.07 }); tone(311, 0.3, { type: "square", vol: 0.07, at: 0.1, slide: 0.6 }); }),
  shieldBlock: play(() => { noise(0.08, { freq: 4000, vol: 0.25, q: 2 }); [1175, 1568].forEach((f, i) => tone(f, 0.3, { type: "triangle", vol: 0.08, at: i * 0.04 })); }),
  enrage: play(() => {
    tone(70, 0.9, { type: "sawtooth", vol: 0.18, slide: 1.6 });
    noise(0.7, { freq: 180, vol: 0.35, q: 0.4 });
    [196, 185, 175].forEach((f, i) => tone(f, 0.22, { type: "square", vol: 0.05, at: 0.25 + i * 0.12 }));
  }),
  spell: play(() => { [659, 880, 1319, 1760].forEach((f, i) => tone(f, 0.22, { type: "sine", vol: 0.07, at: i * 0.045 })); noise(0.3, { freq: 5000, vol: 0.05 }); }),
  mana: play(() => tone(1760, 0.09, { type: "sine", vol: 0.05 })),
  fallen: play(() => [262, 233, 196, 147].forEach((f, i) => tone(f, 0.4, { type: "triangle", vol: 0.09, at: i * 0.18 }))),
  retreat: play(() => [392, 330, 262].forEach((f, i) => tone(f, 0.25, { type: "triangle", vol: 0.08, at: i * 0.14 }))),
};

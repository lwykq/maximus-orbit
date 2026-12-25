// Maximus himself: a small black hole that looks back at you. hole.js draws the light, and this file gives him moods and looks.
// His whole face is two narrow lights in the dark. How far they open, where they point and how bright they are says what he does.
// Every task he works on goes round him as a planet, and a reminder that is almost due as a moon.
// He only moves as much as his mood needs, and stops completely while hidden.
import { paintHole, SHADOW } from "/hole.js";

const TAU = Math.PI * 2;

/** Different ways to see him. They only change the light, he never wears anything. */
export const OUTFITS = { plain: "Eyes", bare: "No eyes", side: "Edge-on", above: "From above", embers: "Embers" };
const LOOKS = { bare: { lit: 0 }, side: { tilt: .055, up: .3 }, above: { tilt: .5, up: .06 }, embers: { glow: .5, lit: .75 } };
/** One colour per task, the same ones Orbit uses for projects. */
export const COLORS = ["#5b95ff", "#ff9a52", "#a975ff", "#2fd0b8", "#ff6b9b", "#82d95a", "#f0c541", "#7f86ff"];
export const colorOf = id => COLORS[Math.abs([...String(id)].reduce((sum, c) => Math.imul(sum ^ c.charCodeAt(0), 16777619), 2166136261)) % COLORS.length];

// fps = pictures a second, spin = how fast the gas turns, glow = how bright, roll = how he holds his head.
// wide and high = half the size of an eye, up = where it sits, lean = how much they point at something, lit = how bright, odd = one is narrower.
const REST = { spin: 1, glow: 1, roll: 0, tilt: .17, wide: .1, high: .024, up: .25, bend: 0, lean: .07, lit: 1, odd: 0 };
export const MOODS = {
  idle: { fps: 20 }, happy: { fps: 30, spin: 1.8, glow: 1.18, high: .032, lean: 0, lit: 1.3 }, thinking: { fps: 24, spin: 1.7, wide: .075, high: .02, up: .32 },
  working: { fps: 30, spin: 3.2, glow: 1.1, tilt: .19, wide: .115, high: .017, lean: .12, lit: 1.1 }, talking: { fps: 30, spin: 1.4, glow: 1.03 }, watching: { fps: 24, spin: 1.1, wide: .085, high: .036 },
  confused: { fps: 24, spin: .6, roll: .06, odd: .5 }, sleepy: { fps: 8, spin: .22, glow: .45, tilt: .13, high: .008, up: .2, lean: 0, lit: .35 }, waking: { fps: 30, spin: 1.6, glow: 1.05, high: .016 },
  alert: { fps: 30, spin: 2.4, glow: 1.22, high: .05, lit: 1.45 }, sad: { fps: 16, spin: .4, glow: .55, up: .19, lean: -.13, lit: .55 }, love: { fps: 30, spin: 1.4, glow: 1.08, high: .03, lean: 0, lit: 1.2 },
  cool: { fps: 20, spin: 1.2, high: .015 }, listening: { fps: 30, spin: 1.2, glow: 1.06, wide: .09, high: .042, lean: .03 },
};
const calm = matchMedia("(prefers-reduced-motion: reduce)");

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const mixed = (hex, to, amount) => { const a = rgb(hex), b = rgb(to); return `rgb(${a.map((v, i) => Math.round((v * (1 - amount) + b[i] * amount) * 255)).join(" ")})`; };

/** Where WebGL doesn't work: a flat ring that still looks like him. */
function plainHole(ctx, accent, glow, eyes, lit) {
  const g = ctx.createRadialGradient(0, 0, .95, 0, 0, 2.3);
  g.addColorStop(0, mixed(accent, "#ffffff", .7)); g.addColorStop(.12, accent); g.addColorStop(1, "transparent");
  ctx.globalAlpha = Math.min(1, glow); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 2.3, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
  ctx.fillStyle = mixed(accent, "#ffffff", .8); ctx.globalAlpha = Math.min(1, lit); for (const [x, y, w, h] of eyes) { ctx.beginPath(); ctx.ellipse(x, -y, w, h, 0, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1; ctx.strokeStyle = mixed(accent, "#ffffff", .45); ctx.lineWidth = .14; ctx.beginPath(); ctx.ellipse(0, .22, 2.2, .3, 0, .12, Math.PI - .12); ctx.stroke();
}

/** A small dark world. Only the edge that faces him is lit. */
function ball(ctx, x, y, r, color) {
  const far = Math.hypot(x, y) || 1, lx = -x / far, ly = -y / far;
  ctx.fillStyle = "#040405"; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(x - lx * r * .55, y - ly * r * .55, r * .82, x - lx * r * .3, y - ly * r * .3, r * 1.34);
  g.addColorStop(0, "transparent"); g.addColorStop(.45, mixed(color, "#000000", .55)); g.addColorStop(.8, mixed(color, "#ffffff", .35)); g.addColorStop(1, "#fff8ec");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

const ORBIT = { wide: 2.12, high: .62, lean: -.13 };
const onOrbit = (angle, k = 1) => { const x = Math.cos(angle) * ORBIT.wide * k, y = Math.sin(angle) * ORBIT.high * k; return [x * Math.cos(ORBIT.lean) - y * Math.sin(ORBIT.lean), x * Math.sin(ORBIT.lean) + y * Math.cos(ORBIT.lean)]; };

function around(ctx, face, front) {
  const { planets, moon, clock } = face;
  if (moon != null) {                                              // a dashed path, and the moon has gone round once when it's time
    const angle = -Math.PI / 2 + moon * TAU, half = Math.sin(angle) > 0;
    ctx.save(); ctx.lineWidth = .016; ctx.strokeStyle = "rgb(255 255 255 / .26)";
    ctx.beginPath(); ctx.ellipse(0, 0, ORBIT.wide * 1.1, ORBIT.high * 1.1, ORBIT.lean, front ? 0 : Math.PI, front ? Math.PI : TAU); ctx.stroke(); ctx.restore();
    if (half === front) { const [x, y] = onOrbit(angle, 1.1); ball(ctx, x, y, .1, "#c9ccd2"); }
  }
  [...planets.values()].forEach((p, i, all) => {
    const angle = clock * .9 + i * TAU / all.length + p.seed;
    if (p.gone == null && (Math.sin(angle) > 0) === front) {
      const [x, y] = onOrbit(angle), near = 1 + .28 * Math.sin(angle), k = Math.min(1, p.age * 2.2);
      ctx.save(); ctx.strokeStyle = p.color;                        // a thin tail of light along the way it came
      for (let n = 0; n < 34; n++) { const f = 1 - n / 34, [a, b] = onOrbit(angle - n * .024), [c, d] = onOrbit(angle - (n + 1.04) * .024); ctx.globalAlpha = .6 * f * f * k; ctx.lineWidth = .03 * near; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }
      ctx.restore(); ctx.save(); ball(ctx, x, y, .115 * near * k, p.color); ctx.restore();
    }
    if (p.gone != null && front) {                                 // done: it shoots off as a comet
      const f = p.gone, [x0, y0] = onOrbit(p.left ??= angle), out = f * f * 2.6, dx = x0 >= 0 ? 1 : -1, x = x0 + dx * out, y = y0 - out * .8;
      const g = ctx.createLinearGradient(x, y, x - dx * .9, y + .72); g.addColorStop(0, "#fff"); g.addColorStop(.25, p.color); g.addColorStop(1, "transparent");
      ctx.save(); ctx.globalAlpha = 1 - f; ctx.strokeStyle = g; ctx.lineWidth = .035; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - dx * .9, y + .72); ctx.stroke(); ctx.restore();
    }
  });
}

/** Both eyes for this moment, in sizes of the dark middle, and how bright they are. */
function eyes(face, blink, px) {
  const { mood, clock: t, look, now } = face;
  let dx = look[0], dy = -look[1], tall = 1, lit = now.lit;
  if (mood === "thinking") dx += .1 * Math.sin(t * 1.1);
  if (mood === "watching") dx += .11 * Math.sin(t * 1.5);
  if (mood === "working") dx += .07 * Math.sin(t * 3.2);                                  // going along the lines
  if (mood === "talking") { const v = voice(t); tall = .82 + .3 * v; lit *= .85 + .4 * v; }
  if (mood === "listening") lit *= 1 + .18 * Math.sin(t * 4);
  if (mood === "love") lit *= 1 + .25 * beat(t);
  if (mood === "waking") tall = 1 + .4 * Math.sin(t * 5);
  const big = 1 + .5 * Math.min(1, Math.max(0, (170 - px) / 120)), high = now.high * tall * (1 - .95 * blink) * big;   // small pictures need bigger eyes
  return [[-1, 1 - now.odd], [1, 1 + now.odd * .4]].map(([side, k]) => [side * .27 + dx, now.up + dy, now.wide * big, Math.max(.004, high * k), now.bend, side * now.lean]).concat([[Math.max(0, lit)]]);
}
const voice = t => Math.abs(Math.sin(t * 9) * Math.sin(t * 3.7 + 1));
const beat = t => { const f = t * 1.15 % 1; return Math.exp(-(((f - .12) / .07) ** 2)) + .6 * Math.exp(-(((f - .34) / .08) ** 2)); };

/** Light around him that belongs to a mood: waves that go out when he needs you, waves that come in when he listens, dust that falls in while he works. */
function extras(ctx, face) {
  const { mood, clock: t, accent } = face, bright = mixed(accent, "#ffffff", .45);
  ctx.save(); ctx.fillStyle = ctx.strokeStyle = bright; ctx.lineCap = "round"; ctx.shadowColor = accent; ctx.shadowBlur = .12 * face.unit;
  const wave = (r, alpha) => { ctx.globalAlpha = alpha; ctx.lineWidth = .028; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); };
  if (mood === "alert") for (let i = 0; i < 2; i++) { const f = (t * .7 + i / 2) % 1; wave(1.1 + f * 1.2, (1 - f) ** 1.5 * .85); }
  if (mood === "listening") for (let i = 0; i < 2; i++) { const f = 1 - (t * .5 + i / 2) % 1; wave(1.1 + f * .9, Math.sin(f * Math.PI) * .4); }
  if (mood === "working") for (let i = 0; i < 12; i++) { const f = 1 - (t * .55 + i / 12) % 1, a = i * 2.4 + (1 - f) * 4.5, r = 1.05 + f * 1.3; ctx.globalAlpha = Math.sin(f * Math.PI) * .9; ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r * .2 + .16, .012, 0, TAU); ctx.fill(); }
  ctx.restore();
}

export function draw(canvas, face, blink, px = Math.max(24, Math.round((canvas.clientWidth || 96) * Math.min(2, devicePixelRatio || 1)))) {
  if (canvas.width !== px) canvas.width = canvas.height = px;
  const ctx = canvas.getContext("2d"), unit = face.unit = px * SHADOW, { mood, clock: t, now } = face;
  const hop = .02 * Math.sin(t * 1.2), [one, two, [lit]] = eyes(face, blink, px);
  const glow = now.glow * (mood === "talking" ? .92 + .3 * voice(t) : mood === "love" ? 1 + .3 * beat(t) : 1), tint = rgb(face.accent);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, px, px);
  ctx.setTransform(unit, 0, 0, unit, px / 2, px / 2 + hop * unit);
  around(ctx, face, false);
  const hole = paintHole(px, { tint, time: face.gas, glow, tilt: now.tilt, roll: now.roll, night: face.night, eyes: [one, two], lit });
  if (hole) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, hop * unit); ctx.drawImage(hole, 0, 0); ctx.restore(); } else plainHole(ctx, face.accent, glow, [one, two], lit);
    extras(ctx, face); around(ctx, face, true);
}

// Keeps one or more canvases in step with the current mood.
export class Face {
  constructor() {
    Object.assign(this, { canvases: new Set(), shown: new WeakSet(), mood: "idle", base: "idle", outfit: "plain", accent: "#FF9A52", back: 0, frame: 0, last: 0, unit: 20, night: 1,
      clock: 0, gas: 40, now: { ...REST }, look: [0, 0], aim: [0, 0], nextLook: 2, blink: 0, nextBlink: 2.5, planets: new Map(), moon: null });
  }
  attach(canvas) { canvas.classList.add("face"); this.canvases.add(canvas); this.paint(); return canvas; }
  style(outfit, accent) { if (outfit !== this.outfit) { this.outfit = outfit; this.now = this.want(); } this.accent = accent; this.paint(); }
  // hold = ms before going back to the resting mood. 0 means this becomes the resting mood.
  feel(mood, hold = 0) {
    clearTimeout(this.back);
    if (!MOODS[mood]) mood = "idle";
    if (hold) this.back = setTimeout(() => this.feel(this.base), hold); else this.base = mood;
    this.mood = mood;
    this.run();
  }
  /** One planet for every task that runs. A task that is done flies off. */
  tasks(ids) {
    for (const id of ids) if (!this.planets.has(id) || this.planets.get(id).gone != null) this.planets.set(id, { color: colorOf(id), seed: this.planets.size * 1.3, age: 0 });
    for (const [id, p] of this.planets) if (!ids.has(id)) p.gone ??= 0;
  }
  lookAt(x, y) { this.aim = [x, y]; this.nextLook = this.clock + 1.2; }
  run() { cancelAnimationFrame(this.frame); this.last = 0; if (document.hidden) return this.paint(); this.frame = requestAnimationFrame(now => this.step(now)); }
  step(now) {
    const { fps } = MOODS[this.mood], wait = 1000 / (calm.matches ? 2 : this.planets.size ? Math.max(24, fps) : fps);
    if (!document.hidden) this.frame = requestAnimationFrame(next => this.step(next));
    if (this.last && now - this.last < wait - 4) return;
    const dt = this.last ? Math.min(.25, (now - this.last) / 1000) : .016;
    this.last = now; this.move(dt); this.paint();
  }
  /** What this mood and this look ask for together. */
  want() {
    const w = { ...REST, ...MOODS[this.mood] }, look = LOOKS[this.outfit] ?? {};
    for (const key in look) w[key] = key === "glow" || key === "lit" ? w[key] * look[key] : look[key];
    return w;
  }
  move(dt) {
    const want = this.want(), ease = 1 - Math.exp(-dt * 7), n = this.now;
    for (const key in REST) n[key] += (want[key] - n[key]) * ease;
    const t = this.clock += calm.matches ? 0 : dt;
    this.gas += dt * n.spin;
    for (const [id, p] of this.planets) { p.age += dt; if (p.gone != null && (p.gone += dt * 1.3) >= 1) this.planets.delete(id); }
    if (t > this.nextLook) { this.aim = Math.random() < .45 ? [0, 0] : [(Math.random() - .5) * .22, (Math.random() - .5) * .1]; this.nextLook = t + 1.5 + Math.random() * 3; }
    for (const i of [0, 1]) this.look[i] += (this.aim[i] - this.look[i]) * (1 - Math.exp(-dt * 11));
    if (t > this.nextBlink) { this.blink = 1; this.nextBlink = t + 2 + Math.random() * 4; }
    this.blink = Math.max(0, this.blink - dt * 6);
  }
  paint() {
    for (const c of this.canvases) {
      if (c.isConnected) this.shown.add(c);
      else if (this.shown.has(c)) { this.canvases.delete(c); continue; }   // it was on the page and has been removed
      draw(c, this, Math.sin(this.blink * Math.PI));
    }
  }
}

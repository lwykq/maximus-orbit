// Your chats with him as a galaxy, with him in the middle. New ones are close to him, old ones far out. Click a star to open it.
import { draw, colorOf } from "/face.js";

const TAU = Math.PI * 2, calm = matchMedia("(prefers-reduced-motion: reduce)");
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

const sprites = new Map();
function glow(color) {                                               // one soft dot per colour, painted once
  if (sprites.has(color)) return sprites.get(color);
  const c = document.createElement("canvas"), b = c.getContext("2d"), [r, g, l] = rgb(color); c.width = c.height = 64;
  const f = b.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, "#fff"); f.addColorStop(.1, "#fff"); f.addColorStop(.2, `rgb(${r} ${g} ${l} / .85)`); f.addColorStop(.45, `rgb(${r} ${g} ${l} / .22)`); f.addColorStop(1, `rgb(${r} ${g} ${l} / 0)`);
  b.fillStyle = f; b.fillRect(0, 0, 64, 64); sprites.set(color, c); return c;
}

/**
 * Draws on `canvas` until it leaves the page.
 * A star is { id, title, small, updated, size, kind, pinned }. `busy` says which ones he works on right now, `him` is his Face.
 */
export function galaxy(canvas, label, stars, { accent, busy, onOpen, him }) {
  const ctx = canvas.getContext("2d"), middle = document.createElement("canvas");
  let w = 0, h = 0, k = 1, turn = .6, tilt = 0, zoom = 1, over = null, held = null, moved = 0, last = 0, was = false, born = 0, spin = .035;
  const newest = [...stars].sort((a, b) => b.updated - a.updated);
  const place = newest.map((s, i) => {
    const f = Math.sqrt((i + .6) / (newest.length + .6)), arm = i % 2 * Math.PI, wobble = Math.sin(i * 12.9898) * 43758.5453 % 1;
    const far = .36 + .66 * f, angle = arm + far * 3.6 + wobble * .5;
    return { ...s, x: Math.cos(angle) * far, z: Math.sin(angle) * far, y: (wobble * 3.7 % 1) * .07 * (1.3 - far), color: s.kind === "claude" ? "#5b95ff" : colorOf(s.id), r: 11 + Math.min(12, Math.sqrt(s.size || 1) * 2.2) };
  });
  const dust = Array.from({ length: 2400 }, (_, i) => {
    const a = Math.sin(i * 78.233) * 43758.5453 % 1, b = Math.sin(i * 39.425) * 24634.6345 % 1, c = Math.sin(i * 11.135) * 9631.1 % 1;
    const far = .3 + .85 * Math.abs(a) ** .8, angle = i % 2 * Math.PI + far * 3.6 + b * Math.abs(b) * (1.15 - far * .25);
    if (i < 110) return { x: Math.cos(angle) * far, z: Math.sin(angle) * far, y: 0, r: 26 + Math.abs(c) * 34, light: .05 + Math.abs(b) * .05, far };   // clouds
    return { x: Math.cos(angle) * far, z: Math.sin(angle) * far, y: c * .05, r: 1.2 + Math.abs(c) ** 3 * 4, light: .16 + Math.abs(c) * .5, far };
  });

  const project = (p, size) => {
    const c = Math.cos(turn), s = Math.sin(turn), x = p.x * c - p.z * s, z = p.x * s + p.z * c, ct = Math.cos(tilt), st = Math.sin(tilt);
    const y = p.y * st - z * ct, deep = p.y * ct + z * st, near = 1 / (1 + deep * .28);   // deep > 0 is behind him
    return [w / 2 + x * size * near, h / 2 + y * size * near, near, deep];
  };

  function paint(now) {
    const size = Math.min(w * .5, h * .7) * zoom, open = Math.min(1, born), bloom = 1 - (1 - open) ** 3;
    ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, w, h); ctx.globalCompositeOperation = "lighter";
    const cloud = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, size * 1.05), [r, g, b] = rgb(accent);
    cloud.addColorStop(0, `rgb(${r} ${g} ${b} / .2)`); cloud.addColorStop(.35, `rgb(${r} ${g} ${b} / .06)`); cloud.addColorStop(1, "transparent"); ctx.fillStyle = cloud; ctx.globalAlpha = 1; ctx.fillRect(0, 0, w, h);
    const hole = size * .17, shown = [];
    const some = (list, front, draw) => { for (const p of list) { const at = project({ x: p.x * bloom, y: p.y, z: p.z * bloom }, size); if ((at[3] < 0) === front) draw(p, at); } };
    const speck = (p, [x, y, near]) => { ctx.globalAlpha = p.light * open; const s = p.r * near * Math.sqrt(size / 240); ctx.drawImage(glow(p.far < .62 ? accent : "#7f9be0"), x - s, y - s, s * 2, s * 2); };
    const star = (p, [x, y, near, deep]) => {
      const works = busy().has(p.id), hot = p === over, pulse = works ? 1.25 + .35 * Math.sin(now / 160) : 1, s = p.r * near * pulse * (hot ? 1.7 : 1) * Math.sqrt(zoom);
      shown.push({ p, x, y, s, hidden: deep > 0 && Math.hypot(x - w / 2, y - h / 2) < hole * .6 });
      ctx.globalAlpha = Math.min(1, (.62 + .38 * near + (hot ? .3 : 0)) * open); ctx.drawImage(glow(p.color), x - s, y - s, s * 2, s * 2);
      if (p.pinned || works || hot) { ctx.globalAlpha = .75 * open; ctx.strokeStyle = p.color; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, s * .95, s * .4, -.3, 0, TAU); ctx.stroke(); }
    };
    some(dust, false, speck); some(place, false, star);
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    const px = Math.round(Math.min(720, hole * 5 * k));
    if (px > 40) {
      const me = Object.assign(Object.create(him), { now: { ...him.now, tilt: Math.min(.5, Math.max(.12, 1.5 - tilt)) }, planets: new Map(), moon: null, night: .8 });
      draw(middle, me, Math.sin(him.blink * Math.PI), px); ctx.drawImage(middle, w / 2 - px / k / 2, h / 2 - px / k / 2, px / k, px / k);
    }
    ctx.globalCompositeOperation = "lighter"; some(dust, true, speck); some(place, true, star); ctx.globalCompositeOperation = "source-over";
    canvas.shown = shown;
    const at = over && shown.find(s => s.p === over);
    label.hidden = !at;
    if (at) { label.firstChild.textContent = over.title; label.lastChild.textContent = over.small; const half = label.offsetWidth / 2 + 6; label.style.translate = `${Math.max(half, Math.min(w - half, at.x)) - label.offsetWidth / 2}px ${at.y > h - 70 ? at.y - 58 : at.y + 16}px`; }
  }

  function tick(now) {
    if (!canvas.isConnected) { if (was) return; return void requestAnimationFrame(tick); }
    was = true;
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) { k = Math.min(2, devicePixelRatio || 1); w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * k; canvas.height = h * k; tilt ||= h > w ? .72 : 1.02; }
    if (!last || now - last > 30) {
      const dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now;
      born += calm.matches ? 1 : dt * .8; if (!held && !over && !calm.matches) turn += dt * spin;
      paint(now);
    }
    requestAnimationFrame(tick);
  }

  const find = e => { const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, near = 20; for (const s of canvas.shown || []) { const d = Math.hypot(s.x - x, s.y - y); if (!s.hidden && d < Math.max(near, s.s * .6) && (!best || d < best.d)) best = { p: s.p, d }; } return best?.p || null; };
  canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); held = [e.clientX, e.clientY, turn, tilt]; moved = 0; };
  canvas.onpointermove = e => {
    if (held) { const dx = e.clientX - held[0], dy = e.clientY - held[1]; moved = Math.max(moved, Math.hypot(dx, dy)); if (moved > 4) { over = null; turn = held[2] - dx * .008; tilt = Math.min(1.42, Math.max(.15, held[3] + dy * .006)); } return; }
    over = find(e); canvas.style.cursor = over ? "pointer" : "grab";
  };
  canvas.onpointerup = e => { const was = held; held = null; if (was && moved < 5) { const star = find(e); if (star) onOpen(star); } };
  canvas.onpointercancel = () => held = null;
  canvas.onpointerleave = () => { if (!held) over = null; };
  canvas.addEventListener("wheel", e => { e.preventDefault(); zoom = Math.min(3.2, Math.max(.6, zoom * Math.exp(-e.deltaY * .0012))); }, { passive: false });
  // With the keyboard: left and right go from star to star, enter opens it.
  canvas.onkeydown = e => { if (/^Arrow/.test(e.key)) { e.preventDefault(); const i = place.indexOf(over), step = /Right|Down/.test(e.key) ? 1 : -1; over = place[(i + step + place.length) % place.length] || null; canvas.setAttribute("aria-label", over ? `${over.title}, ${over.small}. Press enter to open it.` : "Your chats"); } if (e.key === "Enter" && over) onOpen(over); };
  requestAnimationFrame(tick);
  return canvas;
}

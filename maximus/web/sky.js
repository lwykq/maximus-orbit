// The night sky behind the chat: stars that twinkle a little, faint clouds in his colour, and now and then a shooting star.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const spread = seed => () => ((seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x6d2b79f5 | 0) >>> 0) / 4294967296;

/** Fills `canvas` for as long as it's on the page. */
export function sky(canvas, accent) {
  const ctx = canvas.getContext("2d"), back = document.createElement("canvas"); let stars = [], w = 0, h = 0, k = 1, fall = null, next = 5000 + Math.random() * 9000, was = false;

  function build() {
    k = Math.min(2, devicePixelRatio || 1); w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = back.width = Math.max(1, w * k); canvas.height = back.height = Math.max(1, h * k);
    const b = back.getContext("2d"), any = spread(77); b.scale(k, k);
    b.fillStyle = "#050507"; b.fillRect(0, 0, w, h);
    for (const [x, y, r, color, light] of [[.92, .02, .75, accent, .17], [.02, .62, .7, "#5b4bff", .1], [.85, .95, .6, "#1c8f9a", .08]]) {
      const g = b.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * Math.max(w, h * .7));
      g.addColorStop(0, color); g.addColorStop(1, "transparent"); b.globalAlpha = light; b.fillStyle = g; b.fillRect(0, 0, w, h);
    }
    stars = [];
    for (let i = 0; i < w * h / 1500; i++) {
      const s = { x: any() * w, y: any() * h, r: .35 + any() ** 4 * 1.15, light: .2 + any() * .6, at: any() * 7, warm: any() };
      if (i % 9 === 0) stars.push(s);                              // only these twinkle, the rest is painted once
      else { b.globalAlpha = s.light; b.fillStyle = s.warm > .8 ? "#ffd9b0" : s.warm < .2 ? "#bcd3ff" : "#fff"; b.beginPath(); b.arc(s.x, s.y, s.r, 0, 7); b.fill(); }
    }
  }

  function paint(now) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(back, 0, 0); ctx.scale(k, k);
    for (const s of stars) {
      const light = s.light * (.55 + .45 * Math.sin(now / 900 + s.at * 3));
      ctx.globalAlpha = light; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 1.15, 0, 7); ctx.fill();
      if (s.r > .9) { ctx.globalAlpha = light * .16; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 4, 0, 7); ctx.fill(); }
    }
    if (!fall && now > next) fall = { x: w * (.35 + Math.random() * .6), y: h * Math.random() * .4, at: now };
    if (fall) {
      const f = (now - fall.at) / 800, x = fall.x - f * 190, y = fall.y + f * 95;
      if (f >= 1) { fall = null; next = now + 14000 + Math.random() * 22000; }
      else { const g = ctx.createLinearGradient(x, y, x + 74, y - 37); g.addColorStop(0, "#fff"); g.addColorStop(1, "transparent"); ctx.globalAlpha = Math.sin(f * Math.PI) * .85; ctx.strokeStyle = g; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 74, y - 37); ctx.stroke(); }
    }
  }

  function tick() {
    if (!canvas.isConnected) { if (was) return; return void setTimeout(tick, 60); }
    was = true;
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) build();
    if (!document.hidden) paint(performance.now());
    if (!calm.matches || canvas.clientWidth !== w) setTimeout(() => requestAnimationFrame(tick), fall ? 16 : 80);   // slow is enough for twinkling
    else setTimeout(tick, 500);
  }
  tick();
  return canvas;
}

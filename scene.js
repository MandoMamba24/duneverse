// The desert at the top of each page. Scenery is painted once; only the sand is redrawn.
window.Scene = (() => {
"use strict";
const DAY = { sky: ["#f0a25a", "#f8c78c", "#fde6c6"], disc: "#fff2d4", glow: "255,226,168", far: ["#ecab6c", "#d0844b"], near: ["#e2964e", "#b96830"], ground: ["#df9449", "#be6827"], ripple: "110,48,14", print: "#783612", rim: "255,216,154", sand: "255,233,196", dust: "250,214,164", stars: 0 };
const NIGHT = { sky: ["#14111f", "#2a2138", "#5a3d48"], disc: "#f1e4cf", glow: "226,200,190", far: ["#5b434b", "#3c2d3a"], near: ["#4d3841", "#2d222e"], ground: ["#4a353b", "#271d27"], ripple: "12,8,14", print: "#171019", rim: "150,116,108", sand: "226,196,172", dust: "150,118,116", stars: 70 };
const still = matchMedia("(prefers-reduced-motion:reduce)");
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// Smooth value noise: gives the wind its gusts and wisps.
const lattice = Float32Array.from({ length: 4096 }, (_, i) => rnd(i + 5000));
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const at = (a, b) => lattice[((b & 63) << 6) | (a & 63)];
  const p = at(xi, yi), q = at(xi, yi + 1);
  return (p + (at(xi + 1, yi) - p) * u) * (1 - v) + (q + (at(xi + 1, yi + 1) - q) * u) * v;
}
const cubic = (a, b, c, d, t) => { const s = 1 - t; return s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d; };
let stop = () => {}, last = null;

function start(canvas, count, total) {
  stop(); last = [canvas, count, total];
  const trail = count != null, g = canvas.getContext("2d"), base = document.createElement("canvas");
  let w, h, dpr, P, Y, crests, grains, plumes, puff, raf = 0, on = true;

  function dune(b, peak, top, foot, spread, [lit, shade]) {
    const px = w * peak, py = Y(top), by = Y(foot), L = px - w * spread, R = px + w * spread * .85, d = by - py;
    const left = [[L, by], [L + (px - L) * .45, by - d * .15], [px - (px - L) * .25, py + d * .08], [px, py]];
    const right = [[px, py], [px + (R - px) * .3, py + d * .25], [px + (R - px) * .6, by - d * .1], [R, by]];
    const run = (c) => b.bezierCurveTo(...c[1], ...c[2], ...c[3]);
    const fill = b.createLinearGradient(0, py, 0, by); fill.addColorStop(0, lit); fill.addColorStop(1, shade);
    b.fillStyle = fill; b.beginPath(); b.moveTo(L, by); run(left); run(right); b.lineTo(R, h); b.lineTo(L, h); b.fill();
    b.fillStyle = shade; b.beginPath(); b.moveTo(px, py); run(right); b.lineTo(R, h); b.lineTo(px + w * .02, h);
    b.bezierCurveTo(px - w * .27 * spread, by + (h - by) * .2, px + w * .24 * spread, py + d * .55, px, py); b.fill();
    crests.push({ left, right, size: spread });
  }
  function scenery() {
    const b = base.getContext("2d"); base.width = canvas.width; base.height = canvas.height; b.setTransform(dpr, 0, 0, dpr, 0, 0);
    let s = b.createLinearGradient(0, 0, 0, Y(.66)); P.sky.forEach((c, i) => s.addColorStop(i / 2, c)); b.fillStyle = s; b.fillRect(0, 0, w, h);
    b.fillStyle = P.disc; for (let i = 0; i < P.stars; i++) { b.globalAlpha = .2 + rnd(i) * .6; b.fillRect(rnd(i + 100) * w, rnd(i + 200) * Y(.45), 1.3, 1.3); } b.globalAlpha = 1;
    const sx = w * (trail ? .2 : .84), sy = trail ? Y(.42) : Y(.4), r = trail ? Math.min(w, h) * .095 : 24;
    s = b.createRadialGradient(sx, sy, r * .6, sx, sy, r * 4.5); s.addColorStop(0, `rgba(${P.glow},${P.stars ? .35 : .9})`); s.addColorStop(1, `rgba(${P.glow},0)`); b.fillStyle = s; b.fillRect(0, 0, w, h);
    b.fillStyle = P.disc; b.beginPath(); b.arc(sx, sy, r, 0, 7); b.fill();
    crests = []; dune(b, .72, .44, .62, .55, P.far); dune(b, .2, .52, .7, .6, P.near);
    s = b.createLinearGradient(0, Y(.6), 0, h); s.addColorStop(0, P.ground[0]); s.addColorStop(1, P.ground[1]); b.fillStyle = s;
    b.beginPath(); b.moveTo(0, Y(.66)); b.bezierCurveTo(w * .3, Y(.58), w * .6, Y(.74), w, Y(.62)); b.lineTo(w, h); b.lineTo(0, h); b.fill();
    b.lineWidth = 1; for (let k = 0; k < 26; k++) { const v = .69 + Math.pow(k / 26, 1.35) * .32; b.strokeStyle = `rgba(${P.ripple},${.07 + k * .005})`; b.beginPath(); for (let x = 0; x <= w; x += 8) b.lineTo(x, Y(v) + (noise(x * .012, k * .7) - .5) * (6 + k * .5)); b.stroke(); }
    if (trail) prints(b);
  }
  function prints(b) {
    const at = (u) => [w * (.5 + Math.sin(u * 8.2 + 2.6) * .4 * (1 - u * .45)), Y(.965 - u * .27)], pts = [[...at(0), 0]]; let len = 0, j = 0;
    for (let k = 1; k <= 600; k++) { const p = at(k / 600), q = pts[k - 1]; len += Math.hypot(p[0] - q[0], (p[1] - q[1]) * 2) / (1 - k / 600 * .55); pts.push([...p, len]); }
    const S = Math.min(1.5, Math.max(.62, len / total / 17));
    for (let i = 0; i < count; i++) {
      while (j < 599 && pts[j][2] < len * (i + .5) / total) j++;
      const [x, y] = pts[j], n = pts[j + 1], f = Math.atan2(n[1] - y, n[0] - x), z = (1 - j / 600 * .55) * S, d = (i % 2 ? 1 : -1) * 5 * z;
      b.save(); b.translate(x - Math.sin(f) * d, y + Math.cos(f) * d * .8); b.rotate(f);
      b.fillStyle = `rgba(${P.rim},.55)`; b.beginPath(); b.ellipse(.6, 1.4 * z, 6 * z, 2.8 * z, 0, 0, 7); b.fill();
      b.fillStyle = P.print; b.beginPath(); b.ellipse(0, 0, 5.4 * z, 2.3 * z, 0, 0, 7); b.fill(); b.restore();
    }
  }
  function setup() {
    const r = canvas.getBoundingClientRect(); w = r.width; h = r.height; dpr = Math.min(devicePixelRatio || 1, 2);
    if (!w || !h) return false;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    P = document.documentElement.dataset.theme === "dark" ? NIGHT : DAY;
    const K = trail ? h : 200; Y = (v) => h - (1 - v) * K;
    scenery();
    const n = Math.round(Math.min(6500, (trail ? 9 : 5) * w + 900));
    grains = Array.from({ length: n }, (_, i) => { const d = Math.pow(rnd(i + 900), .8); return { x: rnd(i), d, y: .665 + d * .33, v: (55 + d * 130) * (.7 + rnd(i + 40) * .6), hop: rnd(i + 300), s: .42 + d * .38 + rnd(i + 70) * .22 }; });
    plumes = Array.from({ length: Math.round(Math.min(1800, w * 1.8 + 500)) }, (_, i) => ({ c: i % 2, u: .72 + rnd(i + 11) * .56, off: rnd(i + 21), life: 1.6 + rnd(i + 31) * 2.2, v: 26 + rnd(i + 41) * 46, up: rnd(i + 51), s: .45 + rnd(i + 61) * .4 }));
    puff = document.createElement("canvas"); puff.width = puff.height = 128; const b = puff.getContext("2d"), s = b.createRadialGradient(64, 64, 0, 64, 64, 64);
    s.addColorStop(0, `rgba(${P.dust},.5)`); s.addColorStop(.5, `rgba(${P.dust},.2)`); s.addColorStop(1, `rgba(${P.dust},0)`); b.fillStyle = s; b.fillRect(0, 0, 128, 128);
    return true;
  }
  function frame(t) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const gust = .45 + .55 * ease(.3, .72, noise(t * .16, 3.3)), bins = [[], [], [], [], [], []];
    const put = (x, y, sx, sy, a) => { const k = Math.min(5, Math.floor(a * 6)); if (k >= 0 && a > .04) bins[k].push(x, y, sx, sy); };
    // Low haze that thickens with each gust.
    for (let i = 0; i < 7; i++) { const span = w + 500, x = ((rnd(i + 8) * span + t * (26 + i * 5)) % span) - 250, W = 260 + rnd(i) * 260; g.globalAlpha = gust * (.16 + rnd(i + 3) * .2); g.drawImage(puff, x - W / 2, Y(.7 + rnd(i + 5) * .24) - 22, W, 44); }
    g.globalAlpha = 1;
    // Grains skimming the ground. The noise field gathers them into wisps that snake downwind.
    for (const p of grains) {
      const span = w + 60, x = ((p.x * span + t * p.v) % span) - 30, near = .5 + p.d;
      const wisp = ease(.46, .82, noise((x - t * 95 * near) * .0042 / near, p.y * 62 / near + Math.sin(x * .007 + t * .4) * 1.1 + Math.sin(x * .019 - t * .7) * .35));
      const a = (.05 + wisp * .95) * gust; if (a < .06) continue;
      const y = Y(p.y) + (noise(x * .011, p.d * 9 + t * .12) - .5) * 12 * near - Math.abs(Math.sin(t * (3 + p.hop * 4) + p.hop * 40)) * (.8 + p.hop * p.hop * 6) * near;
      put(x, y, p.s * (1 + p.v * .009), p.s, a * (.3 + p.hop * .55));
    }
    // Sand lifting off the crests, thinning as it drifts and settles.
    for (const p of plumes) {
      const c = crests[p.c], age = ((t / p.life + p.off) % 1), q = p.u < 1 ? c.left : c.right, u = p.u < 1 ? p.u : p.u - 1;
      const x0 = cubic(q[0][0], q[1][0], q[2][0], q[3][0], u), y0 = cubic(q[0][1], q[1][1], q[2][1], q[3][1], u);
      const blow = ease(.38, .7, noise(t * .3 + p.c * 9, u * 2 + p.c)), dist = age * p.life * p.v * (.6 + gust * .8) * (.7 + c.size);
      const y = y0 - Math.sin(age * 2.4) * (3 + p.up * 15) * (trail ? 1 : .6) + age * age * 12 + (noise(dist * .03 + p.off * 20, t * .5) - .5) * 9 * age;
      put(x0 + dist, y, p.s * 1.5, p.s, blow * gust * Math.pow(1 - age, 1.4) * .9);
    }
    bins.forEach((b, k) => { g.fillStyle = `rgba(${P.sand},${(k + .6) / 6})`; for (let i = 0; i < b.length; i += 4) g.fillRect(b[i], b[i + 1], b[i + 2], b[i + 3]); });
  }
  const loop = (ms) => { frame(ms / 1000 + 20); raf = on && !still.matches && !document.hidden ? requestAnimationFrame(loop) : 0; };
  const wake = () => { if (!raf && Y && on && !still.matches && !document.hidden) raf = requestAnimationFrame(loop); };
  const size = new ResizeObserver(() => { if (setup()) { frame(performance.now() / 1000 + 20); wake(); } }), view = new IntersectionObserver(([e]) => { on = e.isIntersecting; wake(); });
  size.observe(canvas); view.observe(canvas); document.addEventListener("visibilitychange", wake); still.addEventListener("change", wake);
  stop = () => { cancelAnimationFrame(raf); on = false; size.disconnect(); view.disconnect(); document.removeEventListener("visibilitychange", wake); still.removeEventListener("change", wake); };
}
return { start, refresh() { if (last && last[0].isConnected) start(...last); } };
})();

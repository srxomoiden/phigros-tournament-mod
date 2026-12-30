// a drawing of how the mod moves, not its code. it only draws what the mod can: slanted bars, texts, pictures, and what
// changes from frame to frame. y goes up, 2400 x 1080
const W = 2400, H = 1080, SLOPE = 0.268, CAP = 84;
let c, P;
const PALETTES = {
  soft: { me: [150, 226, 255], them: [255, 158, 172], gold: [240, 226, 150], flood: 0.35 },
};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;
const out = (k) => 1 - (1 - k) ** 3, out5 = (k) => 1 - (1 - k) ** 5, inn = (k) => k ** 3;
const both = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const back = (k, s = 1.9) => 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2;
const mix = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));
const rgb = (v, a = 1) => `rgba(${v.map((x) => Math.round(x)).join()},${a})`;
const WHITE = [255, 255, 255], INK = [8, 12, 18], RED = [229, 77, 84];
const rand = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

function shape(x, y, w, h) {
  const l = h * SLOPE;
  c.beginPath(); c.moveTo(x, H - y - h); c.lineTo(x + w, H - y - h); c.lineTo(x + w - l, H - y); c.lineTo(x - l, H - y); c.closePath();
}
function bar(x, y, w, h, colour, a = 1) {
  if (w <= 0.5 || a <= 0.002) return;
  shape(x, y, w, h); c.fillStyle = typeof colour === "string" ? colour : rgb(colour, a); c.fill();
}
/** a bar whose colour fades along it, a stretched gradient picture in the mod */
function fade(x, y, w, h, colour, a0, a1) {
  if (w <= 0.5) return;
  const g = c.createLinearGradient(x - h * SLOPE, 0, x + w, 0); g.addColorStop(0, rgb(colour, a0)); g.addColorStop(1, rgb(colour, a1));
  shape(x, y, w, h); c.fillStyle = g; c.fill();
}
const inside = (x, y, w, h, fn) => { c.save(); shape(x, y, w, h); c.clip(); fn(); c.restore(); };
/** a light running over a bar, k from 0 to 1 */
function shine(x, y, w, h, k, colour = WHITE, a = 0.5, wide = 130) {
  if (k <= 0 || k >= 1) return;
  inside(x, y, w, h, () => { const at = lerp(x - wide * 2, x + w + wide, k); fade(at, y, wide, h, colour, 0, a); fade(at + wide, y, wide * 0.4, h, colour, a, 0); });
}
function text(s, x, y, size, colour = WHITE, a = 1, align = 0, wide) {
  if (a <= 0.002) return 0;
  c.font = `${size}px Game, "Noto Sans", "DejaVu Sans"`; c.textBaseline = "middle"; c.textAlign = ["left", "center", "right"][align];
  c.fillStyle = rgb(colour, a);
  if (wide && c.measureText(s).width > wide) { while (c.measureText(s + "...").width > wide) s = s.slice(0, -1); s += "..."; }
  c.fillText(s, x, H - y + size * 0.04);
  return c.measureText(s).width;
}
const at = (x, y, scale, fn, turn = 0) => { c.save(); c.translate(x, H - y); c.rotate(turn); c.scale(scale, scale); c.translate(-x, -(H - y)); fn(); c.restore(); };
const alpha = (a, fn) => { if (a <= 0.002) return; c.save(); c.globalAlpha *= clamp(a); fn(); c.restore(); };
const shift = (dx, dy, fn) => { c.save(); c.translate(dx, -dy); fn(); c.restore(); };
function icon(name, x, y, size, colour = WHITE, a = 1, wide = 2) {
  c.save(); c.translate(x, H - y - size); c.scale(size / 24, size / 24); c.strokeStyle = rgb(colour, a); c.lineWidth = wide; c.lineCap = c.lineJoin = "round";
  for (const [, d] of ICONS[name].matchAll(/<path[^>]* d="([^"]+)"/g)) c.stroke(new Path2D(d));
  c.restore();
}

// pictures standing in for covers and avatars ----------------------------------------------------------------------
const ART = {};
const picture = (name, w, h, fn) => { const k = document.createElement("canvas"); k.width = w; k.height = h; fn(k.getContext("2d"), w, h); ART[name] = k; };
function sky(g, w, h, ...stops) { const l = g.createLinearGradient(0, 0, w * 0.6, h); stops.forEach((s, i) => l.addColorStop(i / (stops.length - 1), s)); g.fillStyle = l; g.fillRect(0, 0, w, h); }
function glow(g, x, y, r, colour, a = 1) { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, rgb(colour, a)); l.addColorStop(1, rgb(colour, 0)); g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2); }
function pictures() {
  picture("glass", 1024, 540, (g, w, h) => { sky(g, w, h, "#0b2a4a", "#1f6f8f", "#a8e6d8"); for (let i = 0; i < 26; i++) { const x = rand(i) * w, y = rand(i + 50) * h, s = 40 + rand(i + 90) * 170; g.fillStyle = `rgba(${200 + rand(i) * 55},255,250,${0.05 + rand(i + 9) * 0.16})`; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.6, y); g.lineTo(x + s * 0.1, y + s); g.lineTo(x - s * 0.5, y + s * 0.2); g.fill(); } });
  picture("lantern", 1024, 540, (g, w, h) => { sky(g, w, h, "#1b1240", "#5a2368", "#f08a4b"); for (let i = 0; i < 30; i++) { const x = rand(i + 3) * w, y = rand(i + 70) * h, s = 10 + rand(i + 20) * 34; glow(g, x, y, s * 3.2, [255, 190, 90], 0.5); g.fillStyle = "#ffd98a"; g.beginPath(); g.roundRect(x - s * 0.5, y - s * 0.7, s, s * 1.4, s * 0.3); g.fill(); } });
  picture("shift", 1024, 540, (g, w, h) => { sky(g, w, h, "#2a0713", "#a01535", "#ff7a45"); for (let i = 0; i < 40; i++) { const y = rand(i + 5) * h; g.fillStyle = `rgba(255,${120 + rand(i) * 120},120,${0.08 + rand(i + 4) * 0.25})`; g.fillRect(rand(i + 31) * w - 200, y, 200 + rand(i + 8) * 600, 2 + rand(i + 12) * 12); } glow(g, w * 0.68, h * 0.42, 260, [255, 226, 190], 0.95); g.fillStyle = "#1c0610"; g.beginPath(); g.arc(w * 0.68, h * 0.42, 92, 0, 7); g.fill(); });
  picture("tide", 1024, 540, (g, w, h) => { sky(g, w, h, "#041a2b", "#0f5a7a", "#7fd1c7"); glow(g, w * 0.5, h * 0.3, 240, [235, 255, 245], 0.8); for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(4,${30 + i * 7},${60 + i * 9},.45)`; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, h * 0.45 + i * 26 + Math.sin(x / (60 + i * 9) + i * 1.7) * 16); g.lineTo(w, h); g.fill(); } });
  picture("violet", 1024, 540, (g, w, h) => { sky(g, w, h, "#12062e", "#4c1d95", "#c084fc"); g.strokeStyle = "rgba(236,214,255,.5)"; for (let i = 0; i < 9; i++) { g.lineWidth = 1 + (i % 3) * 3; g.beginPath(); g.arc(w * 0.55, h * 0.48, 40 + i * 34, i, i + 3.4 + (i % 2)); g.stroke(); } glow(g, w * 0.55, h * 0.48, 180, [240, 220, 255], 0.9); });
  picture("a", 200, 200, (g) => { sky(g, 200, 200, "#7ce7ff", "#1b6fd8"); g.fillStyle = "#12264d"; g.beginPath(); g.ellipse(100, 96, 66, 74, 0, 0, 7); g.fill(); g.fillStyle = "#ffe6d5"; g.beginPath(); g.ellipse(100, 112, 44, 48, 0, 0, 7); g.fill(); g.fillStyle = "#12264d"; g.beginPath(); g.moveTo(50, 104); g.lineTo(100, 58); g.lineTo(152, 104); g.lineTo(128, 88); g.lineTo(108, 100); g.lineTo(92, 86); g.lineTo(74, 104); g.fill(); for (const x of [82, 120]) { g.beginPath(); g.ellipse(x, 120, 6, 9, 0, 0, 7); g.fill(); } });
  picture("b", 200, 200, (g) => { sky(g, 200, 200, "#ffc3a0", "#d93a62"); g.fillStyle = "#ffe08a"; g.beginPath(); g.ellipse(100, 94, 68, 72, 0, 0, 7); g.fill(); g.fillStyle = "#ffe9da"; g.beginPath(); g.ellipse(100, 112, 43, 47, 0, 0, 7); g.fill(); g.fillStyle = "#f3c85a"; g.beginPath(); g.moveTo(48, 108); g.lineTo(88, 52); g.lineTo(154, 100); g.lineTo(120, 86); g.lineTo(100, 104); g.lineTo(84, 84); g.lineTo(66, 108); g.fill(); g.fillStyle = "#5b2333"; for (const x of [82, 120]) { g.beginPath(); g.ellipse(x, 121, 6, 9, 0, 0, 7); g.fill(); } });
}
/** a picture filling a slanted bar, zoomed and moved a little */
function cover(name, x, y, w, h, { zoom = 1, dx = 0, a = 1, grey = 0 } = {}) {
  const l = h * SLOPE, img = typeof name === "string" ? ART[name] : name;
  inside(x, y, w, h, () => {
    const wide = w + l, k = Math.max(wide / img.width, h / img.height) * zoom, iw = img.width * k, ih = img.height * k;
    c.globalAlpha *= a; if (grey) c.filter = `grayscale(${grey})`;
    c.drawImage(img, x - l + (wide - iw) / 2 + dx, H - y - h / 2 - ih / 2, iw, ih); c.filter = "none";
  });
}
/** a picture over the whole screen */
function full(name, zoom = 1, a = 1, dark = 0) {
  const img = typeof name === "string" ? ART[name] : name, k = Math.max(W / img.width, H / img.height) * zoom;
  alpha(a, () => { c.drawImage(img, W / 2 - (img.width * k) / 2, H / 2 - (img.height * k) / 2, img.width * k, img.height * k); if (dark) { c.fillStyle = `rgba(0,0,0,${dark})`; c.fillRect(0, 0, W, H); } });
}
/** slanted shards flying off a point, k from 0 to 1 */
function shards(x, y, k, colours, { n = 18, reach = 420, seed = 0, size = 34, flat = 0.55 } = {}) {
  if (k <= 0 || k >= 1) return;
  for (let i = 0; i < n; i++) {
    const turn = rand(i + seed) * 6.283, far = reach * (0.35 + rand(i + seed + 40) * 0.65) * out(k), s = size * (0.35 + rand(i + seed + 80)) * (1 - k * 0.7);
    bar(x + Math.cos(turn) * far, y + Math.sin(turn) * far * flat - 60 * k * k, s * 1.6, s * 0.55, colours[i % colours.length], (1 - k) ** 1.4);
  }
}
/** what always moves behind: wide slanted lights of both sides, drifting slowly */
function backdrop(t, a = 1, lean = 0) {
  c.fillStyle = "#05070b"; c.fillRect(0, 0, W, H);
  const f = 0.5 + 0.5 * P.flood;
  fade(-300 + Math.sin(t * 0.35) * 60, 0, 1250 + lean * 500, H, P.me, 0.17 * a * f, 0);
  const r = 1450 + lean * 500 + Math.sin(t * 0.3 + 2) * 60; fade(r, 0, 1400, H, P.them, 0, 0.17 * a * f);
  for (let i = 0; i < 14; i++) { const u = (rand(i) + t * (0.012 + rand(i + 20) * 0.02)) % 1; bar(lerp(-200, W + 400, u), rand(i + 40) * H, 90 + rand(i + 60) * 220, 3 + rand(i + 70) * 7, i % 2 ? P.me : P.them, 0.13 * a * f * Math.sin(u * 3.14)); }
}
const tap = (t, x, y, when) => { const k = seg(t, when - 0.12, when + 0.4); if (k <= 0 || k >= 1) return; c.beginPath(); c.arc(x, H - y, 26 + 50 * out(k), 0, 7); c.strokeStyle = rgb(WHITE, 0.9 * (1 - k)); c.lineWidth = 5; c.stroke(); c.beginPath(); c.arc(x, H - y, 24, 0, 7); c.fillStyle = rgb(WHITE, 0.4 * (1 - k)); c.fill(); };
const digits = (v, n = 2) => `${v.toFixed(n)}%`;

// how the waiting room, the way into the picks and bans, and the picks and bans move in alpha.4. every piece ends where
// alpha.3 has it, in its own colours: only the way there is new. places are alpha.3's, from the top left (mod/screens)
const GREEN = [153, 235, 140], GOLD = [255, 209, 77], SOFT = [255, 128, 128], DANGER = [230, 69, 84], DARK = [5, 33, 43], BLACK = [0, 0, 0];
const B = (x, top, w, h, colour, a = 1) => bar(x, H - top - h, w, h, colour, a);
const T = (s, x, y, size, colour = WHITE, a = 1, align = 0, wide) => text(s, x, H - y, size, colour, a, align, wide);
const lean = (h) => h * SLOPE;
const within = (x, top, w, h, fn) => inside(x, H - top - h, w, h, fn);
const face = (who, x, y, size, a = 1) => alpha(a, () => c.drawImage(ART[who === "me" ? "a" : "b"], x, y - size / 2, size, size)); // from the middle of its left
const SONGS = [["Glass Meridian", "Ayane Holt", "IN 15.8", "glass"], ["Paper Lanterns", "mizuki.k", "IN 15.4", "lantern"], ["Red Shift Parade", "Orbit Drive", "AT 16.6", "shift"],
  ["Tidal Archive", "Nocturne Lab", "IN 16.1", "tide"], ["Violet Engine", "KORA-9", "AT 16.9", "violet"]];
const NAMES = { me: ["Lumi", "#2418", "RKS 15.87"], them: ["Kaito_Mochi", "#0814", "RKS 15.92"] };

// the moves ----------------------------------------------------------------------------------------------------------
const widthOf = (s, size) => { c.font = `${size}px Game, "Noto Sans", "DejaVu Sans"`; return c.measureText(s).width; };
const line = (x, y, w, size, fn) => { c.save(); c.beginPath(); c.rect(x - 20, y - size * 0.68, w + 40, size * 1.36); c.clip(); fn(); c.restore(); };
/** a text whose letters rise into its line one after another */
function letters(s, x, y, size, t, from, { colour = WHITE, a = 1, step = 0.018, last = 0.32, align = 0 } = {}) {
  const w = widthOf(s, size); x -= (w * align) / 2;
  line(x, y, w, size, () => { let left = x; for (let i = 0; i < s.length; i++) { const k = out5(seg(t, from + i * step, from + i * step + last)); if (k > 0) T(s[i], left, y + (1 - k) * size * 1.15, size, colour, a * k); left = x + widthOf(s.slice(0, i + 1), size); } });
  return w;
}
/** a line whose text changes: the old one leaves upwards as the new one comes. said is [second, text, colour, alpha]... */
function roll(said, x, y, size, t, align = 0) {
  let n = -1; while (n + 1 < said.length && t >= said[n + 1][0]) n++;
  if (n < 0) return;
  const k = out5(seg(t, said[n][0], said[n][0] + 0.34)), show = ([, s, colour = WHITE, a = 1], dy, by) => { const w = widthOf(s, size), left = x - (w * align) / 2; line(left, y, w, size, () => T(s, left, y + dy, size, colour, a * by)); };
  if (n > 0 && k < 1) show(said[n - 1], -size * 1.15 * k, 1 - k);
  show(said[n], size * 1.15 * (1 - k), k);
}
/** a plate opening from its left end, or its right one, behind a bright edge */
function open(x, top, w, h, colour, a, t, from, { last = 0.42, right = false } = {}) {
  const k = out5(seg(t, from, from + last)), wide = w * k; if (k <= 0) return 0;
  const left = right ? x + w - wide : x;
  B(left, top, wide, h, colour, a); if (k < 1) B(right ? left : left + wide - 10, top, 10, h, WHITE, 0.9 * (1 - k * k));
  return k;
}
/** what's inside a plate shows as it opens */
const opened = (x, top, w, h, k, fn, right) => { if (k > 0) within(right ? x + w * (1 - k) : x, top, w * k, h, fn); };
/** a light crossing a plate: three pale bars side by side */
function light(x, top, w, h, k, a = 0.5, wide = 90) {
  if (k <= 0 || k >= 1) return;
  within(x, top, w, h, () => { const at = lerp(x - wide * 2, x + w + wide + lean(h), k); B(at, top, wide * 0.5, h, WHITE, a * 0.35); B(at + wide * 0.5, top, wide * 0.6, h, WHITE, a); B(at + wide * 1.1, top, wide * 0.25, h, WHITE, a * 0.5); });
}
/** an edge drawn around a slanted piece both ways, from its bottom left to its top right */
function around(x, top, w, h, k, colour, thick = 7) {
  if (k <= 0) return; const l = lean(h), side = Math.hypot(l, h), all = w + side, m = thick / 2;
  const p = [[x - l + m, top + h - m], [x + m, top + m], [x + w - m, top + m]], q = [p[0], [x + w - l - m, top + h - m], p[2]];
  c.save(); c.strokeStyle = rgb(colour); c.lineWidth = thick; c.lineJoin = "miter";
  for (const path of [p, q]) { c.setLineDash([all * k, all * 2]); c.beginPath(); path.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.stroke(); }
  c.restore();
}
/** thin bars leaving both sides of a piece */
function rays(x, top, w, h, k, colour = WHITE, seed = 0, n = 5, reach = 190) {
  if (k <= 0 || k >= 1) return;
  for (let i = 0; i < n * 2; i++) { const y = top + h * (0.08 + 0.84 * rand(i + seed)), long = (50 + 110 * rand(i + seed + 30)) * (1 - k), far = reach * (0.35 + 0.65 * rand(i + seed + 60)) * out(k), l = lean(y - top); B(i % 2 ? x + w - l + far : x - l - far - long, y, long, 4 + 5 * rand(i + seed + 90), colour, (1 - k) * 0.9); }
}
/** how far down a button is under a finger */
const sunk = (t, when) => (seg(t, when - 0.05, when + 0.04) - seg(t, when + 0.07, when + 0.28)) * 0.06;
/** the button at the bottom right: its colour runs into it once it can be pressed, and its edge breathes until it is */
function go(t, label, { from, lit = from, pressed = 99, colour = GREEN, ink = DARK, gone = 99 }) {
  const x = W - 400, top = 936, w = 320, h = 76, k = out5(seg(t, from, from + 0.42)), on = out5(seg(t, lit, lit + 0.36)), off = out5(seg(t, gone, gone + 0.3));
  if (k <= 0 || off >= 1) return;
  at(x + w / 2 - 10, H - top - h / 2, 1 - sunk(t, pressed), () => opened(x - 14, top - 14, w + 28, h + 28, k * (1 - off), () => {
    B(x, top, w, h, WHITE, 0.08); B(x, top, w * on, h, colour); if (on > 0 && on < 1) B(x + w * on - 10, top, 10, h, WHITE, 0.9);
    if (on >= 1 && t < pressed) { const b = 0.5 - 0.5 * Math.cos((t - lit) * 4); c.save(); shape(x - 8 + 1, H - top - h - 6, w + 14, h + 12); c.strokeStyle = rgb(colour, 0.15 + 0.6 * b); c.lineWidth = 3; c.stroke(); c.restore(); light(x, top, w, h, ((t - lit - 0.3) % 2.4) / 0.8, 0.55, 60); }
    if (t > pressed) { c.globalAlpha *= 1; B(x, top, w, h, WHITE, 0.8 * (1 - seg(t, pressed, pressed + 0.25))); }
    T(label, x + w / 2 - 10, top + 38, 34, on > 0.5 ? ink : WHITE, on > 0.5 ? 1 : 0.5, 1);
  }));
}
function mark(name, x, y, size, colour, a, k) { // an icon drawing itself: x from its left, y its middle
  if (k <= 0) return; c.save(); c.translate(x, y - size / 2); c.scale(size / 24, size / 24); c.strokeStyle = rgb(colour, a); c.lineWidth = 2; c.lineCap = c.lineJoin = "round";
  for (const [, d] of ICONS[name].matchAll(/<path[^>]* d="([^"]+)"/g)) { const p = new Path2D(d); c.setLineDash([40 * k, 80]); c.stroke(p); } c.restore();
}

// when things happen, in seconds --------------------------------------------------------------------------------------
const THEIRS = 2.7, MINE = 4.2, SWEEP = 4.62; // both ready, then the way into the picks and bans
const FLIPS = []; for (let at = SWEEP + 0.95, i = 0; i < 12; i++) { FLIPS.push(at); at += 0.05 + 0.011 * i; }
const LAND = FLIPS.at(-1), FLY = LAND + 0.62, BOARD = FLY + 0.1, START = FLY + 0.45;
const TURN = [ // whose, what, which card, when it's tapped, when it's done
  { by: "me", kind: "Pick", card: 1, chosen: START + 1.5, done: START + 2.5 }, { by: "them", kind: "Pick", card: 2, done: START + 4.7 },
  { by: "them", kind: "Ban", card: 3, done: START + 8.3 }, { by: "me", kind: "Ban", card: 0, chosen: START + 9.9, done: START + 10.9 }];
const SET = TURN[3].done + 0.75, AFTER = SET + 3.1, TOTAL = AFTER + 3.6;
const begins = (n) => (n === 0 ? START : TURN[n - 1].done + 0.12);

const black = () => { c.fillStyle = "#050607"; c.fillRect(0, 0, W, H); };
function head(t, title, from, { size = 56, x = 222, y = 66 } = {}) {
  const k = out5(seg(t, from, from + 0.4)); alpha(k, () => icon("arrow-left", 37 - 30 * (1 - k), H - 94, 56)); within(188, 10, 10, 104, () => B(188, 10, 10, 104 * k, WHITE, 0.2));
  if (title) letters(title, x, y, size, t, from + 0.1);
}

// the waiting room ----------------------------------------------------------------------------------------------------
function place(t, x, who, ready, from) {
  const y = 160, [name, tag, rks] = NAMES[who], k = open(x, y, 800, 420, WHITE, who === "me" ? 0.18 : 0.08, t, from, { last: 0.6 });
  opened(x, y, 800, 420, k, () => {
    cover(who === "me" ? "a" : "b", x, H - y - 420, 320, 420, { zoom: lerp(1.35, 1, out(seg(t, from, from + 0.9))) });
    if (who === "me") { const d = back(seg(t, from + 0.5, from + 0.85)); icon("crown", x + 312, H - y - 104 + 60 * (1 - d), 52, GOLD, seg(t, from + 0.5, from + 0.65)); }
    letters(name, x + 298, y + 158, 60, t, from + 0.28);
    roll([[from + 0.42, tag, WHITE, 0.5]], x + 280, y + 226, 34, t);
    const r = parseFloat(rks.slice(4)) * out(seg(t, from + 0.5, from + 1.1)); if (t > from + 0.5) roll([[from + 0.5, `RKS ${r.toFixed(2)}`, WHITE, 0.5]], x + 262, y + 292, 34, t);
    icon("check", x + 244, H - y - 384, 44, WHITE, 0.2 * seg(t, from + 0.6, from + 0.8)); mark("check", x + 244, y + 362, 44, GREEN, 1, out(seg(t, ready, ready + 0.3)));
    roll([[from + 0.6, "Not ready", WHITE, 0.5], [ready, "Ready", GREEN]], x + 302, y + 362, 34, t);
    light(x, y, 800, 420, seg(t, ready, ready + 0.6), 0.4, 170);
  });
  rays(x, y, 800, 420, seg(t, ready + 0.05, ready + 0.6), GREEN, who === "me" ? 3 : 50, 5, 120);
}
function room(t) {
  head(t, "Lumi's match", 0.15);
  roll([[0.45, "Code", WHITE, 0.5]], 623, 66, 30, t); const code = "K7Q2MX", kc = open(715, 38, 210, 56, WHITE, 0.08, t, 0.4);
  opened(715, 38, 210, 56, kc, () => { const s = [...code].map((x, i) => (t > 0.75 + i * 0.07 ? x : "23456789ABCDEFGHJKMNPQRSTUVWXYZ"[Math.floor(rand(Math.floor(t * 24) + i * 9) * 31)])).join(""); T(s, 812, 66, 34, WHITE, 1, 1); });
  opened(W - 346, 28, 260, 76, open(W - 346, 28, 260, 76, WHITE, 0.08, t, 0.5, { right: true }), () => T("Invite", W - 226, 66, 32, WHITE, 1, 1), true);
  place(t, 435, "me", MINE, 0.25); place(t, 1275, "them", THEIRS, 0.37);
  const v = seg(t, 0.85, 1.15); if (v > 0) at(1204, H - 370, lerp(1.9, 1, back(v)) + 0.12 * Math.sin(seg(t, MINE, MINE + 0.3) * 3.14), () => { B(1165, 328, 100, 84, WHITE, seg(v, 0, 0.3)); T("VS", 1204, 370, 44, BLACK, 1, 1); });
  { const q = seg(t, 1.05, 1.5); if (q > 0 && q < 1) { c.save(); c.strokeStyle = rgb(WHITE, 0.7 * (1 - q)); c.lineWidth = 4; const g = 46 * out(q); shape(1165 - g, H - 412 - g * 0.8, 100 + 2 * g, 84 + 1.6 * g); c.stroke(); c.restore(); } }
  const w = open(410, 640, 1660, 108, WHITE, 0.1, t, 0.6, { last: 0.6 }), n = open(410, 640, 850, 108, WHITE, 1, t, 0.75, { last: 0.55 });
  opened(410, 640, 850, 108, n, () => { const up = out(seg(t, 0.95, 1.65)); [[570, `${(15 * up).toFixed(1)} - ${(16.9 * up).toFixed(1)}`, "Constant"], [805, String(Math.max(1, Math.round(3 * up))), "Songs"], [1050, String(Math.round(96 * up)), "Charts you both have"]].forEach(([x, a, b], i) => { T(a, x, 680, 44, BLACK, seg(t, 0.95, 1.1), 1); roll([[1 + i * 0.08, b, BLACK]], x, 720, 24, t, 1); }); });
  if (w > 0) roll([[1.15, "Modifiers off, mirror allowed, no restart"]], 1304, 694, 30, t);
  roll([[0.95, "Get ready to start."], [THEIRS + 0.08, "Kaito_Mochi is ready."]], 100, 954, 32, t); roll([[1.05, "When you both are, a coin flip decides who picks first.", WHITE, 0.5]], 100, 1000, 28, t);
  go(t, "Ready", { from: 1.0, lit: 1.3, pressed: MINE });
}

// the way in: the title, then the coin flip runs between the two players' rows, which land in their places ------------------
function row(t, who, letter, x, y, k, lit, name) { // a player's row as the board has it, k times as big
  const w = 621 * k, h = 72 * k, words = (ink, gold) => {
    if (letter > 0) line(x + 21 * k, y + h / 2, 30 * k, 32 * k, () => T(who === "me" ? "A" : "B", x + 21 * k, y + h / 2 + (1 - letter) * 40 * k, 32 * k, gold, letter));
    face(who, x + 63 * k, y + h / 2, 52 * k, name); const wide = T(NAMES[who][0], x + 131 * k, y + h / 2, 34 * k, ink, name); T(NAMES[who][1], x + 138 * k + wide, y + h / 2, 24 * k, ink, 0.5 * name);
  };
  B(x, y, w, h, WHITE, 0.08); words(WHITE, GOLD); if (lit > 0) within(x, y, w * lit, h, () => { B(x, y, w * lit, h, WHITE); words(BLACK, [150, 105, 0]); }); // black where the white plate is
}
function sweep(t, from) { // three slanted bars crossing the screen, what's behind changes under them
  [[0, 0.16], [0.07, 1], [0.15, 0.3]].forEach(([late, a], i) => { const k = both(seg(t, from + late, from + late + 0.62)); if (k <= 0 || k >= 1) return; const wide = [420, 1500, 300][i]; B(lerp(-wide - 100, W + lean(H) + 100, k), 0, wide, H, WHITE, a); });
}
function way(t) {
  const s = t - SWEEP, home = both(seg(t, FLY, FLY + 0.45));
  // the title, big, then where alpha.3 has it
  const size = lerp(170, 56, home), x = lerp(1200 - widthOf("Pick and ban", 170) / 2, 222, home), y = lerp(330, 66, home);
  letters("Pick and ban", x, y, size, s, 0.42, { step: 0.028, last: 0.4 });
  const w = out5(seg(s, 0.55, 1)) * (1 - home); B(1200 - 560 * w, 452, 1120 * w, 6, WHITE, 0.6);
  if (home < 1) alpha(1 - seg(home, 0, 0.3), () => roll([[SWEEP + 0.72, "Who picks first?", WHITE, 0.6], [LAND + 0.05, "Lumi picks first", WHITE, 1]], 1200, 512, 44, t, 1));
  const n = FLIPS.filter((f) => t >= f).length, lit = n === 0 ? null : n % 2 ? "them" : "me", won = t >= LAND;
  [["me", 610, 850], ["them", 752, 932]].forEach(([who, y0, y1], i) => {
    const k = lerp(1.65, 1, home), x0 = 1200 - (621 * 1.65) / 2 + 17, from = SWEEP + 0.62 + i * 0.08, in1 = out5(seg(t, from, from + 0.4));
    const px = lerp(x0, 115, home) - lerp(0, 0, home), py = lerp(y0, y1, home); if (in1 <= 0) return;
    opened(px, py, 621 * k, 72 * k, in1, () => { row(t, who, won ? out5(seg(t, LAND + 0.12 + i * 0.08, LAND + 0.45 + i * 0.08)) : 0, px, py, k, lit === who ? 1 - home : 0, 1); if (who === "me") light(px, py, 621 * k, 72 * k, seg(t, LAND, LAND + 0.5), 0.35, 110); });
    if (who === "me") rays(px, py, 621 * k, 72 * k, seg(t, LAND, LAND + 0.6), WHITE, 21, 6, 330);
  });
}

// the picks and bans ----------------------------------------------------------------------------------------------------
function board(t) {
  const n = TURN.findIndex((u) => t < u.done + 0.12), turn = TURN[n], cur = n < 0 ? 4 : n, from = n < 0 ? SET - 0.35 : begins(n);
  if (t >= FLY + 0.45) { icon("arrow-left", 37, H - 94, 56); T("Pick and ban", 222, 66, 56); }
  const k0 = out5(seg(t, BOARD, BOARD + 0.4)); if (t < FLY + 0.45) alpha(k0, () => icon("arrow-left", 37 - 30 * (1 - k0), H - 94, 56)); B(188 + lean(104) * (1 - k0) * 0, 10, 10, 104 * k0, WHITE, 0.2);
  // the time left: it fills, runs down, turns red and beats over its last 5 seconds. the third turn is sped up here
  let left = 30; if (turn) { const u = t - from; left = n === 2 ? 30 - 25 * both(seg(u, 0.5, 1.1)) - Math.max(0, u - 1.1) : 30 - Math.max(0, u); }
  const late = turn && left <= 5, beat = late ? Math.ceil(left) - left : 1, fill = n === 0 ? out(seg(t, BOARD, START)) : n > 0 ? lerp(TURN[n - 1].left ?? 0.9, 1, out(seg(t, from, from + 0.3))) : 1;
  B(0, 0, W + 10, 12, WHITE, 0.12 * k0); if (fill > 0) { const w = W * (n < 0 ? 1 : Math.min(fill, left / 30)); c.fillStyle = rgb(late ? SOFT : WHITE, 0.62); c.fillRect(0, 0, w, 12); if (late) { c.fillStyle = rgb(SOFT, 0.55 * (1 - out(beat))); c.fillRect(0, 0, w, 12 + 10 * (1 - out(beat))); } }
  // the turns. their white plate moves from one to the next
  const words = [["me", "Pick"], ["them", "Pick"], ["them", "Ban"], ["me", "Ban"], [null, "Decider"]], step = (W - 721 + 6) / 5, wide = step - 6;
  words.forEach((_, i) => open(657 + i * step, 34, wide, 64, WHITE, 0.08, t, BOARD + i * 0.05));
  const moved = both(seg(t, from, from + 0.36)), px = 657 + step * (cur === 0 ? 0 : lerp(cur - 1, cur, moved)), stretch = Math.sin(moved * 3.14) * 60;
  const labels = (lit) => words.forEach(([who, word], i) => {
    const k = out5(seg(t, BOARD + 0.15 + i * 0.05, BOARD + 0.5 + i * 0.05)), was = i < cur, a = lit ? 1 : was ? 0.9 : 0.6, mid = 657 + i * step + (wide - lean(64)) / 2; if (k <= 0) return;
    line(mid - 80, 66, 200, 34, () => shift(0, -45 * (1 - k), () => { if (who) { face(who, mid - 52, 66, 40, (lit || was ? 1 : 0.55) * k); T(word, mid, 66, 28, lit ? BLACK : WHITE, a * k); } else T(word, mid, 66, 28, lit ? BLACK : WHITE, a * k, 1); }));
  });
  labels(false); // white, and black where the plate is over them
  const kp = cur === 0 ? out5(seg(t, START - 0.05, START + 0.37)) : 1, wp = (wide + stretch) * kp; if (kp > 0) within(px - stretch / 2, 34, wp, 64, () => { B(px - stretch / 2, 34, wp, 64, WHITE); labels(true); });
  // the cards
  const cw = (W - 284 - 4 * 24) / 5, after = [];
  SONGS.forEach(([name, by, lv, art], i) => {
    const x0 = 218 + i * (cw + 24), top0 = 156, h = 590, u = TURN.find((v) => v.card === i), done = u && t >= u.done, since = done ? t - u.done : -1, ban = done && u.kind === "Ban", pick = done && u.kind === "Pick", last = !u && t >= SET, s2 = last ? t - SET : -1;
    const from1 = BOARD + 0.05 + i * 0.075, k = out5(seg(t, from1, from1 + 0.55)), chosen = u?.chosen && !done ? out(seg(t, u.chosen, u.chosen + 0.2)) : 0; if (k <= 0) return;
    const kick = done ? Math.sin(seg(since, 0, 0.3) * 3.14) : last ? Math.sin(seg(s2, 0, 0.3) * 3.14) : 0, shake = ban ? Math.sin(since * 62) * 11 * (1 - seg(since, 0.1, 0.42)) : 0, up = 12 * (done ? 1 - out(seg(since, 0, 0.3)) : chosen) * (u?.chosen ? 1 : 0), x = x0 + shake, y = top0 - up;
    at(x + cw / 2 - lean(h) / 2, H - y - h / 2, 1 + (ban ? -0.02 : 0.03) * kick, () => {
      const edge = pick ? [WHITE, 0.75] : last ? [GOLD, 1] : [WHITE, 0.1]; opened(x, y, cw, h, k, () => {
        B(x, y, cw, h, WHITE, 0.1);
        cover(art, x + 5, H - y - 7 - (h - 14), cw - 14, h - 14, { zoom: 1.1 + 0.25 * (1 - out(seg(t, from1, from1 + 1.1))) + 0.05 * kick, dx: Math.sin(t * 0.35 + i * 1.7) * 14 });
        within(x + 5, y + 7, cw - 14, h - 14, () => { for (let j = 1; j <= 10; j++) { c.fillStyle = "rgba(0,0,0,.18)"; c.fillRect(x - 200, y + h - 7 - 34 * j, cw + 260, 34 * j); } if (ban) { const d = out(seg(since, 0.18, 0.5)); c.fillStyle = `rgba(0,0,0,${0.6 * d})`; c.fillRect(x - 200, y, cw + 260, h); } });
        const dim = ban ? lerp(1, 0.45, seg(since, 0.18, 0.5)) : 1, yy = (v) => y + v - top0, l = (v) => lean(v - top0);
        opened(x + 34 - l(585), yy(585), 132, 46, out5(seg(t, from1 + 0.3, from1 + 0.65)), () => { B(x + 34 - l(585), yy(585), 132, 46, lv.startsWith("AT") ? [74, 74, 82] : [196, 59, 51], dim); T(lv, x + 34 - l(585) + 60, yy(608), 27, WHITE, dim, 1); });
        letters(name, x + 32 - l(659), yy(659), 34, t, from1 + 0.36, { a: dim, step: 0.012 }); roll([[from1 + 0.5, by, WHITE, 0.8 * dim]], x + 30 - l(698), yy(698), 25, t);
        if (pick || last) light(x, y, cw, h, seg(pick ? since : s2, 0, 0.55), 0.85, 200);
      });
      if (chosen) around(x, y, cw, h, out(seg(t, u.chosen, u.chosen + 0.32)), u.kind === "Ban" ? DANGER : WHITE); if (chosen && t > u.chosen + 0.3) { const b = 0.5 - 0.5 * Math.cos((t - u.chosen - 0.3) * 6); c.save(); shape(x - 7, H - y - h - 8, cw + 12, h + 16); c.strokeStyle = rgb(u.kind === "Ban" ? DANGER : WHITE, 0.5 * b); c.lineWidth = 3; c.stroke(); c.restore(); }
      if (pick) around(x, y, cw, h, u.chosen ? 1 : out(seg(since, 0, 0.32)), mix([5, 6, 7], WHITE, 0.75)); if (last) around(x, y, cw, h, out(seg(s2, 0, 0.45)), GOLD);
      if (ban) { const [cx, cy, r] = [x + cw / 2 - lean(272), y + 272, 40], a = out(seg(since, 0.04, 0.16)), b = out(seg(since, 0.14, 0.26)); c.save(); c.lineWidth = 9; c.lineCap = "round"; c.strokeStyle = rgb(SOFT); for (const [d, q] of [[1, a], [-1, b]]) if (q > 0) { c.beginPath(); c.moveTo(cx - r * d, cy - r); c.lineTo(cx - r * d + 2 * r * d * q, cy - r + 2 * r * q); c.stroke(); } c.restore(); }
      const tag = done ? since : s2; if (tag > 0) {
        const kt = out5(seg(tag, 0.1, 0.42)), fill1 = pick ? WHITE : last ? GOLD : [42, 42, 46], ink = pick || last ? BLACK : SOFT, mid = x + (cw - lean(60)) / 2, word = last ? "Decider" : u.kind;
        within(x, y, cw, 60, () => { B(x, y - 60 * (1 - kt) + 0, cw + 20, 60, fill1); if (u) at(mid - 33, H - y - 30, back(seg(tag, 0.25, 0.5)) || 0.001, () => face(u.by, mid - 54, y + 30, 42)); }); roll([[(done ? u.done : SET) + 0.24, word, ink]], u ? mid : mid, y + 30, 28, t, u ? 0 : 1);
      }
    });
    after.push(() => { if (pick || last) rays(x, y, cw, h, seg(pick ? since : s2, 0.02, 0.6), last ? GOLD : WHITE, i * 31, 7, 90); if (ban) rays(x, y, cw, h, seg(since, 0.05, 0.5), DANGER, i * 31, 5, 60); });
  });
  after.forEach((fn) => fn());
  // the players, whose turn it is lit
  if (t >= FLY + 0.45) [["me", 850], ["them", 932]].forEach(([who, y]) => {
    row(t, who, 1, 115, y, 1, 0, 1); const said = [[START - 0.1, "Waiting", WHITE, 0.5]]; let on = 0;
    TURN.forEach((u, i) => { const b = begins(i); if (t >= b && i === n) on = u.by === who ? out5(seg(t, b, b + 0.36)) : 0; else if (t >= b && i === n - 1) { } said.push([b, u.by === who ? (u.kind === "Ban" ? "Banning" : "Picking") : "Waiting", WHITE, u.by === who ? 1 : 0.5]); });
    if (on) B(115, y, 621 * on, 72, WHITE, 0.1); if (on > 0 && on < 1) B(115 + 621 * on - 10, y, 10, 72, WHITE, 0.8 * (1 - on)); said.push([SET - 0.35, ""]);
    const clean = said.filter((s, i) => i === 0 || s[1] !== said[i - 1][1]); roll(clean, 692, y + 36, 28, t, 2);
    if (on >= 1) { const w = widthOf("Banning", 28); for (let j = 0; j < 3; j++) B(692 - w + j * 18, y + 57, 12, 4, WHITE, 0.25 + 0.75 * Math.max(0, Math.sin(t * 6 - j * 0.9))); }
  });
  const says = [[START, "Pick one chart", "You won the coin flip. Your pick can't be banned."], [begins(1), "Kaito_Mochi is picking", "Their pick can't be banned."], [begins(2), "Kaito_Mochi is banning", "Picked charts are safe."], [begins(3), "Ban one chart", "Picked charts are safe. At 0 one is banned at random."], [SET - 0.35, "The songs are set", "Picks are played in order, the decider last."]];
  const m = says.findLastIndex((s) => t >= s[0]); if (m >= 0) { const [b, a1, a2] = says[m]; if (m > 0 && t < b + 0.3) { const g = out(seg(t, b, b + 0.2)); alpha(1 - g, () => shift(0, 34 * g, () => { T(says[m - 1][1], 790, 874, 44); T(says[m - 1][2], 790, 926, 28, WHITE, 0.5); })); } letters(a1, 790, 874, 44, t, b + 0.06, { step: 0.014 }); roll([[b + 0.18, a2, WHITE, 0.5]], 790, 926, 28, t); }
  if (turn && t > START) { const num = Math.ceil(left - 1e-6), u2 = num - left, k = n === 2 && left > 5 ? 1 : out5(clamp(u2 / 0.22)), ink = late ? SOFT : WHITE; at(W - 250, H - 846, 1 + (late ? 0.32 * (1 - out(beat)) : 0), () => line(W - 330, 846, 160, 84, () => { if (k < 1 && num < 30) T(String(num + 1), W - 250, 846 - 90 * k, 84, ink, 1 - k, 1); T(String(num), W - 250, 846 + 90 * (1 - k), 84, ink, k, 1); })); if (late) { const q = seg(beat, 0, 0.7); c.save(); c.strokeStyle = rgb(SOFT, 0.6 * (1 - q)); c.lineWidth = 4; shape(W - 250 - 60 - 40 * q, H - 846 - 55 - 18 * q, 150 + 80 * q, 110 + 36 * q); c.stroke(); c.restore(); } }
  TURN.forEach((u, i) => { if (u.by === "me" && t >= begins(i) && t < u.done + 0.6) go(t, u.kind, { from: begins(i) + 0.1, lit: u.chosen, pressed: u.done - 0.06, colour: u.kind === "Ban" ? DANGER : GREEN, ink: u.kind === "Ban" ? WHITE : DARK, gone: u.done + 0.2 }); });
  go(t, "Continue", { from: SET + 0.35 });
}

const finger = (t) => { const press = (x, y, when) => tap(t, x, H - y, when); press(W - 250, 974, MINE); TURN.forEach((u) => { if (u.chosen) { press(218 + u.card * 428 + 120, 440, u.chosen); press(W - 250, 974, u.done - 0.06); } }); };
const CAPTIONS = [[0, "Phòng chờ", "khung mở ra theo cạnh nghiêng, chữ trồi lên từng dòng, số chạy tới giá trị thật"], [SWEEP, "Mở màn", "ba vệt trắng quét qua, tên màn hiện lớn, tung đồng xu chạy qua lại giữa hai người"],
  [FLY + 0.2, "Vào ban/pick", "tên hai người bay về chỗ, bài mở ra lần lượt, đồng hồ đầy dần"], [TURN[0].chosen - 0.3, "Chọn", "viền chạy quanh bài, màu chảy vào nút, nhãn Pick rơi xuống, ô trắng trượt sang lượt sau"],
  [begins(1) + 0.4, "Lượt đối thủ", "chữ cũ trồi lên, chữ mới thay vào, ba vạch chạy khi họ đang nghĩ"], [begins(2) + 0.4, "Sắp hết giờ", "5 giây cuối đồng hồ và thanh giờ đập đỏ (đoạn này tua nhanh)"], [TURN[2].done - 0.1, "Cấm", "dấu X vẽ từng nét, bài rung rồi tối đi, nhãn Ban rơi xuống"], [SET - 0.1, "Bài quyết định", "viền vàng chạy quanh, vệt sáng quét qua"], [AFTER, "Màn kết quả", "giữ nguyên alpha.3, chỉ thêm tiếng khi thắng"]];
/** what's heard: [second, sound] */
const HEARD = [[THEIRS, "ready"], [MINE, "ready"], ...FLIPS.slice(0, -1).map((f) => [f, "tick"]), [LAND, "ready"], [TURN[0].done, "pick"], [TURN[1].done, "pick"], ...[5, 4, 3].map((s) => [begins(2) + 1.1 + (5 - s), "tick"]), [TURN[2].done, "ban"], [TURN[3].done, "ban"], [SET, "pick"], [AFTER + 0.35, "win"]];
function film(t) {
  black(); const cover1 = SWEEP + 0.36;
  if (t < cover1) room(t); else if (t < FLY + 0.45) { if (t >= BOARD) board(t); way(t); } else if (t < AFTER) board(t); else if (globalThis.RESULT) c.drawImage(RESULT, 0, 0, W, H);
  sweep(t, SWEEP); finger(t); if (t > AFTER - 0.12) { const k = seg(t, AFTER - 0.12, AFTER + 0.25); if (k < 1) { c.fillStyle = `rgba(0,0,0,${1 - Math.abs(k * 2 - 1)})`; c.fillRect(0, 0, W, H); } }
  c.fillStyle = "#10141c"; c.fillRect(0, H, W, CAP); c.fillStyle = rgb(GOLD); c.fillRect(0, H, 10, CAP);
  const [, name, note] = CAPTIONS.findLast((l) => t >= l[0]), w = text(name, 40, -CAP / 2, 38, GOLD); text(note, 64 + w, -CAP / 2, 32, WHITE, 0.85);
}

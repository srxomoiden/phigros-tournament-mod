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

// over the lights of nen.js, what's read lies on black plates as in the game's own song list, and what's faint is less so
const PLATE = 0.66, FAINT = 0.75;
const plate = (x, top, w, h, k = 1, a = PLATE) => B(x, top, w * k, h, BLACK, a);
function behind(t) { c.drawImage(grid(Math.max(0, t - FLY + 0.2)), 0, 0, W, H); const dim = 0.6 * (1 - both(seg(t, FLY, FLY + 0.6))); if (dim) { c.fillStyle = `rgba(0,0,0,${dim})`; c.fillRect(0, 0, W, H); } }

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
    plate(x, top, w, h); B(x, top, w, h, WHITE, 0.08); B(x, top, w * on, h, colour); if (on > 0 && on < 1) B(x + w * on - 10, top, 10, h, WHITE, 0.9);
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
const SET = TURN[3].done + 0.75, AFTER = SET + 3.1, LOSS = AFTER + 9.2, TOTAL = LOSS + 5.4, CUT = 2.4; // the loser's phone is shown from CUT on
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
    face(who, x + 63 * k, y + h / 2, 52 * k, name); const wide = T(NAMES[who][0], x + 131 * k, y + h / 2, 34 * k, ink, name); T(NAMES[who][1], x + 138 * k + wide, y + h / 2, 24 * k, ink, FAINT * name);
  };
  plate(x, y, w, h); B(x, y, w, h, WHITE, 0.08); words(WHITE, GOLD); if (lit > 0) within(x, y, w * lit, h, () => { B(x, y, w * lit, h, WHITE); words(BLACK, [150, 105, 0]); }); // black where the white plate is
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
  const k0 = out5(seg(t, BOARD, BOARD + 0.4)); plate(-60, 10, 238, 104, k0, 0.8); plate(208, 10, 430, 104, k0); if (t < FLY + 0.45) alpha(k0, () => icon("arrow-left", 37 - 30 * (1 - k0), H - 94, 56)); B(188 + lean(104) * (1 - k0) * 0, 10, 10, 104 * k0, WHITE, 0.2);
  if (t >= FLY + 0.45) { icon("arrow-left", 37, H - 94, 56); T("Pick and ban", 222, 66, 56); }
  // the time left: it fills, runs down, turns red and beats over its last 5 seconds. the third turn is sped up here
  let left = 30; if (turn) { const u = t - from; left = n === 2 ? 30 - 25 * both(seg(u, 0.5, 1.1)) - Math.max(0, u - 1.1) : 30 - Math.max(0, u); }
  const late = turn && left <= 5, beat = late ? Math.ceil(left) - left : 1, fill = n === 0 ? out(seg(t, BOARD, START)) : n > 0 ? lerp(TURN[n - 1].left ?? 0.9, 1, out(seg(t, from, from + 0.3))) : 1;
  B(0, 0, W + 10, 12, BLACK, 0.6 * k0); if (fill > 0) { const w = W * (n < 0 ? 1 : Math.min(fill, left / 30)); c.fillStyle = rgb(late ? SOFT : WHITE, 0.62); c.fillRect(0, 0, w, 12); if (late) { c.fillStyle = rgb(SOFT, 0.55 * (1 - out(beat))); c.fillRect(0, 0, w, 12 + 10 * (1 - out(beat))); } }
  // the turns. their white plate moves from one to the next
  const words = [["me", "Pick"], ["them", "Pick"], ["them", "Ban"], ["me", "Ban"], [null, "Decider"]], step = (W - 721 + 6) / 5, wide = step - 6;
  words.forEach((_, i) => open(657 + i * step, 34, wide, 64, BLACK, PLATE, t, BOARD + i * 0.05));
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
        B(x, y, cw, h, BLACK, 0.7); B(x, y, cw, h, WHITE, 0.1);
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
    row(t, who, 1, 115, y, 1, 0, 1); const said = [[START - 0.1, "Waiting", WHITE, FAINT]]; let on = 0;
    TURN.forEach((u, i) => { const b = begins(i); if (t >= b && i === n) on = u.by === who ? out5(seg(t, b, b + 0.36)) : 0; else if (t >= b && i === n - 1) { } said.push([b, u.by === who ? (u.kind === "Ban" ? "Banning" : "Picking") : "Waiting", WHITE, u.by === who ? 1 : FAINT]); });
    if (on) B(115, y, 621 * on, 72, WHITE, 0.1); if (on > 0 && on < 1) B(115 + 621 * on - 10, y, 10, 72, WHITE, 0.8 * (1 - on)); said.push([SET - 0.35, ""]);
    const clean = said.filter((s, i) => i === 0 || s[1] !== said[i - 1][1]); roll(clean, 692, y + 36, 28, t, 2);
    if (on >= 1) { const w = widthOf("Banning", 28); for (let j = 0; j < 3; j++) B(692 - w + j * 18, y + 57, 12, 4, WHITE, 0.25 + 0.75 * Math.max(0, Math.sin(t * 6 - j * 0.9))); }
  });
  const says = [[START, "Pick one chart", "You won the coin flip. Your pick can't be banned."], [begins(1), "Kaito_Mochi is picking", "Their pick can't be banned."], [begins(2), "Kaito_Mochi is banning", "Picked charts are safe."], [begins(3), "Ban one chart", "Picked charts are safe. At 0 one is banned at random."], [SET - 0.35, "The songs are set", "Picks are played in order, the decider last."]];
  plate(780, 832, 1080, 128, out5(seg(t, START - 0.15, START + 0.3))); if (turn) { const kc = out5(seg(t, START - 0.1, START + 0.3)); plate(2037, 792, 320, 118, kc); }
  const m = says.findLastIndex((s) => t >= s[0]); if (m >= 0) { const [b, a1, a2] = says[m]; if (m > 0 && t < b + 0.3) { const g = out(seg(t, b, b + 0.2)); alpha(1 - g, () => shift(0, 34 * g, () => { T(says[m - 1][1], 790, 874, 44); T(says[m - 1][2], 790, 926, 28, WHITE, FAINT); })); } letters(a1, 790, 874, 44, t, b + 0.06, { step: 0.014 }); roll([[b + 0.18, a2, WHITE, FAINT]], 790, 926, 28, t); }
  if (turn && t > START) { const num = Math.ceil(left - 1e-6), u2 = num - left, k = n === 2 && left > 5 ? 1 : out5(clamp(u2 / 0.22)), ink = late ? SOFT : WHITE; at(W - 250, H - 846, 1 + (late ? 0.32 * (1 - out(beat)) : 0), () => line(W - 330, 846, 160, 84, () => { if (k < 1 && num < 30) T(String(num + 1), W - 250, 846 - 90 * k, 84, ink, 1 - k, 1); T(String(num), W - 250, 846 + 90 * (1 - k), 84, ink, k, 1); })); if (late) { const q = seg(beat, 0, 0.7); c.save(); c.strokeStyle = rgb(SOFT, 0.6 * (1 - q)); c.lineWidth = 4; shape(W - 250 - 60 - 40 * q, H - 846 - 55 - 18 * q, 150 + 80 * q, 110 + 36 * q); c.stroke(); c.restore(); } }
  TURN.forEach((u, i) => { if (u.by === "me" && t >= begins(i) && t < u.done + 0.6) go(t, u.kind, { from: begins(i) + 0.1, lit: u.chosen, pressed: u.done - 0.06, colour: u.kind === "Ban" ? DANGER : GREEN, ink: u.kind === "Ban" ? WHITE : DARK, gone: u.done + 0.2 }); });
  go(t, "Continue", { from: SET + 0.35 });
}

// the end of a match ------------------------------------------------------------------------------------------------------
// the two totals race song by song, then who won is told, and everything flies to alpha.3's result screen
const PLAYED = [["Paper Lanterns", "IN 15.4", "lantern", "me", 99.10, 99.62], ["Red Shift Parade", "AT 16.6", "shift", "them", 99.54, 98.85], ["Violet Engine", "AT 16.9", "violet", null, 99.12, 99.20]];
const COUNT = [[1.05, 0.5], [1.8, 0.5], [2.55, 1.05]], TOLD = 3.95, GOHOME = TOLD + 1.05, HOME = GOHOME + 0.5; // when each song is counted and for how long
function total(u, who, winner) { // so far, of who's
  const col = (who === winner) ? 4 : 5; return PLAYED.reduce((sum, p, i) => sum + p[col] * (i === 2 ? out5 : out)(seg(u, COUNT[i][0], COUNT[i][0] + COUNT[i][1])), 0);
}
function ending(u, winner, calm) {
  const loser = winner === "me" ? "them" : "me", home = both(seg(u, GOHOME, HOME)), told = out5(seg(u, TOLD, TOLD + (calm ? 0.6 : 0.3))), name = NAMES[winner][0];
  black();
  // gold and white shards thrown up by the winner, only on the winner's own phone
  if (!calm) for (let i = 0; i < 46; i++) { const life = 1.2 + rand(i + 7) * 0.9, k = seg(u, TOLD + rand(i) * 0.12, TOLD + life); if (k <= 0 || k >= 1) continue;
    const s = u - TOLD, side = i % 2 ? 1 : -1, x = 1200 + side * (560 + rand(i + 20) * 240) + side * (260 + rand(i + 40) * 760) * out(k), y = 520 - (150 + rand(i + 60) * 560) * out(seg(k, 0, 0.55)) + 420 * inn(k) + Math.sin(s * 3 + i) * 10, h = 10 + rand(i + 80) * 26; B(x, y, (18 + rand(i + 90) * 60) * Math.abs(Math.cos(s * (2 + rand(i) * 4) + i)) + 4, h, i % 3 ? GOLD : WHITE, 0.95 * (1 - k * k)); }
  // two lights crossing the screen as it's told
  if (!calm) for (const [late, y, h, way] of [[0, 398, 10, 1], [0.05, 800, 10, -1]]) { const k = out(seg(u, TOLD + late, TOLD + late + 0.55)); if (k > 0 && k < 1) B(way > 0 ? lerp(-1500, 2500, k) : lerp(2500, -1500, k), y, 1400, h, GOLD, 0.9 * (1 - k)); }

  // the title, and which song is being counted. its name becomes the winner's
  const size = 130;
  if (u < TOLD + 0.2) { const g = seg(u, TOLD - 0.12, TOLD + 0.06); alpha(1 - g, () => shift(0, 60 * g, () => { const w = widthOf("Total accuracy", 104); letters("Total accuracy", 1200 - w / 2, 190, 104, u, 0.42, { step: 0.02 }); })); }
  const line1 = out5(seg(u, 0.6, 1.0)) * (1 - out(seg(u, GOHOME - 0.05, GOHOME + 0.25))); B(1200 - 560 * line1, 282, 1120 * line1, 6, u > TOLD && !calm ? mix(WHITE, GOLD, told) : WHITE, 0.6 + 0.3 * told);
  if (u < TOLD + 0.4) roll([...PLAYED.map((p, i) => [COUNT[i][0] - 0.12, `${i + 1}   ${p[0]}`, i === 2 ? GOLD : WHITE, i === 2 ? 1 : 0.7]), [TOLD - 0.02, ""]], 1200, 344, 44, u, 1);
  if (u >= TOLD) {
    const w1 = widthOf(name, size), all = w1 + widthOf(" wins", size), kick = calm ? 1 : lerp(1.25, 1, out5(seg(u, TOLD, TOLD + 0.45))), s = lerp(size * kick, 84, home), x = lerp(1200 - (all * kick) / 2, 470, home), y = lerp(196, 246, home);
    letters(name, x, y, s, u, TOLD + 0.02, { step: calm ? 0.03 : 0.012 }); alpha(1 - seg(home, 0, 0.35), () => letters(" wins", x + widthOf(name, s), y, s, u, TOLD + 0.02 + name.length * (calm ? 0.03 : 0.012), { step: calm ? 0.03 : 0.012 }));
  }

  // the two totals. a pale plate goes to who leads after each song, the white one only to the winner
  [winner, loser].sort((a) => (a === "me" ? -1 : 1)).forEach((who, i) => {
    const last = who === winner ? 0 : 1, k = lerp(1.25, 1, home), from = 0.55 + i * 0.09, shown = out5(seg(u, from, from + 0.45)); if (shown <= 0) return;
    const y0 = 440 + i * 176, x0 = 1200 - 625 + 20 - i * 47, x = lerp(x0, 108 - last * 34, home), y = lerp(y0, 480 + last * 132, home), w = 1000 * k, h = 120 * k, mine = total(u, who, winner), theirs = total(u, who === winner ? loser : winner, winner);
    const kick = who === winner && !calm ? 1 + 0.05 * Math.sin(seg(u, TOLD, TOLD + 0.35) * 3.14) : 1;
    let leads = 0; COUNT.slice(0, 2).forEach(([a, b], n) => { const e = a + b, col = who === winner ? 4 : 5, sum = PLAYED.slice(0, n + 1).reduce((v, p) => v + p[col] - p[9 - col], 0), next = n ? TOLD : COUNT[1][0] + COUNT[1][1]; const on = out5(seg(u, e - 0.05, e + 0.25)) * (1 - seg(u, next - 0.05, next + 0.15)); if (sum > 0) leads = Math.max(leads, on); });
    const plain = (ink, a, gold) => { face(who, x + 18 * k, y + h / 2, 76 * k); T(NAMES[who][0], x + 116 * k, y + h / 2, 42 * k, ink); T(digits(mine), x + (712 + 240) * k, y + h / 2, 68 * k, ink, a, 2); };
    at(x + w / 2, H - y - h / 2, kick, () => opened(x, y, w, h, shown, () => {
      B(x, y, w, h, WHITE, 0.07); plain(WHITE, 0.85); if (leads > 0) { B(x, y, w * leads, h, WHITE, 0.13); B(x, y, 10 * k, h, WHITE, 0.9 * leads); }
      if (who === winner && told > 0) within(x, y, w * told, h, () => { B(x, y, w, h, WHITE); plain(BLACK, 1); if (told < 1) B(x + w * told - 14, y, 14, h, calm ? [190, 190, 190] : GOLD); });
      if (who === winner && !calm) { light(x, y, w, h, seg(u, TOLD + 0.2, TOLD + 0.8), 0.5, 160); }
    }));
    COUNT.forEach(([a, b], n) => { const g = out5(seg(u, a - 0.05, a + 0.2)), gone = both(seg(u, a + b - 0.1, a + b + 0.15)); if (g > 0 && gone < 1) alpha(g * (1 - gone), () => T(`+${digits(PLAYED[n][who === winner ? 4 : 5])}`, x + w + 34 - 70 * gone + 40 * (1 - g), y + h / 2, 46, n === 2 ? GOLD : WHITE)); }); // the song's own, going into the total
    if (who === winner && !calm) { rays(x, y, w, h, seg(u, TOLD, TOLD + 0.7), GOLD, 17, 8, 420); around(x - 8, y - 8, w + 16, h + 16, out(seg(u, TOLD, TOLD + 0.4)) * (1 - seg(u, TOLD + 0.55, TOLD + 0.8)) , GOLD, 5); }
  });
  if (u < GOHOME) return;

  // who won, as alpha.3 has it
  const f = GOHOME + 0.12, open1 = open(136, 110, 290, 300, DARK, 1, u, f, { last: 0.5 }); opened(136, 110, 290, 300, open1, () => cover(winner === "me" ? "a" : "b", 136, H - 410, 290, 300, { zoom: lerp(1.4, 1.02, out(seg(u, f, f + 1))) }));
  if (!calm) light(136, 110, 290, 300, seg(u, f + 0.5, f + 1.1), 0.6, 110);
  const cr = seg(u, HOME + 0.05, HOME + 0.4); if (cr > 0) at(520, H - 160, lerp(1.7, 1, back(cr)), () => icon("crown", 490, H - 160 - 30 + 70 * (1 - back(cr)), 60, GOLD, seg(cr, 0, 0.3)), lerp(-0.35, 0, back(cr)));
  if (!calm) { const q = seg(u, HOME + 0.3, HOME + 0.75); if (q > 0 && q < 1) for (let i = 0; i < 7; i++) { const a = Math.PI + (Math.PI * (i + 0.5)) / 7, r = 46 + 60 * out(q); c.save(); c.strokeStyle = rgb(GOLD, 1 - q); c.lineWidth = 4; c.beginPath(); c.moveTo(520 + Math.cos(a) * r, 160 + Math.sin(a) * r); c.lineTo(520 + Math.cos(a) * (r + 18 * (1 - q)), 160 + Math.sin(a) * (r + 18 * (1 - q))); c.stroke(); c.restore(); } }
  if (u > HOME - 0.05) roll([[HOME - 0.05, `wins by ${digits(0.09 * out(seg(u, HOME, HOME + 0.6)))}`]], 452, 336, 44, u);
  // the songs, one after another
  PLAYED.forEach(([title, lv, art, by, a, b], i) => {
    const x = 1250 - lean(158 * i), y = 230 + 158 * i, from = GOHOME + 0.18 + i * 0.1, k = out5(seg(u, from, from + 0.5)), mine = winner === "me" ? [a, b] : [b, a]; open(x, y, 1080, 138, WHITE, 0.07, u, from, { last: 0.5, right: true });
    opened(x, y, 1080, 138, k, () => {
      cover(art, x, H - y - 138, 180, 138, { zoom: lerp(1.5, 1.05, out(seg(u, from, from + 0.9))) }); const left = x + 186; letters(title, left, y + 43, 36, u, from + 0.2, { step: 0.01 });
      const tag = from + 0.3, o = out5(seg(u, tag, tag + 0.3)); opened(left - 2, y + 81, 108, 40, o, () => { B(left - 2, y + 81, 108, 40, lv.startsWith("AT") ? [74, 74, 82] : [196, 59, 51]); T(lv, left - 2 + 49, y + 101, 24, WHITE, 1, 1); });
      if (by) { alpha(o, () => face(by, left + 116, y + 101, 38)); roll([[tag + 0.05, "Pick", WHITE, 0.5]], left + 164, y + 101, 26, u); } else roll([[tag + 0.05, "Decider", GOLD]], left + 116, y + 101, 26, u);
      mine.forEach((v, n) => { if (u > from + 0.25) roll([[from + 0.25 + n * 0.06, digits(v * out5(seg(u, from + 0.25, from + 0.8))), WHITE, v < mine[1 - n] ? 0.5 : 1]], x + [860, 1030][n], y + 69, 36, u, 2); });
    }, true);
  });
  ["me", "them"].forEach((who, i) => { const k = back(seg(u, HOME + 0.1 + i * 0.07, HOME + 0.4 + i * 0.07)); if (u > HOME + 0.1 + i * 0.07) at(1250 + [860, 1030][i] - 72, H - 190, k || 0.001, () => face(who, 1250 + [860, 1030][i] - 96, 190, 48)); });
  // the foot
  roll([[HOME + 0.1, "3 songs, constant 15.0 - 16.9", WHITE, 0.8]], 80, 942, 30, u);
  [[W - 590, 270, "refresh-cw", "Rematch"], [W - 310, 360, "arrow-left", "Back to 1v1"]].forEach(([x, w, sign, label], i) => { const from = HOME + 0.05 + (1 - i) * 0.09, k = open(x, 870, w, 144, WHITE, 1, u, from, { right: true }), mid = x + (w - lean(144)) / 2; opened(x, 870, w, 144, k, () => { alpha(seg(u, from + 0.15, from + 0.35), () => icon(sign, mid - 30, H - 924 - 30, 60, BLACK)); roll([[from + 0.2, label, BLACK]], mid, 976, 26, u, 1); if (!calm) light(x, 870, w, 144, seg(u, from + 0.5, from + 1.1), 0, 0); }, true); });
}

const finger = (t) => { const press = (x, y, when) => tap(t, x, H - y, when); press(W - 250, 974, MINE); TURN.forEach((u) => { if (u.chosen) { press(218 + u.card * 428 + 120, 440, u.chosen); press(W - 250, 974, u.done - 0.06); } }); };
const CAPTIONS = [[0, "Phòng chờ", "khung mở ra theo cạnh nghiêng, chữ trồi lên từng dòng, số chạy tới giá trị thật"], [SWEEP, "Mở màn", "ba vệt trắng quét qua, tên màn hiện lớn, tung đồng xu chạy qua lại giữa hai người"],
  [FLY + 0.2, "Vào ban/pick", "tên hai người bay về chỗ, bài mở ra lần lượt, đồng hồ đầy dần"], [TURN[0].chosen - 0.3, "Chọn", "viền chạy quanh bài, màu chảy vào nút, nhãn Pick rơi xuống, ô trắng trượt sang lượt sau"],
  [begins(1) + 0.4, "Lượt đối thủ", "chữ cũ trồi lên, chữ mới thay vào, ba vạch chạy khi họ đang nghĩ"], [begins(2) + 0.4, "Sắp hết giờ", "5 giây cuối đồng hồ và thanh giờ đập đỏ (đoạn này tua nhanh)"], [TURN[2].done - 0.1, "Cấm", "dấu X vẽ từng nét, bài rung rồi tối đi, nhãn Ban rơi xuống"], [SET - 0.1, "Bài quyết định", "viền vàng chạy quanh, vệt sáng quét qua"], [AFTER, "Cộng điểm", "Acc từng bài chảy vào tổng, ai đang dẫn thì hàng sáng hơn (3 bài đánh xong mới tới màn này)"], [AFTER + TOLD - 0.1, "Chiến thắng", "ô trắng lấp đầy người thắng, mảnh vàng bắn lên"], [AFTER + GOHOME + 0.1, "Về màn kết quả", "đúng bố cục alpha.3: vương miện rơi xuống, từng bài mở ra"], [LOSS, "Máy của người thua", "cùng trình tự nhưng lặng hơn, không bắn mảnh vàng"]];
/** what's heard: [second, sound, how loud] */
const counting = (from, ...songs) => songs.flatMap((n) => Array.from({ length: n === 2 ? 9 : 6 }, (_, i) => [from + COUNT[n][0] + COUNT[n][1] * (i / (n === 2 ? 9 : 6)) ** 1.5, "tick", 0.7]));
const HEARD = [[THEIRS, "ready"], [MINE, "ready"], [SWEEP - 0.05, "sweep"], ...FLIPS.slice(0, -1).map((f) => [f, "tick"]), [LAND, "ready"], [TURN[0].done, "pick"], [TURN[1].done, "pick"], ...[5, 4, 3].map((s) => [begins(2) + 1.1 + (5 - s), "last"]), [TURN[2].done, "ban"], [TURN[3].done, "ban"], [SET, "pick", 0.8],
  [AFTER - 0.05, "sweep"], ...counting(AFTER, 0, 1, 2), [AFTER + TOLD - 1.45, "rise"], [AFTER + TOLD, "win"], [LOSS - CUT + TOLD, "lose"]];
function film(t) {
  const cover1 = SWEEP + 0.36; if (t >= cover1 && t < AFTER + 0.36) behind(t); else black();
  if (t < cover1) room(t); else if (t < FLY + 0.45) { if (t >= BOARD) board(t); way(t); } else if (t < AFTER) board(t); else if (t < LOSS) { if (t < AFTER + 0.36) board(t); else ending(t - AFTER, "me"); } else ending(t - LOSS + CUT, "them", true);
  sweep(t, SWEEP); sweep(t, AFTER); finger(t); if (t > LOSS - 0.2) { const k = seg(t, LOSS - 0.2, LOSS + 0.2); if (k < 1) { c.fillStyle = `rgba(0,0,0,${1 - Math.abs(k * 2 - 1)})`; c.fillRect(0, 0, W, H); } }
  c.fillStyle = "#10141c"; c.fillRect(0, H, W, CAP); c.fillStyle = rgb(GOLD); c.fillRect(0, H, 10, CAP);
  const [, name, note] = CAPTIONS.findLast((l) => t >= l[0]), w = text(name, 40, -CAP / 2, 38, GOLD); text(note, 64 + w, -CAP / 2, 32, WHITE, 0.85);
}

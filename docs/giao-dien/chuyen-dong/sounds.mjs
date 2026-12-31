// the mod's sounds, layered from recordings in the public domain (their list is in README.md):
//   SOURCES=<folder with the packs> node sounds.mjs each <a|b> <folder>             one .wav of each
//   SOURCES=<folder with the packs> node sounds.mjs track <a|b> <scenes> <out.wav>  what a film's HEARD says
import fs from "node:fs";
import { execFileSync } from "node:child_process";
const RATE = 44100, SOURCES = process.env.SOURCES, dir = import.meta.dirname;
const PING = (n) => `ping/x/pings and scrapes/pings and scrapes - Marker #${n}.wav`, KUI = (n) => `kui/x/Audio/${n}.ogg`, KSF = (n) => `ksf/x/Audio/${n}.ogg`;

const loaded = {};
function load(file) { // both channels, its loudest at 1, from where it starts
  if (loaded[file]) return loaded[file];
  const b = execFileSync("ffmpeg", ["-v", "error", "-i", `${SOURCES}/${file}`, "-t", "9", "-ac", "2", "-ar", String(RATE), "-f", "f32le", "-"], { maxBuffer: 1 << 27 });
  const all = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~7))), n = all.length / 2; let top = 0; for (const v of all) top = Math.max(top, Math.abs(v));
  let first = 0; while (first < n && Math.abs(all[first * 2]) < top * 0.02 && Math.abs(all[first * 2 + 1]) < top * 0.02) first++;
  return (loaded[file] = [0, 1].map((c) => Float32Array.from({ length: n - first }, (_, i) => all[(first + i) * 2 + c] / top)));
}
/** a two-pole filter, run once over a channel */
function filter(a, type, hz, q = 0.707) {
  const w = (2 * Math.PI * Math.min(hz, RATE * 0.45)) / RATE, s = Math.sin(w) / (2 * q), c = Math.cos(w), up = type === "low", b0 = (up ? 1 - c : 1 + c) / 2, b1 = up ? 1 - c : -(1 + c), g = 1 + s;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < a.length; i++) { const x = a[i], y = (b0 * x + b1 * x1 + b0 * x2 + 2 * c * y1 - (1 - s) * y2) / g; x2 = x1; x1 = x; y2 = y1; y1 = y; a[i] = y; } return a;
}
/** one layer: where it starts, how loud, its speed (which is its pitch), what's cut, how it's faded, and whether it's backwards */
function layer(to, { file, at = 0, loud = 1, speed = 1, from = 0, lasts = 9, low, high, fadeIn = 0, fadeOut = 0.02, reverse = false, pan = 0 }) {
  load(file).forEach((a, c) => {
    const n = Math.min(Math.floor((a.length - from * RATE) / speed) - 1, Math.round(lasts * RATE)), b = new Float32Array(Math.max(0, n));
    for (let i = 0; i < n; i++) { const p = from * RATE + i * speed, k = Math.floor(p); b[i] = a[k] + (a[k + 1] - a[k]) * (p - k); }
    if (reverse) b.reverse(); if (low) filter(b, "low", low); if (high) filter(b, "high", high);
    const start = Math.round(at * RATE), side = c ? 1 + Math.min(0, pan) : 1 - Math.max(0, pan);
    for (let i = 0; i < n; i++) { const j = start + i; if (j < 0 || j >= to[c].length) continue; to[c][j] += b[i] * loud * side * Math.min(1, fadeIn ? i / (fadeIn * RATE) : 1) * Math.min(1, (n - i) / (fadeOut * RATE)); }
  });
}
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } for (let l = 2; l <= n; l <<= 1) { const h = l >> 1, wr = Math.cos((-2 * Math.PI) / l), wi = Math.sin((-2 * Math.PI) / l); for (let i = 0; i < n; i += l) { let c = 1, s = 0; for (let k = 0; k < h; k++) { const p = i + k, q = p + h, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; const t = c * wr - s * wi; s = c * wi + s * wr; c = t; } } } }
/** a hall: what's heard after, made of noise that dies away and darkens */
let seed = 7; const noise = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; };
function hall(dry, { wet = 0.2, seconds = 1.4, dark = 5200, ahead = 0.014 } = {}) {
  let size = 1; while (size < dry[0].length + seconds * RATE) size <<= 1;
  return dry.map((a) => {
    const tail = new Float32Array(Math.round(seconds * RATE)); let v = 0; for (let i = Math.round(ahead * RATE); i < tail.length; i++) { const u = i / tail.length, k = 1 - Math.exp((-2 * Math.PI * dark * (1 - 0.8 * u)) / RATE); v += k * (noise() - v); tail[i] = v * Math.exp(-6.2 * u); } filter(tail, "high", 180);
    const e = Math.sqrt(tail.reduce((s, x) => s + x * x, 0)), ar = new Float64Array(size), ai = new Float64Array(size), br = new Float64Array(size), bi = new Float64Array(size); a.forEach((x, i) => { ar[i] = x; }); tail.forEach((x, i) => { br[i] = x / e; }); fft(ar, ai); fft(br, bi);
    for (let i = 0; i < size; i++) { const x = ar[i] * br[i] - ai[i] * bi[i]; ai[i] = -(ar[i] * bi[i] + ai[i] * br[i]); ar[i] = x; } fft(ar, ai); return a.map((x, i) => x + (wet * ar[i]) / size);
  });
}
/** made as loud as asked on a phone, whose speaker has nothing under 250 Hz: decibels over its loudest 0.2 seconds. then softly limited */
function finish(a, decibels, fade = 0.12) {
  let best = 0; const heard = a.map((c) => filter(filter(Float32Array.from(c), "high", 250), "high", 250)), step = Math.round(0.05 * RATE);
  for (let i = 0; i < a[0].length; i += step) { let sum = 0; for (const c of heard) for (let k = i; k < Math.min(c.length, i + 4 * step); k++) sum += c[k] ** 2; best = Math.max(best, sum / (8 * step)); }
  const gain = 10 ** (decibels / 20) / Math.sqrt(best); let top = 0; for (const c of a) for (const x of c) top = Math.max(top, Math.abs(x * gain)); a.top = top;
  return Object.assign(a.map((c) => c.map((x, i) => Math.tanh(x * gain * 1.05) * 0.9 * Math.min(1, (c.length - i) / (fade * RATE)))), { top });
}
const make = (seconds, decibels, room, layers) => { const to = [0, 1].map(() => new Float32Array(Math.round(seconds * RATE))); layers.forEach((l) => layer(to, l)); return finish(hall(to, room), decibels); };

const SUB = { file: KSF("impactMetal_001") }, BOOM = { file: "boom/a.wav" }, WIND = { file: "whoosh/a.wav" };
export const SETS = {
  // a: glass and air. light, clean, a lot of room
  a: {
    tick: () => make(0.14, -36, { wet: 0.1, seconds: 0.5 }, [{ file: KUI("tick_002"), loud: 0.8 }, { file: KUI("glass_005"), loud: 0.25, speed: 1.5, high: 1500 }]),
    sweep: () => make(1.3, -29, { wet: 0.25, seconds: 1.2 }, [{ ...WIND, from: 0.75, lasts: 1.1, speed: 1.35, loud: 1, high: 220, fadeIn: 0.25, fadeOut: 0.6 }, { file: "s100b/x/sfx100v2_air_02.ogg", at: 0.12, loud: 0.35, speed: 0.9, low: 7000, fadeOut: 0.3 }]),
    ready: () => make(1.2, -26, { wet: 0.3, seconds: 1.4 }, [{ file: "s100/x/glass_04.ogg", loud: 0.6, speed: 0.8, low: 7000 }, { file: "s100/x/switch_01.ogg", loud: 0.7 }, { ...SUB, loud: 0.35, speed: 1.6 }, { file: PING(2), loud: 0.16, speed: 0.75, high: 400, lasts: 0.9, fadeOut: 0.6 }]),
    pick: () => make(1.9, -21, { wet: 0.32, seconds: 1.7 }, [{ ...WIND, at: 0, from: 0.7, lasts: 0.2, speed: 2.4, loud: 0.5, high: 400, fadeIn: 0.12, fadeOut: 0.05 }, { ...SUB, at: 0.13, loud: 0.6, speed: 1.4 }, { file: "s100/x/slam_03.ogg", at: 0.13, loud: 0.55, low: 1800 }, { file: "s100/x/glass_04.ogg", at: 0.13, loud: 0.5, speed: 0.66 }, { file: "s100b/x/sfx100v2_stones_01.ogg", at: 0.13, loud: 0.3, speed: 0.8 }, { file: PING(2), at: 0.135, loud: 0.3, speed: 0.75, high: 300, lasts: 1.5, fadeOut: 0.9 }, { file: PING(2), at: 0.135, loud: 0.14, speed: 1.5, high: 900, lasts: 1.2, fadeOut: 0.9, pan: 0.4 }]),
    ban: () => make(1.7, -20, { wet: 0.24, seconds: 1.5, dark: 3600 }, [{ file: PING(9), at: 0.03, loud: 0.5, speed: 1.15, high: 900, pan: -0.4 }, { file: PING(9), at: 0.13, loud: 0.55, speed: 0.9, high: 700, pan: 0.4 }, { ...SUB, at: 0.15, loud: 0.6, speed: 1.2 }, { file: "s100/x/metal_08.ogg", at: 0.15, loud: 0.5, speed: 0.9, low: 2500 }, { file: "bang/x/cannon_04.ogg", at: 0.14, loud: 0.4, speed: 1, low: 3500 }, { file: "glass/a.wav", at: 0.12, loud: 0.42, speed: 0.72, high: 500, low: 7500, fadeOut: 0.5 }]),
    last: () => make(0.4, -28, { wet: 0.12, seconds: 0.7 }, [{ ...SUB, loud: 0.4, speed: 1.8 }, { file: "s100/x/hit_03.ogg", loud: 0.5, low: 3000 }, { file: KUI("tick_002"), loud: 0.5, speed: 0.8 }]),
    rise: () => make(1.5, -27, { wet: 0.2, seconds: 1 }, [{ file: PING(2), from: 0, lasts: 1.45, speed: 1.5, reverse: true, loud: 0.8, high: 350, fadeOut: 0.03 }, { ...WIND, from: 0.1, lasts: 1.45, speed: 0.85, loud: 0.5, high: 500, fadeIn: 0.9, fadeOut: 0.03 }]),
    win: () => make(4.2, -16, { wet: 0.42, seconds: 2.8, dark: 6500 }, [{ ...BOOM, loud: 0.22, speed: 2 }, { ...SUB, loud: 0.45, speed: 1.3 }, { file: "bang/x/cannon_02.ogg", loud: 0.8, speed: 0.8, low: 3000 }, { file: "bang/x/bang_09.ogg", loud: 0.6, speed: 0.8, low: 5000 }, { file: PING(5), loud: 0.5, speed: 0.75, high: 250, fadeOut: 1.2 }, { file: PING(2), loud: 0.5, speed: 0.75, high: 250, fadeOut: 1.5 }, { file: PING(2), loud: 0.42, speed: 1.125, high: 400, fadeOut: 1.5, pan: -0.4 }, { file: PING(2), loud: 0.2, speed: 1.5, high: 600, fadeOut: 1.5, pan: 0.4 }, { file: "glass/a.wav", at: 0.03, loud: 0.3, speed: 1.1, high: 2200, fadeOut: 0.4 }, { ...WIND, from: 1.3, lasts: 2.4, speed: 0.9, loud: 0.22, high: 700, fadeOut: 2.2 }]),
    lose: () => make(2.8, -23, { wet: 0.4, seconds: 2.2, dark: 2200 }, [{ ...SUB, loud: 0.9, speed: 0.8 }, { file: PING(2), loud: 0.4, speed: 0.5, low: 1500, high: 120, fadeOut: 1.4 }, { file: "s100/x/slam_03.ogg", loud: 0.35, speed: 0.75, low: 700 }]),
  },
  // b: metal and weight. darker, more of a film's
  b: {
    tick: () => make(0.14, -36, { wet: 0.08, seconds: 0.4 }, [{ file: "mw/x/hammer_04.ogg", loud: 0.7, speed: 1.3, high: 1200, lasts: 0.06 }, { file: KUI("click_005"), loud: 0.5 }]),
    sweep: () => make(1.3, -29, { wet: 0.2, seconds: 1.3, dark: 3000 }, [{ file: "sf60/x/sfx_13a.ogg", at: 0.1, loud: 0.5, speed: 0.6, low: 5000, fadeOut: 0.2 }, { ...WIND, from: 0.8, lasts: 1, speed: 1.1, loud: 0.9, low: 2600, fadeIn: 0.25, fadeOut: 0.5 }, { file: KSF("forceField_001"), at: 0.1, loud: 0.5, speed: 0.7 }]),
    ready: () => make(1.1, -26, { wet: 0.2, seconds: 1.2, dark: 3200 }, [{ file: "mw/x/metal_hit_04.ogg", loud: 0.55, speed: 0.75 }, { file: "sf50/x/terminal_05.ogg", at: 0.05, loud: 0.16, speed: 0.7 }, { ...SUB, loud: 0.45, speed: 1.5 }, { file: "s100/x/slam_05.ogg", loud: 0.35, speed: 0.9, low: 4000 }]),
    pick: () => make(1.8, -21, { wet: 0.22, seconds: 1.5, dark: 3400 }, [{ file: "sf60/x/sfx_05a.ogg", at: 0.03, loud: 0.6, speed: 0.85 }, { file: "mw/x/metal_slam_01.ogg", at: 0.06, loud: 0.8, speed: 0.85 }, { ...SUB, at: 0.06, loud: 0.6, speed: 1.3 }, { file: "s100/x/slam_07.ogg", at: 0.06, loud: 0.5, speed: 0.85 }, { file: KSF("forceField_003"), at: 0.06, loud: 0.25, speed: 1.1 }, { file: PING(13), at: 0.07, loud: 0.16, speed: 0.6, high: 300, low: 5000, lasts: 1.4, fadeOut: 0.9 }]),
    ban: () => make(1.8, -20, { wet: 0.2, seconds: 1.5, dark: 2600 }, [{ file: "sf60/x/sfx_22a.ogg", at: 0, loud: 0.35, speed: 0.9 }, { file: "sf60/x/sfx_22a.ogg", at: 0.1, loud: 0.4, speed: 0.7 }, { file: KSF("explosionCrunch_000"), at: 0.14, loud: 0.9, speed: 0.85, low: 2800 }, { file: "s100/x/metal_08.ogg", at: 0.14, loud: 0.8, speed: 0.65 }, { file: "s100/x/slam_06.ogg", at: 0.14, loud: 0.6, speed: 0.75 }, { ...SUB, at: 0.14, loud: 0.6, speed: 1.1 }]),
    last: () => make(0.45, -28, { wet: 0.12, seconds: 0.7, dark: 2500 }, [{ ...SUB, loud: 0.4, speed: 1.6 }, { file: "s100/x/slam_04.ogg", loud: 0.5 }, { file: "mw/x/metal_hit_04.ogg", loud: 0.3, speed: 0.6, low: 3000 }]),
    rise: () => make(1.5, -27, { wet: 0.15, seconds: 1, dark: 3000 }, [{ file: PING(13), lasts: 1.45, speed: 1, reverse: true, loud: 0.6, low: 5000, high: 200, fadeOut: 0.03 }, { file: "sf60/x/sfx_16b.ogg", lasts: 1.45, speed: 0.7, loud: 0.6, fadeIn: 0.6, fadeOut: 0.04 }]),
    win: () => make(4.2, -16, { wet: 0.32, seconds: 2.8, dark: 3600 }, [{ ...BOOM, loud: 0.35, speed: 1.8 }, { file: KSF("explosionCrunch_002"), loud: 0.7, speed: 0.8, low: 5000 }, { file: "s100/x/slam_06.ogg", loud: 0.7, speed: 0.7 }, { file: "bang/x/cannon_01.ogg", loud: 0.6, speed: 0.75 }, { ...SUB, loud: 0.45, speed: 1.2 }, { file: "s100/x/gong_01.ogg", loud: 0.2, speed: 0.42, lasts: 2.6, fadeOut: 1.8 }, { file: PING(13), loud: 0.35, speed: 0.6, high: 160, low: 6500, fadeOut: 1.6 }, { file: "sf60/x/sfx_18b.ogg", loud: 0.28, speed: 0.8, low: 7000, fadeOut: 1 }]),
    lose: () => make(2.8, -23, { wet: 0.3, seconds: 2.2, dark: 1600 }, [{ file: KSF("lowFrequency_explosion_001"), loud: 0.8 }, { ...SUB, loud: 0.8, speed: 0.7 }, { file: "s100/x/gong_01.ogg", loud: 0.16, speed: 0.3, low: 1300, lasts: 2.2, fadeOut: 1.6 }, { file: "s100/x/slam_03.ogg", loud: 0.5, speed: 0.7, low: 1200 }]),
  },
};
export function wav(a) {
  const n = a[0].length, b = Buffer.alloc(44 + n * 4); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 4, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) for (const c of [0, 1]) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, a[c][i])) * 32767), 44 + i * 4 + c * 2); return b;
}
const [mode, set, first, second] = process.argv.slice(2), sounds = SETS[set];
if (mode === "each") { fs.mkdirSync(first, { recursive: true }); for (const [name, fn] of Object.entries(sounds)) { const a = fn(); fs.writeFileSync(`${first}/${name}.wav`, wav(a)); console.log(set, name.padEnd(6), "loudest before the limiter", a.top.toFixed(2)); } }
if (mode === "track") {
  const { HEARD, TOTAL } = new Function(`${fs.readFileSync(`${dir}/lib.js`, "utf8")}\n${fs.readFileSync(`${dir}/${first}`, "utf8")}\nreturn { HEARD, TOTAL }`)();
  const all = [0, 1].map(() => new Float32Array(Math.ceil(TOTAL * RATE))), made = {};
  for (const [at, name, loud = 1] of HEARD) { const a = (made[name] ??= sounds[name]()), from = Math.round(at * RATE); for (const c of [0, 1]) for (let i = 0; i < a[c].length && from + i < all[c].length; i++) if (from + i >= 0) all[c][from + i] += a[c][i] * loud; }
  let top = 0; for (const c of all) for (const x of c) top = Math.max(top, Math.abs(x)); if (top > 0.95) for (const c of all) for (let i = 0; i < c.length; i++) c[i] *= 0.95 / top;
  fs.writeFileSync(second, wav(all)); console.log("set", set, "seconds", TOTAL.toFixed(1), "sounds", HEARD.length, "loudest", top.toFixed(2));
}

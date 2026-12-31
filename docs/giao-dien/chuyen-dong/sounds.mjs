// the mod's sounds, made from nothing but sines and noise:
//   node sounds.mjs each <folder>   one .wav of each   |   node sounds.mjs track <scenes> <out.wav>   what a film's HEARD says
import fs from "node:fs";
const RATE = 44100, TAU = Math.PI * 2;
const blank = (seconds) => new Float32Array(Math.ceil(seconds * RATE));
let seed = 1; const noise = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; };
/** a tone from one pitch to another that dies away. more: how loud each harmonic is */
function tone(to, at, seconds, from, end, loud, { attack = 0.004, fall = 5, more = [1] } = {}) {
  let phase = 0; const first = Math.round(at * RATE), n = Math.round(seconds * RATE);
  for (let i = 0; i < n && first + i < to.length; i++) {
    const u = i / n; phase += (TAU * from * (end / from) ** Math.min(1, u * 3)) / RATE;
    const shape = Math.min(1, i / (attack * RATE)) * Math.exp(-fall * u) * Math.min(1, (1 - u) * 12);
    to[first + i] += loud * shape * more.reduce((sum, a, h) => sum + a * Math.sin(phase * (h + 1)), 0);
  }
}
/** noise through a band that slides from one pitch to another */
function swish(to, at, seconds, from, end, loud, { q = 1.4, peak = 0.3 } = {}) {
  let low = 0, band = 0, top = 0; const first = Math.round(at * RATE), n = Math.round(seconds * RATE), made = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = i / n, f = 2 * Math.sin((Math.PI * Math.min(7000, from * (end / from) ** u)) / RATE);
    low += f * band; band += f * (noise() - low - band / q);
    made[i] = band * (u < peak ? (u / peak) ** 1.5 : ((1 - u) / (1 - peak)) ** 1.8); top = Math.max(top, Math.abs(made[i]));
  }
  for (let i = 0; i < n && first + i < to.length; i++) to[first + i] += (made[i] / top) * loud; // loud is its loudest, like a tone's
}
/** a small room around it */
function room(from, wet = 0.18) {
  const out = Float32Array.from(from);
  for (const [ms, keep] of [[29.7, 0.72], [37.1, 0.7], [41.1, 0.68], [43.7, 0.66]]) { const d = Math.round((ms * RATE) / 1000), line = new Float32Array(from.length); for (let i = 0; i < from.length; i++) { line[i] = from[i] + (i >= d ? line[i - d] * keep : 0); if (i >= d) out[i] += (line[i - d] * wet) / 2; } }
  return out;
}
function level(a, peak) { const top = a.reduce((m, x) => Math.max(m, Math.abs(x)), 0), end = Math.min(a.length, RATE * 0.02); for (let i = 0; i < a.length; i++) a[i] *= (peak / top) * Math.min(1, (a.length - i) / end); return a; }
const BELL = [1, 0.32, 0.12, 0.06];

export const SOUNDS = {
  tick() { const a = blank(0.09); tone(a, 0, 0.06, 1900, 1700, 0.8, { attack: 0.001, fall: 7 }); swish(a, 0, 0.02, 5000, 5000, 0.4, { peak: 0.1 }); return level(a, 0.28); },
  ready() { const a = blank(0.9); tone(a, 0, 0.45, 659.3, 659.3, 0.6, { more: BELL }); tone(a, 0.085, 0.7, 987.8, 987.8, 0.7, { more: BELL }); return level(room(a), 0.5); },
  pick() { const a = blank(1.5); swish(a, 0, 0.16, 900, 6500, 0.35, { peak: 0.8 }); tone(a, 0.1, 0.4, 150, 62, 1, { fall: 4 }); [440, 659.3, 880, 1108.7].forEach((f, i) => tone(a, 0.1 + i * 0.022, 1.2, f, f, 0.42, { fall: 5.5, more: BELL })); return level(room(a, 0.22), 0.62); },
  // two slashes with the two strokes of the X, then the weight
  ban() { const a = blank(1.1); swish(a, 0.02, 0.13, 6500, 1200, 0.8, { peak: 0.25 }); swish(a, 0.12, 0.15, 5200, 700, 0.9, { peak: 0.2 }); tone(a, 0.15, 0.65, 120, 41, 1.2, { fall: 4.5, more: [1, 0.35, 0.2] }); [207.7, 220, 311.1].forEach((f) => tone(a, 0.15, 0.4, f, f * 0.94, 0.22, { fall: 6, more: [1, 0.5, 0.33, 0.25] })); return level(room(a, 0.14), 0.65); },
  win() { const a = blank(3.1); swish(a, 0, 0.3, 500, 7000, 0.3, { peak: 0.85 }); [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(a, 0.12 + i * 0.11, 0.8, f, f, 0.5, { more: BELL })); const at = 0.58; tone(a, at, 0.7, 130.8, 65.4, 1, { fall: 4 });
    [261.6, 392, 523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => { tone(a, at, 2.4, f, f, 0.3, { fall: 4.2, more: BELL }); tone(a, at, 2.4, f * 1.003, f * 1.003, 0.16, { fall: 4.2, more: BELL }); if (i > 3) tone(a, at + 0.16 * (i - 3), 1.4, f * 2, f * 2, 0.1, { fall: 5 }); }); return level(room(a, 0.26), 0.7); },
};
export function wav(a) {
  const b = Buffer.alloc(44 + a.length * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + a.length * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(a.length * 2, 40);
  a.forEach((x, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), 44 + i * 2)); return b;
}
const [mode, first, second] = process.argv.slice(2), dir = import.meta.dirname;
if (mode === "each") { fs.mkdirSync(first, { recursive: true }); for (const [name, make] of Object.entries(SOUNDS)) fs.writeFileSync(`${first}/${name}.wav`, wav(make())); }
if (mode === "track") {
  const { HEARD, TOTAL } = new Function(`${fs.readFileSync(`${dir}/lib.js`, "utf8")}\n${fs.readFileSync(`${dir}/${first}`, "utf8")}\nreturn { HEARD, TOTAL }`)();
  const all = blank(TOTAL), made = {}; for (const [at, name] of HEARD) { const a = (made[name] ??= SOUNDS[name]()), from = Math.round(at * RATE); for (let i = 0; i < a.length && from + i < all.length; i++) all[from + i] += a[i]; }
  const top = all.reduce((m, x) => Math.max(m, Math.abs(x)), 0); if (top > 0.95) for (let i = 0; i < all.length; i++) all[i] *= 0.95 / top; fs.writeFileSync(second, wav(all)); console.log("seconds", TOTAL, "sounds", HEARD.length, "loudest", top.toFixed(2));
}

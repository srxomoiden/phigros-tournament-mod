// a film of the mod's own code playing a made-up match, with its sounds: node film.mjs <out.mp4> [width] [fps]
// it needs Playwright, ffmpeg and a clone of Phigros++, as render.mjs
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { frames, HEIGHT, html, measure, STYLE } from "./draw.mjs";
import { MOD } from "./game.mjs";
import { KAITO, LUMI, rounds, SCENES, stage, state } from "./scenes.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const [out, width = 2400, fps = 30] = process.argv.slice(2).map((v, i) => (i ? Number(v) : v));
const PAGES = 4, SHOWN = 0.6; // how many pages draw at once, how much smaller the film is than the screen
const folder = fs.mkdtempSync(path.join(os.tmpdir(), "film-"));

// the clip's frames, for what's drawn to show the one that plays
execFileSync("ffmpeg", ["-v", "error", "-i", path.join(MOD, "lights.mp4"), "-q:v", "3", path.join(folder, "%d.jpg")]);
frames["lights.mp4"] = fs.readdirSync(folder).map((_, i) => `/${i + 1}.jpg`);

// the match -------------------------------------------------------------------------------------------------------------
const drawn = [], heard = []; // each frame as HTML, [second, sound, how loud]
let g, start = 0, finger;
async function phone(options) {
  if (g) g.close();
  g = await stage({ width, measure, moves: true, slides: true, ...options });
  g.tick(3); // its sounds are read
  start = g.heard.length;
}
function play(seconds) {
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    g.tick(1 / fps);
    const t = drawn.length / fps, sounds = g.heard;
    for (const s of sounds.slice(start)) heard.push([t, s.name, s.loud]);
    start = sounds.length;
    const k = finger && (t - finger.t) / 0.35;
    const touch = k >= 0 && k < 1 ? `<div style="left:${finger.x - 45}px;top:${finger.y - 45}px;width:90px;height:90px;border-radius:50%;background:rgba(255,255,255,${0.45 * (1 - k)});transform:scale(${0.6 + 0.6 * k})"></div>` : "";
    drawn.push(html(g.scan()) + touch);
  }
}
const tell = (message) => g.tell(message, 0);
function touch(x, y) {
  finger = { x, y, t: drawn.length / fps };
  if (!g.touch(x, HEIGHT - y)) throw new Error(`nothing to tap at ${x}, ${y}`);
}
const card = (i) => 218 + (i - 1) * ((width - 284 - 4 * 24) / 5 + 24) + 130;
const GO = [width - 250, 974];

const people = (me, them) => [{ ...LUMI, told: true, ready: me }, them && { ...KAITO, told: true, ready: them === 2 }];
const cards = (...states) => state("choosing").cards.map((c, i) => { const [now, by] = states[i].split(" "); return { ...c, state: now, ...(by && { by: Number(by) }) }; });
const board = (turn, left, ...states) => state("choosing", { turn, left, cards: cards(...states) });

await phone();
tell(state("waiting", { players: people(false, false), charts: 0, titles: 0 }));
play(1.8);
tell(state("waiting", { players: people(false, 1) }));
play(1.4);
tell(state("waiting", { players: people(false, 2) }));
play(1);
touch(...GO);
play(0.2);
tell(state("waiting", { players: people(true, 2) }));
play(1.2);
tell(board(1, 30_000, "open", "open", "open", "open", "open"));
play(5);
touch(card(2), 440);
play(1);
touch(...GO);
play(0.2);
tell(board(2, 30_000, "open", "pick 1", "open", "open", "open"));
play(2.6);
tell(board(3, 5_600, "open", "pick 1", "open", "pick 2", "open"));
play(3.4);
tell(board(4, 30_000, "open", "pick 1", "open", "pick 2", "ban 2"));
play(2);
touch(card(1), 440);
play(0.9);
touch(...GO);
play(0.2);
tell(state("ready", { left: 60_000, turn: 5, rounds: rounds(3), cards: cards("ban 1", "pick 1", "decider", "pick 2", "ban 2") }));
play(3);
touch(...GO);
play(0.3);
const last = (over) => ({ ...over, cards: cards("ban 1", "pick 1", "decider", "pick 2", "ban 2") });
tell(last(SCENES.between.state));
play(1.6);
tell(last(SCENES.won.state));
play(8);
await phone();
tell(last({ ...SCENES.between.state, you: 2 }));
play(0.6);
tell(last({ ...SCENES.won.state, you: 2 }));
play(7.6);
g.close();

// the picture -----------------------------------------------------------------------------------------------------------
const server = http.createServer((q, r) => {
  const file = path.join(folder, path.basename(q.url));
  if (q.url === "/") return r.writeHead(200, { "content-type": "text/html" }).end(`${STYLE}<div id="all" style="width:${width}px;height:${HEIGHT}px;transform:scale(${SHOWN});transform-origin:0 0;overflow:hidden;background:#0a0d11"></div>`);
  fs.existsSync(file) ? r.writeHead(200, { "content-type": "image/jpeg", "cache-control": "max-age=9999" }).end(fs.readFileSync(file)) : r.writeHead(404).end();
}).listen(0);
const size = [Math.round((width * SHOWN) / 2) * 2, Math.round((HEIGHT * SHOWN) / 2) * 2];
const browser = await chromium.launch();
await Promise.all(Array.from({ length: PAGES }, async (_, n) => {
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } });
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.evaluate(async (all) => {
    globalThis.kept = all.map((src) => Object.assign(new Image(), { src }));
    await Promise.all([document.fonts.load("20px Game"), ...kept.map((i) => i.decode())]);
  }, frames["lights.mp4"]);
  const film = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(fps), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
    "-pix_fmt", "yuv420p", "-threads", "1", path.join(folder, `part${n}.mp4`)], { stdio: ["pipe", "inherit", "inherit"] });
  for (let i = Math.round((drawn.length * n) / PAGES); i < Math.round((drawn.length * (n + 1)) / PAGES); i++) {
    await page.evaluate((h) => { document.getElementById("all").innerHTML = h; }, drawn[i]);
    film.stdin.write(await page.screenshot({ type: "jpeg", quality: 92 }));
  }
  film.stdin.end();
  await new Promise((done) => film.on("close", done));
}));
await browser.close();
server.close();

// the sounds, each where the mod played it ---------------------------------------------------------------------------------
fs.writeFileSync(path.join(folder, "parts.txt"), Array.from({ length: PAGES }, (_, n) => `file part${n}.mp4\n`).join(""));
const sounds = heard.flatMap(([, name]) => ["-i", path.join(MOD, "sounds", `${name}.ogg`)]);
const mixed = heard.map(([t, , loud], i) => `[${i + 1}:a]adelay=${Math.round(t * 1000)}:all=1,volume=${loud}[s${i}]`).join(";");
execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-i", path.join(folder, "parts.txt"), ...sounds, "-filter_complex",
  `${mixed};${heard.map((_, i) => `[s${i}]`).join("")}amix=inputs=${heard.length}:normalize=0,apad,alimiter[a]`, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", out]);
fs.rmSync(folder, { recursive: true });
console.log(`${(drawn.length / fps).toFixed(1)} seconds, ${heard.length} sounds: ${heard.map(([t, name]) => `${t.toFixed(1)} ${name}`).join(", ")}`);

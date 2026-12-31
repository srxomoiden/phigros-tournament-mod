// draws the moves of scenes.js, or of another file given last, with ffmpeg for a film:
//   node film.mjs still <second,second> <out prefix> [scenes]   |   node film.mjs film <out.mp4> <fps> [scenes]
// RESULT=<a picture of the mod's result screen> shows it at the end of alpha4.js
import fs from "node:fs";
import http from "node:http";
import { spawn, execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import os from "node:os";
const PHIGROSPP = process.env.PHIGROSPP ?? "/home/user/ggmolly/phigrosplusplus/phigrospp"; // a clone of its repository
const { chromium } = createRequire(import.meta.url)("playwright"); const dir = import.meta.dirname, [mode, a, b, scenes = "scenes.js"] = process.argv.slice(2);

const server = http.createServer((q, r) => { const f = q.url === "/saira.ttf" ? `${PHIGROSPP}/saira.ttf` : q.url === "/result.png" ? process.env.RESULT ?? "" : dir + decodeURI(q.url.split("?")[0]); if (!fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html" : f.endsWith(".js") ? "text/javascript" : "application/octet-stream" }).end(fs.readFileSync(f)); }).listen(0);
const icons = {};
for (const [, x, y, svg] of fs.readFileSync(`${PHIGROSPP}/lua/icons.lua`, "utf8").matchAll(/(?:\["([\w-]+)"\]|(\w+)) = \[\[([^]*?)\]\]/g)) icons[x ?? y] = svg;
const browser = await chromium.launch();
async function open(wide = 1600) {
  const p = await browser.newPage(); p.on("pageerror", (e) => { console.error(e.message); process.exit(1); });
  await p.goto(`http://localhost:${server.address().port}/page.html?${scenes}`);
  await p.evaluate(async ([wide, icons]) => {
    const f = new FontFace("Game", "url(saira.ttf)"); document.fonts.add(await f.load());
    const result = new Image(); result.src = "result.png"; await result.decode().then(() => { globalThis.RESULT = result; }, () => {});
    globalThis.ICONS = icons; P = PALETTES.soft; const k = document.getElementById("k"); k.width = wide; k.height = Math.round(((H + CAP) * wide) / W / 2) * 2; c = k.getContext("2d"); c.scale(wide / W, wide / W); pictures();
    globalThis.shot = (t, fn) => { c.save(); (fn ?? film)(t); c.restore(); return k.toDataURL("image/jpeg", 0.9).slice(23); };
  }, [wide, icons]);
  return p;
}
if (mode === "still") { const p = await open(); for (const t of a.split(",")) fs.writeFileSync(`${b}${t}.jpg`, Buffer.from(await p.evaluate((t) => shot(t), +t), "base64")); }
else {
  const parts = fs.mkdtempSync(os.tmpdir() + "/film-");
  const fps = +b, n = 4, p0 = await open(), total = await p0.evaluate(() => TOTAL), frames = Math.round(total * fps); console.log("seconds", total, "frames", frames);
  await Promise.all(Array.from({ length: n }, async (_, i) => { const p = i ? await open() : p0, from = Math.round((frames * i) / n), to = Math.round((frames * (i + 1)) / n);
    const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(fps), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-threads", "1", `${parts}/part${i}.mp4`], { stdio: ["pipe", "inherit", "inherit"] });
    for (let f = from; f < to; f += 10) for (const s of await p.evaluate(([f, to, fps]) => { const all = []; for (let i = f; i < Math.min(to, f + 10); i++) all.push(shot(i / fps)); return all; }, [f, to, fps])) if (!ff.stdin.write(Buffer.from(s, "base64"))) await new Promise((ok) => ff.stdin.once("drain", ok));
    ff.stdin.end(); await new Promise((ok) => ff.on("close", ok)); }));
  fs.writeFileSync(parts + "/parts.txt", Array.from({ length: n }, (_, i) => `file part${i}.mp4\n`).join("")); execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-i", parts + "/parts.txt", "-c", "copy", a]); }
await browser.close(); server.close();

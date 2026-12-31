// draws the mod's screens as they are on a phone: node render.mjs <screens of scenes.mjs, or all> [folder] [long, for
// names that hardly fit]
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { scene, SCENES } from "./scenes.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const PHIGROSPP = process.env.PHIGROSPP ?? "/home/user/ggmolly/phigrosplusplus/phigrospp"; // a clone of its repository
const [which = "all", folder = "shots", long] = process.argv.slice(2);
const font = `${PHIGROSPP}/saira.ttf`;
const SLOPE = 0.268, HEIGHT = 1080;

// lucide's icons, from Phigros++'s own list
const icons = {};
for (const [, a, b, svg] of fs.readFileSync(`${PHIGROSPP}/lua/icons.lua`, "utf8").matchAll(/(?:\["([\w-]+)"\]|(\w+)) = \[\[([^]*?)\]\]/g)) icons[a ?? b] = svg;

/** the widths of a font's letters, for its size */
function widths(file) {
  const f = fs.readFileSync(file), table = {};
  for (let i = 0; i < f.readUInt16BE(4); i++) table[f.toString("latin1", 12 + i * 16, 16 + i * 16)] = f.readUInt32BE(20 + i * 16);
  const em = f.readUInt16BE(table.head + 18), long = f.readUInt16BE(table.hhea + 34);
  let map;
  for (let i = 0; i < f.readUInt16BE(table.cmap + 2); i++) {
    const at = table.cmap + f.readUInt32BE(table.cmap + 8 + i * 8);
    if (f.readUInt16BE(at) === 4) map = at;
  }
  const n = f.readUInt16BE(map + 6);
  const glyph = (c) => {
    for (let i = 0; i < n; i += 2) {
      const end = f.readUInt16BE(map + 14 + i), start = f.readUInt16BE(map + 16 + n + i);
      if (c > end) continue;
      if (c < start) return 0;
      const delta = f.readUInt16BE(map + 16 + 2 * n + i), at = map + 16 + 3 * n + i, off = f.readUInt16BE(at);
      return ((off ? f.readUInt16BE(at + off + 2 * (c - start)) : c) + delta) & 0xffff;
    }
    return 0;
  };
  const wide = (c) => (c > 0x2e7f ? 1 : f.readUInt16BE(table.hmtx + 4 * Math.min(glyph(c), long - 1)) / em);
  return (text, size) => [...text].reduce((sum, c) => sum + wide(c.codePointAt(0)), 0) * size;
}
const measure = widths(font);

const rgba = (c, by = 1) => `rgba(${c.slice(0, 3).map((x) => Math.round(x * 255)).join()},${(c[3] ?? 1) * by})`;
const hue = (text) => [...text].reduce((h, c) => (h * 31 + c.codePointAt(0)) % 360, 7);
const escaped = (text) => text.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);

const whole = (css, inner) => `<div style="left:0;top:0;width:100%;height:100%;${css}">${inner}</div>`;

/** a piece with the light its groups leave it, turned, and cut to the shapes it's in */
function drawn(p) {
  let html = p.alpha > 0 ? piece(p) : "";
  if (!html) return "";
  if (p.turn) html = whole(`transform-origin:${p.x + p.w * p.pivot[0]}px ${HEIGHT - p.y - p.h * p.pivot[1]}px;transform:rotate(${-p.turn}deg)`, html);
  if (p.alpha < 1) html = whole(`opacity:${p.alpha}`, html);
  for (const { x, y, w, h, slant } of p.clips.toReversed()) {
    const lean = slant ? h * SLOPE : 0, top = HEIGHT - y - h;
    html = whole(`clip-path:polygon(${x}px ${top}px,${x + w}px ${top}px,${x + w - lean}px ${top + h}px,${x - lean}px ${top + h}px)`, html);
  }
  return html;
}

function piece(p) {
  const colour = p.colour ?? [1, 1, 1, 1], top = HEIGHT - p.y - p.h;
  if (p.kind === "text") {
    if (!p.text) return "";
    const side = p.align % 3, x = p.x + (p.w * side) / 2, y = HEIGHT - p.y - p.h / 2;
    return `<div style="left:${x}px;top:${y}px;transform:translate(${-50 * side}%,-50%);font-size:${p.size}px;color:${rgba(colour)};line-height:1.2;white-space:pre">${escaped(p.text)}</div>`;
  }
  const box = (x, y, w, h, css, inner = "") => `<div style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${css}">${inner}</div>`;
  if (p.icon) {
    const name = p.icon.slice(5), svg = icons[name] ?? name.replace(/<\/?svg[^>]*>/g, "");
    return box(p.x, top, p.w, p.h, "", `<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="${rgba(colour)}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${svg}</svg>`);
  }
  if (p.kind === "bar" || p.kind === "cover") {
    const lean = p.h * SLOPE, art = `linear-gradient(135deg,hsl(${hue(p.cover ?? "")} 60% 45%),hsl(${hue(p.cover ?? "") + 70} 60% 25%))`;
    return box(p.x - lean, top, p.w + lean, p.h, `background:${p.cover ? art : rgba(colour)};${p.cover ? `opacity:${colour[3] ?? 1};` : ""}clip-path:polygon(${lean}px 0,100% 0,calc(100% - ${lean}px) 100%,0 100%)`);
  }
  if (p.avatar !== undefined) return box(p.x, top, p.w, p.h, `opacity:${colour[3] ?? 1};background:radial-gradient(circle at 50% 40%,#ffe3cf 28%,transparent 29%),hsl(${hue(p.avatar)} 55% 50%)`);
  if (p.kind === "rect") return box(p.x, top, p.w, p.h, `background:${rgba(colour)}`);
  return "";
}

fs.mkdirSync(folder, { recursive: true });
const browser = await chromium.launch();
const face = `@font-face{font-family:Game;src:url(data:font/ttf;base64,${fs.readFileSync(font).toString("base64")})}`;
await Promise.all(Object.keys(SCENES).filter((name) => which === "all" || which.split(",").includes(name)).flatMap((name) => [1920, 2400].map(async (width) => {
  const g = await scene(name, { width, measure, long });
  const page = await browser.newPage({ viewport: { width, height: HEIGHT } });
  await page.setContent(`<style>${face}body{margin:0;background:#1b2a33}div{position:absolute;font-family:Game,sans-serif;font-variant-numeric:tabular-nums}</style>${g.scan().map(drawn).join("")}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(folder, `${name}-${width}${long ? "-long" : ""}.png`) });
  await page.close();
  g.close();
})));
await browser.close();

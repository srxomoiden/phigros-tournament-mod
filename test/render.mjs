// draws the mod's screens as they are on a phone: node render.mjs <screens of scenes.mjs, or all> [folder] [long, for
// names that hardly fit]
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { HEIGHT, html, measure, STYLE } from "./draw.mjs";
import { scene, SCENES } from "./scenes.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const [which = "all", folder = "shots", long] = process.argv.slice(2);

fs.mkdirSync(folder, { recursive: true });
const browser = await chromium.launch();
await Promise.all(Object.keys(SCENES).filter((name) => which === "all" || which.split(",").includes(name)).flatMap((name) => [1920, 2400].map(async (width) => {
  const g = await scene(name, { width, measure, long });
  const page = await browser.newPage({ viewport: { width, height: HEIGHT } });
  await page.setContent(STYLE + html(g.scan()));
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(folder, `${name}-${width}${long ? "-long" : ""}.png`) });
  await page.close();
  g.close();
})));
await browser.close();

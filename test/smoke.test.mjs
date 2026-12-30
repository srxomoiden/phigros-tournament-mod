import fs from "node:fs";
import path from "node:path";
import { afterEach, expect, test } from "vitest";
import { boot, MOD } from "./game.mjs";
import { SCENES, stage } from "./scenes.mjs";

const games = [];
const play = async (options) => {
  const game = await boot(options);
  games.push(game);
  return game;
};
afterEach(() => games.splice(0).forEach((game) => game.close()));

test("the log goes out with what made it", async () => {
  const g = await play({ tag: "Alice#0042" });
  g.lua(`require("log").share()`);
  expect(g.shared).toHaveLength(1);
  expect(g.shared[0]).toMatch(/^Phigros 1v1 \d+\.\d+\.\d+\S* .*Phigros\+\+ 1\.13\.1/);
  expect(g.shared[0]).toContain("Android 14");
});

test("a mistake of the mod's is in the log, wherever the game ran it, and once however often it comes", async () => {
  const g = await stage();
  const shared = () => (g.lua(`require("log").share()`), g.shared.at(-1).split("\n"));
  g.tell({ ...SCENES.between.state, cards: SCENES.between.state.cards.map((c) => ({ ...c, level: "??" })) });
  expect(shared().filter((l) => l.includes("parts.lua")).length).toBeGreaterThan(0); // drawing
  g.tell(SCENES.between.state);
  g.lua(`require("match").ready = function() error("a broken button") end`);
  g.tap("Ready");
  expect(shared().join()).toContain("a broken button");
  g.lua(`require("ask")({ title = "Well?" }, function() error("a broken answer") end)`);
  g.tick(1);
  g.answer(true);
  expect(shared().join()).toContain("a broken answer");
  g.lua(`on("update", require("log").guard(function() error("a broken frame") end))`);
  g.tick(20);
  const lines = shared(), broken = lines.filter((l) => l.includes("a broken frame"));
  expect(broken).toHaveLength(2);
  expect(broken[1]).toMatch(/^[1-9]\d\d times: /);
  expect(lines.join()).toContain("a broken button");
  g.forgive();
  g.close();
});

test("the log keeps the last 300 lines", async () => {
  const g = await play();
  g.lua(`local log = require("log") for i = 1, 400 do log("line %d", i) end`);
  g.lua(`require("log").share()`);
  const lines = g.shared[0].trim().split("\n").slice(1);
  expect(lines).toHaveLength(300);
  expect(lines[0]).toMatch(/^\d\d:\d\d:\d\d line 101$/);
  expect(lines[299]).toMatch(/line 400$/);
});

test("config and mod.json name the same host", async () => {
  const g = await play();
  const manifest = JSON.parse(fs.readFileSync(path.join(MOD, "mod.json"), "utf8"));
  const { hosts, why } = manifest.permissions.network;
  expect(hosts).toEqual([g.lua(`return require("config").host`)]);
  expect(hosts[0]).toMatch(/^[a-z\d.-]+\.[a-z][a-z\d-]+$/); // what permissions.lua takes: a bare name
  expect(why.length).toBeLessThanOrEqual(120);
});

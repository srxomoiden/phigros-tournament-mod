import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { boot, MOD, SONGS, until } from "./game.mjs";
import { withServer } from "./server.mjs";

const server = withServer();
const games = [];
const play = async (options) => {
  const game = await boot(options);
  games.push(game);
  return game;
};
afterEach(() => games.splice(0).forEach((game) => game.close()));

describe("the smoke screen", () => {
  test("reports each check", async () => {
    const g = await play({ host: server.host, clock: "real" });
    g.tap("swords");
    await until(() => g.texts().includes("HTTPS: OK") && g.texts().includes("WebSocket: OK"));
    expect(g.texts()).toContain("Profile: Alice#0042");
    expect(g.texts()).toContain("Charts: 40 IN, 20 AT");
    g.tap("Play a song");
    expect(g.played).toEqual([{ id: "Song.One.0", level: "IN", mods: 0 }]);
    await until(() => g.song);
    expect(g.pausing).toBe(false);
  });

  test("says what fails", async () => {
    const g = await play({ host: "127.0.0.1:9", clock: "real", tag: null, songs: SONGS.slice(0, 1), locked: ["Song.One.0 IN"] });
    g.tap("swords");
    await until(() => g.texts().includes("HTTPS: failed (0)") && g.texts().includes("WebSocket: failed"));
    expect(g.texts()).toContain("Profile: none");
    expect(g.texts()).toContain("Charts: 0 IN, 0 AT");
    g.tap("Play a song");
    expect(g.played).toEqual([]);
    expect(g.toasts).toEqual(["No IN chart is unlocked"]);
  });

  test("shares its log, and goes back", async () => {
    const g = await play({ host: server.host });
    g.tap("swords");
    g.tick();
    g.tap("Share log");
    expect(g.shared).toHaveLength(1);
    expect(g.shared[0]).toMatch(/^Phigros 1v1 0\.1\.0-alpha\.1 .*Phigros\+\+ 1\.13\.1/);
    expect(g.shared[0]).toContain("Android 14");
    g.tap("arrow-left");
    expect(g.texts()).toEqual([]);
  });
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

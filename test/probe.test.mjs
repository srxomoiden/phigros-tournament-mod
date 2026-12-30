// what the game's boss videos look like from a mod, for the player to send
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { ALLOWED, boot } from "./game.mjs";

let g;
const VIDEOS = { clips: [{ name: "Opening", length: 12.34, width: 1920, height: 1080 }, { name: "Loop", length: 3, width: 640, height: 360 }],
  players: [{ name: "Screen", clip: "Opening", playing: true }, { name: "Spare", playing: false }], scenes: 42 };
const SONGS = ["Abc.X.0", "Igdrasil.Y.0", "Igalma.Z.0", "The.321.Go.0", "Spasms.Q.0", "Not.Spas.0", "Exo.T.0"]
  .map((id) => ({ id, name: `The name of ${id}`, composer: "X", illustrator: "Y", charts: { EZ: { constant: 1 }, IN: { constant: 14 }, AT: { constant: 16 } } }));
const report = (options) => boot({ videos: VIDEOS, songs: SONGS, ...options }).then((made) => (g = made).lua(`return require("probe").report()`));
beforeEach(() => (g = undefined));
afterEach(() => g?.close());

describe("the report on the boss videos", () => {
  test("starts with what made it, like the log", async () => {
    const [first] = (await report()).split("\n");
    g.lua(`require("log").share()`);
    expect(first).toBe(g.shared[0].split("\n")[0]);
  });

  test("only names classes a mod can reach", async () => {
    g = await boot({ videos: VIDEOS });
    const classes = g.lua(`return require("probe").CLASSES`);
    expect(classes.length).toBeGreaterThan(10);
    expect(classes.filter((name) => !ALLOWED.classes[name])).toEqual([]);
  });

  test("has the fields of each class, without what it does or inherits", async () => {
    const said = await report();
    for (const name of g.lua(`return require("probe").CLASSES`)) expect(said).toContain(`${name}\n  UnityEngine.Video.VideoPlayer player\n  static System.Boolean done\n`);
    expect(said).not.toMatch(/Play\(|MonoBehaviour|m_CachedPtr|@0x/);
  });

  test("has the videos in memory, what plays them, and how many scenes there are", async () => {
    const said = await report();
    expect(said).toContain("Opening, 12.3 s, 1920 x 1080");
    expect(said).toContain("Loop, 3.0 s, 640 x 360");
    expect(said).toContain("Screen plays Opening");
    expect(said).toContain("Spare has no video");
    expect(said).toContain("ChapterSelector, one of 42 scenes");
  });

  test("has the ids and levels of the songs they may be for", async () => {
    const said = await report();
    for (const id of ["Igalma.Z.0", "The.321.Go.0", "Spasms.Q.0", "Exo.T.0"]) expect(said).toContain(`${id}: EZ IN AT`);
    for (const id of ["Abc.X.0", "Igdrasil.Y.0", "Not.Spas.0", "The name of"]) expect(said).not.toContain(id);
  });

  test("goes on without what this version of the game hasn't", async () => {
    const said = await report({ cut: "IgalltaUnlock", videos: undefined });
    expect(said).toContain("IgalltaUnlock: not there");
    expect(said).toContain("DFUnlockControl\n  UnityEngine.Video.VideoPlayer player");
    expect(said).toContain("Videos in memory: not there");
    expect(said).toContain("Igalma.Z.0: EZ IN AT");
  });
});

test("the button in the settings shares it, and changes nothing", async () => {
  g = await boot({ videos: VIDEOS, songs: SONGS });
  const { files, scene, played } = g;
  g.button("Check boss videos");
  expect(g.shared).toHaveLength(1);
  expect(g.shared[0]).toContain("Opening, 12.3 s, 1920 x 1080");
  g.tick(1);
  expect([g.files, g.scene, g.played, g.toasts, g.popup]).toEqual([files, scene, played, [], null]);
});

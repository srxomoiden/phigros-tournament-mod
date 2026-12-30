// what's shown over a song of the match
import { afterEach, expect, test } from "vitest";
import { KAITO, LUMI, MIXED, rounds, stage as staged, state } from "./scenes.mjs";

const games = [];
afterEach(() => games.splice(0).forEach((g) => g.close()));

/** in the third song of a match, 0.17% ahead */
const BEFORE = { round: 3, attempt: 3, turn: 5, rounds: rounds(3, [99.1, 99.62], [99.54, 98.85]), totals: [198.64, 198.47] };
async function playing(over = {}, options = {}) {
  const g = await staged(options);
  games.push(g);
  g.tell(state("playing", { ...BEFORE, ...over }));
  g.tick(3);
  expect(g.song).toBeTruthy();
  g.theirs = (accuracy, score) => {
    g.tell({ t: "score", attempt: 3, accuracy, score, combo: 1 });
    g.tick(0.6);
  };
  return g;
}
const lines = (g) => g.scan().filter((p) => p.name === "phigros-1v1-score" && p.text);
const at = (g, text) => lines(g).find((p) => p.text === text);
const press = (g, label) => {
  expect(g.tap(label)).toBe(true);
  g.tick(0.1);
};
const both = { status: ["playing", "playing"] };

test("both scores and the totals, on the left as in the game's multiplayer", async () => {
  const g = await playing();
  g.tell(state("playing", { ...BEFORE, ...both }));
  g.score({ accuracy: 99.31, score: 688_214 });
  g.theirs(99.08, 684_903);
  expect(at(g, "1  99.31%  0688214  Lumi")).toMatchObject({ x: 36, y: 656, size: 28, colour: [1, 1, 1, 1], font: "score" });
  expect(at(g, "2  99.08%  0684903  Kaito_Mochi")).toMatchObject({ x: 36, y: 612, colour: [1, 1, 1, 0.6] });
  expect(at(g, "Total")).toMatchObject({ x: 36, y: 562 });
  const lead = at(g, "+0.40%");
  expect(lead.y).toBe(562);
  expect(lead.x).toBeGreaterThan(at(g, "Total").x + 28 * 2);
  g.theirs(99.9, 700_000);
  expect(lines(g).map((p) => p.text)).toEqual(["1  99.90%  0700000  Kaito_Mochi", "2  99.31%  0688214  Lumi", "Total", "-0.42%"]);
  expect(at(g, "-0.42%").colour).not.toEqual(lead.colour);
  const made = g.made;
  g.theirs(99.95, 710_000);
  expect(g.made).toBe(made);
});

test("fits the phone's own pixels", async () => {
  const g = await playing({}, { pixels: 1440 });
  g.tick(1);
  expect(lines(g)[0]).toMatchObject({ x: 48, y: 656 * 4 / 3, size: 37 });
});

test("an opponent not heard of yet, done, or who left", async () => {
  const g = await playing();
  g.tick(1);
  expect(at(g, "2  ...  Kaito_Mochi")).toBeTruthy();
  expect(at(g, "Total")).toBeUndefined();
  g.score({ accuracy: 99, score: 500_000 });
  const done = rounds(3, [99.1, 99.62], [99.54, 98.85], [undefined, 98]);
  g.tell(state("playing", { ...BEFORE, rounds: done, totals: [198.64, 296.47], status: ["playing", "done"] }));
  g.tick(1);
  expect(lines(g).map((p) => p.text)).toEqual(["1  99.00%  0500000  Lumi", "2  98.00%  0950000  Kaito_Mochi", "Total", "+1.17%"]);
  g.tell(state("playing", { ...BEFORE, status: ["playing", "left"] }));
  g.tick(1);
  expect(lines(g).map((p) => p.text)).toEqual(["1  99.00%  0500000  Lumi", "2  left  Kaito_Mochi"]);
});

test("a tiebreak only counts itself", async () => {
  const g = await playing({ round: 4, rounds: rounds(3, [99.1, 99.1], [99, 99], [98, 98], []), totals: [296.1, 296.1] });
  g.score({ accuracy: 99.5, score: 500_000 });
  g.theirs(99, 500_000);
  expect(at(g, "Tiebreak")).toBeTruthy();
  expect(at(g, "+0.50%")).toBeTruthy();
});

test("long names are cut, and the pause menu hides it all", async () => {
  const g = await playing({ players: [LUMI, { ...KAITO, name: MIXED }] });
  g.tick(1);
  expect(at(g, "2  ...  Trần Đại Nghĩa 🎵...")).toBeTruthy();
  g.emit("pause");
  expect(lines(g)).toEqual([]);
  g.emit("resume");
  g.tick(1);
  expect(lines(g)).toHaveLength(2);
});

test("goes with the song, and isn't there for one of the player's own", async () => {
  const g = await playing();
  g.tick(1);
  g.finish({ perfect: 1000, good: 0, bad: 0, miss: 0, score: 1_000_000, accuracy: 100 });
  g.tick(0.6);
  expect(at(g, "1  100.00%  1000000  Lumi")).toBeTruthy();
  g.tell(state("over", { ...BEFORE, winner: 1, why: "acc" }));
  g.tick(2);
  expect(g.scene).toBe("LevelOver");
  g.emit("scene", "SongSelector");
  g.tick(3);
  expect(lines(g)).toEqual([]);
  press(g, "Back to 1v1");
  g.lua(`phigrospp.play(songs()[1].id, "IN")`);
  g.tick(3);
  expect(g.song).toBeTruthy();
  expect(lines(g)).toEqual([]);
});

test("can be switched off, as can't the log's sharing", async () => {
  const g = await playing({}, { settings: { "Show the opponent's score": false } });
  g.tick(1);
  expect(lines(g)).toEqual([]);
  g.button("Share log");
  expect(g.shared.at(-1)).toContain("song 3");
});

// how the mod's screens move: each ends as it's drawn at once with less motion, and can be used from its first frame
import { afterEach, describe, expect, test } from "vitest";
import { boot } from "./game.mjs";
import { KAITO, LUMI, SCENES, scene as made, state } from "./scenes.mjs";

const games = [];
afterEach(() => games.splice(0).forEach((g) => g.close()));
const keep = (g) => (games.push(g), g);
const scene = async (name, options) => keep(await made(name, { moves: true, ...options }));

const round = (x) => Math.round(x * 10) / 10 + 0;
const clear = (p) => p.alpha * (p.colour?.[3] ?? 1) < 0.02;
/** what's seen on screen, in the order it's drawn */
const seen = (g) => g.scan().filter((p) => ["bar", "rect", "text", "cover", "avatar"].includes(p.kind) && p.name !== "phigros-1v1-idle" && p.text !== "" && !clear(p))
  .map((p) => ({ kind: p.kind, box: [p.x, p.y, p.w, p.h].map(round), text: p.text, size: p.size, align: p.align, icon: p.icon, avatar: p.avatar, cover: p.cover, turn: round(p.turn),
    colour: p.colour?.map((c) => Math.round(c * 1000) / 1000), alpha: round(p.alpha), clips: p.clips.map((c) => ({ box: [c.x, c.y, c.w, c.h].map(round), slant: c.slant })) }));

const KEEP = `local motion, moves = require("motion"), require("moves")
  motion.test = motion.test or { root = phigrospp.ui.screen("test", 1), V = phigrospp.ui.view("phigros-1v1") }
  local root, V, now = motion.test.root, motion.test.V, motion.time() `;
const lua = (g, code) => g.lua(KEEP + code);
async function game(options = {}) {
  const g = keep(await boot(options));
  lua(g, "");
  return g;
}
/** what a move leaves, next to what's drawn there without it */
async function against(moving, plain, options) {
  const [g, h] = [await game(options), await game()];
  lua(g, moving);
  lua(h, plain);
  g.tick(3);
  if (options) g.forgive();
  return [seen(g), seen(h)];
}

const INSIDE = `phigrospp.ui.bar(at, "x", { 300, 500 }, { 400, 100 }, { 1, 1, 1, 0.2 }) V.text(at, { 320, 450 }, 40, "Inside")`;

describe("a piece opening", () => {
  test.each(["", "right = true"])("shows more and more of it, then is as if it was always there (%s)", async (o) => {
    const g = await game();
    lua(g, `moves.open(root, { 300, 580, 400, 100 }, { from = now + 0.2, last = 0.4, ${o} }, function(at) ${INSIDE} end)`);
    const width = () => {
      const p = g.scan().find((x) => x.text === "Inside");
      expect(p.clips).toHaveLength(1);
      const [clip] = p.clips;
      if (clip.x < -1000) return 0; // it waits off the screen
      expect(round(p.x)).toBe(320);
      expect(round(o ? clip.x + clip.w : clip.x)).toBe(o ? 700 : 300);
      return clip.w;
    };
    const widths = [width()];
    for (let i = 0; i < 5; i++) {
      g.tick(0.1);
      widths.push(width());
    }
    expect(widths[1]).toBe(0);
    expect(widths.slice(1)).toEqual(widths.slice(1).toSorted((a, b) => a - b));
    expect(widths.at(-1)).toBeGreaterThan(395);
    g.tick(1);
    const h = await game();
    lua(h, `local at = root ${INSIDE}`);
    expect(seen(g)).toEqual(seen(h));
  });

  test("is drawn at once when its time is over, or with less motion", async () => {
    const [g, h] = [await game(), await game()];
    h.setting("Reduce motion", true);
    lua(g, `moves.open(root, { 300, 580, 400, 100 }, { from = now - 1 }, function(at) ${INSIDE} end)`);
    lua(h, `moves.open(root, { 300, 580, 400, 100 }, { from = now }, function(at) ${INSIDE} end)`);
    for (const each of [g, h]) expect(each.scan().find((p) => p.text === "Inside").parent).toBe("test");
  });

  test("without masks is there at once", async () => {
    const [a, b] = await against(`moves.open(root, { 300, 580, 400, 100 }, { from = now + 0.2 }, function(at) ${INSIDE} end)`, `local at = root ${INSIDE}`, { gone: "Mask" });
    expect(a).toEqual(b);
  });
});

describe("a text", () => {
  const SAY = (value, more = "") => `(root, { 300, 500 }, 60, ${JSON.stringify(value)}${more})`;
  const pieces = (g) => g.scan().filter((p) => p.kind === "text");

  test.each([["Lumi", 4], ["W".repeat(24), 24], ["長い曲", 3], ["Trần", 4], ["Song 2 of 3", 8], ["a🎵b", 0], ["e\u0301a", 0], ["", 0]])("of %s comes letter by letter, but one that can't be taken apart", async (value, letters) => {
    const g = await game();
    lua(g, `moves.say(V, now, { letters = 0.02 })${SAY(value)}`);
    g.tick(0.2);
    if (letters) {
      expect(pieces(g)).toHaveLength(letters);
      g.tick((letters - 1) * 0.02 + 0.34 - 0.2 - 0.01);
      const last = pieces(g).toSorted((a, b) => a.x - b.x).at(-1);
      expect(Math.abs(last.x + g.measure(last.text, 60) - 300 - g.measure(value, 60))).toBeLessThan(1);
    }
    g.tick(1);
    const h = await game();
    lua(h, `V.text${SAY(value)}`);
    expect(seen(g)).toEqual(seen(h));
    expect(pieces(g)).toHaveLength(1);
  });

  test.each([["in the middle", ", nil, 4, { 0.5, 0.5 }"], ["from the right", ", nil, 5, { 1, 0.5 }"], ["cut to a box", ", nil, 3, nil, 200"]])("%s keeps its place", async (_, more) => {
    const g = await game();
    lua(g, `moves.say(V, now, { letters = 0.01, last = 0.3 })${SAY("Kaito_Mochi", more)}`);
    g.tick(0.39);
    const [first] = pieces(g).toSorted((a, b) => a.x - b.x);
    const wide = g.measure("Kaito_Mochi", 60);
    expect(Math.abs(first.x - (300 - (more.includes("4") ? wide / 2 : more.includes("5") ? wide : 0)))).toBeLessThan(1);
    g.tick(1);
    const h = await game();
    lua(h, `V.text${SAY("Kaito_Mochi", more)}`);
    expect(seen(g)).toEqual(seen(h));
  });

  test("rises into its line, over the one it was", async () => {
    const g = await game();
    lua(g, `moves.say(V, now, { was = { "Not ready", { 1, 1, 1, 0.5 } } })${SAY("Ready")}`);
    g.tick(0.07);
    const [ready, old] = ["Ready", "Not ready"].map((t) => pieces(g).find((p) => p.text === t));
    expect(ready.y).toBeLessThan(500);
    expect(old.y).toBeGreaterThan(500);
    expect(ready.clips).toHaveLength(1);
    g.tick(1);
    const h = await game();
    lua(h, `V.text${SAY("Ready")}`);
    expect(seen(g)).toEqual(seen(h));
  });

  test("that stays the same doesn't move", async () => {
    const g = await game();
    lua(g, `moves.say(V, now, { was = { "Ready" } })${SAY("Ready")}`);
    expect(pieces(g)).toMatchObject([{ text: "Ready", clips: [] }]);
  });

  test("counts up to what it says", async () => {
    const g = await game();
    lua(g, `moves.count(V.text${SAY("RKS 15.87")}, now + 0.1, 0.5, function(k) return ("RKS %.2f"):format(15.87 * k) end)`);
    expect(pieces(g)[0].text).toBe("RKS 0.00");
    g.tick(0.35);
    expect(pieces(g)[0].text).toMatch(/^RKS 1[2-5]/);
    g.tick(1);
    expect(pieces(g)[0].text).toBe("RKS 15.87");
  });

  test.each(["RectMask2D", "Mask", "CanvasGroup"])("without %s is there all the same", async (gone) => {
    const [a, b] = await against(`moves.say(V, now)${SAY("Ready")} moves.say(V, now, { letters = 0.02 })${SAY("Lumi")}`, `V.text${SAY("Ready")} V.text${SAY("Lumi")}`, { gone });
    expect(a).toEqual(b);
  });
});

describe("what's only there for a moment", () => {
  const ALL = `local box = { 300, 580, 400, 100 }
    moves.light(root, box, now + 0.1) moves.rays(root, box, now + 0.1, { colour = { 1, 1, 1, 1 }, count = 5, reach = 120 }) moves.ring(root, box, now + 0.1)`;
  test("comes at its time and leaves nothing", async () => {
    const g = await game();
    lua(g, ALL);
    expect(seen(g)).toEqual([]);
    g.tick(0.3);
    expect(seen(g).length).toBeGreaterThan(10);
    g.tick(1.5);
    expect(g.scan().filter((p) => p.kind !== "canvas").length).toBe(0);
  });

  test("isn't there late, or with less motion", async () => {
    const [g, h] = [await game(), await game()];
    h.setting("Reduce motion", true);
    lua(g, ALL.replaceAll("now + 0.1", "now - 2"));
    lua(h, ALL);
    for (const each of [g, h]) {
      const before = each.made;
      each.tick(0.3);
      expect(each.made).toBe(before);
      expect(seen(each)).toEqual([]);
    }
  });

  test("without masks only does without its light", async () => {
    const g = await game({ gone: "Mask" });
    lua(g, ALL);
    g.tick(0.3);
    expect(seen(g).length).toBeGreaterThan(5);
    g.tick(1.5);
    expect(seen(g)).toEqual([]);
    expect(g.logs.join()).toContain("Mask");
    g.forgive();
  });
});

/** a scene once it stopped moving, next to the same with less motion: some are said twice, to tell what they change */
const sorted = (pieces) => pieces.map((p) => JSON.stringify(p)).toSorted();
async function same(name, { width, long, seconds = 4, anyOrder }) {
  const options = { width, long };
  const [g, h] = [await scene(name, options), await scene(name, { ...options, moves: false })];
  g.tick(seconds);
  h.tick(seconds);
  const [a, b] = [seen(g), seen(h)];
  expect(b.length).toBeGreaterThan(10);
  if (anyOrder) expect(sorted(a)).toEqual(sorted(b)); // pieces side by side may be drawn again one after the other
  else expect(a).toEqual(b);
}

const WIDTHS = [1920, 2400].flatMap((width) => [false, true].map((long) => ({ width, long })));

describe("the waiting room", () => {
  describe.each(WIDTHS)("on a screen of $width, long names: $long", (options) => {
    test.each(["waiting", "alone", "few", "fewGuest", "away"])("ends as it was: %s", (name) => same(name, options));
  });

  const ready = (me, them) => state("waiting", { players: [{ ...LUMI, told: true, ready: me }, { ...KAITO, told: true, ready: them }] });
  const enter = async (first) => {
    const g = await scene("waiting");
    g.tell(first);
    g.tick(4);
    return g;
  };

  test("takes every tap from its first frame", async () => {
    const g = await scene("waiting", { first: true });
    const at = (x, y) => g.touch(x, 1080 - y);
    expect(at(1920 - 400 + 150, 936 + 38)).toBe(true);
    expect(g.said).toEqual([{ t: "ready", ready: true }]);
    expect(at(1920 - 346 + 120, 28 + 38)).toBe(true);
    expect(g.shared).toHaveLength(1);
    expect(at(65, 66)).toBe(true);
    g.tick(0.1);
    expect(g.popup.title).toBe("Leave the room?");
    g.answer(false);
  });

  test("only moves the one who's ready, and is heard once", async () => {
    const g = await enter(ready(false, false));
    const mine = () => g.scan().filter((p) => p.x > 100 && p.x < 900 && p.y > 480 && p.y < 950 && !/-(ray|light)$/.test(p.name));
    const [before, heard] = [mine(), g.heard.length];
    g.tell(ready(false, true));
    expect(mine()).toEqual(before);
    expect(g.scan().filter((p) => p.text === "Not ready")).toHaveLength(2);
    g.tick(1);
    expect(mine()).toEqual(before);
    expect(g.texts()).toEqual(expect.arrayContaining(["Ready", "Kaito_Mochi is ready."]));
    expect(g.heard.slice(heard).map((s) => s.name)).toEqual(["ready"]);
  });

  test("opens the place of who comes, and of who left", async () => {
    const g = await scene("alone");
    g.tick(4);
    const mine = () => g.scan().filter((p) => p.avatar === "a").map((p) => [p.x, p.w, p.clips]);
    const before = mine();
    g.tell(ready(false, false));
    const cut = () => g.scan().find((p) => p.avatar === "b").clips.length;
    expect(cut()).toBe(2);
    expect(mine()).toEqual(before);
    g.tick(2);
    expect(cut()).toBe(1);
    g.tell(SCENES.alone.state);
    g.tick(2);
    expect(g.texts()).toContain("Waiting for a player");
  });

  test("makes nothing while nothing happens", async () => {
    const g = await enter(ready(false, true));
    const before = g.made;
    g.tick(3);
    expect(g.made).toBe(before);
    expect(g.scan().some((p) => p.name === "phigros-1v1-idle")).toBe(true);
  });

  test("goes on from where it was when it's told something meanwhile", async () => {
    const g = await scene("waiting");
    g.tick(0.35);
    const open = () => g.scan().find((p) => p.avatar === "a").clips[0].w;
    const before = open();
    g.tell(ready(true, true));
    expect(open()).toBeGreaterThan(before);
    expect(open()).toBeLessThan(800);
    g.tick(4);
    const h = keep(await made("waiting"));
    h.tell(ready(true, true));
    expect(seen(g)).toEqual(seen(h));
  });

  test.each(["RectMask2D", "CanvasGroup", "AudioSource"])("is all there on a phone without %s", async (gone) => {
    const [g, h] = [await scene("waiting", { gone }), await scene("waiting", { moves: false })];
    g.tick(4);
    h.tick(4);
    expect(seen(g)).toEqual(seen(h));
    expect(g.texts()).toEqual(h.texts());
    expect(g.tap("Ready", 2)).toBe(true); // the first is what Kaito_Mochi is
    g.forgive();
  });
});

describe("the picks and bans", () => {
  describe.each(WIDTHS)("on a screen of $width, long names: $long", (options) => {
    test.each(["choosing", "theirs", "choosing5", "chosen5"])("end as they were: %s", (name) => same(name, { ...options, seconds: 4.5, anyOrder: true }));
  });

  const ids = SCENES.choosing5.state.cards;
  const board = (turn, states, over = {}) => state("choosing", { left: 30_000, turn, ...over,
    cards: ids.slice(0, 5).map((c, i) => ({ ...c, state: "open", by: undefined, ...states[i] })) });
  const pick = (by) => ({ state: "pick", by }), ban = (by) => ({ state: "ban", by });
  const heard = (g) => g.heard.map((s) => s.name).filter((n) => ["pick", "ban"].includes(n));
  const enter = async (first = board(1, {})) => {
    const g = await scene("choosing5", { first: true });
    g.tell(first);
    g.tick(3);
    return g;
  };
  /** the same state on a phone that doesn't move */
  const still = async (...states) => {
    const h = keep(await made("choosing5"));
    for (const each of states) h.tell(each);
    return h;
  };
  const covers = (g) => g.scan().filter((p) => p.cover);

  test("put a card back that was left for another at once", async () => {
    const g = await scene("choosing5");
    g.tick(3);
    const before = g.scan().filter((p) => p.kind === "cover").map((p) => round(p.y));
    expect(g.touch(300, 600)).toBe(true);
    g.tick(0.13);
    expect(g.touch(480, 600)).toBe(true);
    g.tick(3);
    expect(g.scan().filter((p) => p.kind === "cover").map((p) => round(p.y))).toEqual(before);
  });

  test("take a tap on a card from the first frame, then the button, once", async () => {
    const g = await scene("choosing5", { first: true });
    expect(g.touch(330, 600)).toBe(true);
    g.tick(0.04);
    expect(g.touch(1920 - 250, 106)).toBe(true);
    expect(g.said).toEqual([{ t: "choose", turn: 1, card: 1 }]);
  });

  test("tell a pick, and leave the other cards alone", async () => {
    const g = await enter();
    const others = () => covers(g).filter((p) => p.cover !== ids[1].id);
    const before = others();
    g.tell(board(2, { 1: pick(1) }));
    expect(g.scan().some((p) => p.name === "phigros-1v1-ray")).toBe(true);
    expect(others()).toEqual(before);
    expect(heard(g)).toEqual(["pick"]);
    g.tick(2);
    expect(heard(g)).toEqual(["pick"]);
    expect(seen(g).filter((p) => p.clips.length < 2 || p.cover).length).toBeGreaterThan(10);
  });

  test.each([["pick", pick(2)], ["ban", ban(2)]])("end a %s as it was", async (name, how) => {
    const g = await enter(), next = board(2, { 1: how }, { left: 25_000 });
    g.tell(next);
    g.tick(2.5);
    const h = await still(board(1, {}), next);
    h.tick(2.5);
    expect(sorted(seen(g))).toEqual(sorted(seen(h)));
    expect(heard(g)).toEqual([name]);
  });

  test("tell the last ban, then the song that's left", async () => {
    const taken = { 0: pick(1), 1: pick(2), 2: ban(2) };
    const g = await enter(board(4, taken));
    g.tell(state("ready", { left: 60_000, turn: 5, rounds: SCENES.first.state.rounds, cards: board(5, { ...taken, 3: ban(1), 4: { state: "decider" } }).cards }));
    expect(heard(g)).toEqual(["ban"]);
    g.tick(0.5);
    expect(heard(g)).toEqual(["ban"]);
    g.tick(0.4);
    expect(heard(g)).toEqual(["ban", "pick"]);
    expect(g.texts().filter((t) => t === "Decider")).toHaveLength(2);
  });

  test("are heard over their last 5 seconds, once each", async () => {
    const g = await enter();
    g.tell(board(1, {}, { left: 6_500 }));
    for (let i = 0; i < 8; i++) {
      g.tick(1);
      g.lua(`require("screens").refresh()`);
    }
    expect(g.heard.filter((s) => s.name === "last")).toHaveLength(5);
  });

  test("show what came last when two came at once", async () => {
    const g = await enter(), last = board(3, { 1: pick(1), 2: pick(2) }, { left: 25_000 });
    g.tell(board(2, { 1: pick(1) }), 0);
    g.tell(last);
    g.tick(2.5);
    const h = await still(board(1, {}), last);
    h.tick(2.5);
    expect(sorted(seen(g))).toEqual(sorted(seen(h)));
  });

  test("wait for the cards to open before telling a pick", async () => {
    const g = await scene("waiting");
    g.tick(2);
    g.tell(board(1, {}));
    g.tell(board(2, { 1: pick(1) }));
    expect(heard(g)).toEqual([]);
    g.tick(4);
    expect(heard(g)).toEqual(["pick"]);
  });

  test("make nothing while nothing happens", async () => {
    const g = await enter();
    g.touch(330, 600);
    g.tick(1);
    const before = g.made;
    g.tick(3);
    expect(g.made).toBe(before);
  });

  test.each(["RectMask2D", "Mask", "CanvasGroup"])("can be used on a phone without %s", async (gone) => {
    const g = await scene("choosing5", { gone });
    g.tell(board(1, {}));
    g.tick(2);
    expect(g.touch(330, 600)).toBe(true);
    g.tick(0.5);
    expect(g.touch(1920 - 250, 106)).toBe(true);
    g.tell(board(2, { 0: pick(1) }));
    g.tell(board(3, { 0: pick(1), 1: ban(2) }));
    g.tick(2);
    expect(g.texts()).toContain("Kaito_Mochi is banning");
    g.forgive();
  });
});

describe("the way into the picks and bans", () => {
  const begin = (over = {}) => state("choosing", { left: 30_000, ...over });
  const enter = async (options, first = begin()) => {
    const g = await scene("waiting", options);
    g.tick(3);
    g.tell(first, 0.02);
    return g;
  };
  const over = (g) => g.scan().filter((p) => p.name.startsWith("phigros-1v1-way"));
  const count = (g, name) => g.heard.filter((s) => s.name === name).length;

  test("holds the waiting room, flips the coin, then is the picks and bans as they always are", async () => {
    const g = await enter();
    expect(g.texts()).toContain("Lumi's match");
    expect(g.texts()).not.toContain("Who picks first?");
    g.tick(0.25);
    expect(g.texts()).toContain("Lumi's match");
    g.tick(0.15);
    expect(g.texts()).not.toContain("Lumi's match");
    g.tick(1);
    expect(g.texts()).toContain("Pick and ban");
    expect(g.texts()).toContain("Who picks first?");
    expect(g.texts()).not.toContain("Lumi picks first");
    g.tick(1.1);
    expect(g.texts()).toContain("Lumi picks first");
    expect(count(g, "sweep")).toBe(1);
    expect(count(g, "tick")).toBe(11);
    expect(over(g).length).toBeGreaterThan(0);
    g.tick(0.75);
    expect(over(g)).toEqual([]);
    g.tick(3.3);
    const h = keep(await made("waiting"));
    h.tick(3);
    h.tell(begin(), 0.02);
    h.tick(6.55);
    expect(sorted(seen(g))).toEqual(sorted(seen(h)));
  });

  test("lands on the one who picks first, whoever they are", async () => {
    const g = await enter({}, begin({ first: 2 }));
    g.tick(2.5);
    expect(g.texts()).toContain("Kaito_Mochi picks first");
    const rows = g.scan().filter((p) => p.name === "phigros-1v1-way-lit" && p.x > -1000);
    expect(rows).toHaveLength(1);
    const name = g.scan().filter((p) => p.text === "Kaito_Mochi").find((p) => p.x > 0);
    expect(Math.abs(rows[0].y + rows[0].h / 2 - name.y - name.h / 2)).toBeLessThan(2);
  });

  test("is skipped by a tap anywhere, without all its ticks at once", async () => {
    const g = await enter();
    g.tick(0.9);
    expect(g.touch(1200, 700)).toBe(true);
    const before = count(g, "tick");
    g.tick(0.6);
    expect(over(g)).toEqual([]);
    expect(count(g, "tick") - before).toBeLessThan(2);
    g.tick(1.5);
    expect(g.touch(330, 600)).toBe(true);
    expect(g.said.filter((m) => m.t === "leave")).toEqual([]);
  });

  test("lets go of the taps as the cards open", async () => {
    const g = await enter();
    g.tick(2.95);
    expect(g.touch(330, 600)).toBe(true);
    g.tick(0.05);
    expect(g.touch(1920 - 250, 106)).toBe(true);
    expect(g.said.filter((m) => m.t === "choose")).toHaveLength(1);
  });

  test("tells what the other picked meanwhile once the cards are open", async () => {
    const g = await enter({}, begin({ first: 2 }));
    g.tick(2);
    const cards = SCENES.choosing5.state.cards.slice(0, 5).map((c, i) => ({ ...c, state: i ? "open" : "pick", by: i ? undefined : 2 }));
    g.tell(begin({ first: 2, turn: 2, cards }));
    expect(count(g, "pick")).toBe(0);
    g.tick(1.1);
    expect(count(g, "pick")).toBe(0);
    g.tick(1);
    expect(count(g, "pick")).toBe(1);
  });

  test("is gone when the other leaves, and after a sleep", async () => {
    const g = await enter();
    g.tick(1.5);
    g.tell(SCENES.left.state);
    g.tick(0.5);
    expect(over(g)).toEqual([]);
    expect(g.texts()).not.toContain("Who picks first?");
    const h = await enter();
    h.tick(1.5);
    h.tick(3);
    expect(over(h)).toEqual([]);
    expect(h.texts()).not.toContain("Who picks first?");
  });

  test("runs again for a rematch, not when the match is found again", async () => {
    const g = await scene("won");
    g.tick(8);
    g.tell(begin({ attempt: 3 }), 0.02);
    g.tick(1.4);
    expect(g.texts()).toContain("Who picks first?");
    const h = await scene("choosing5", { first: true });
    h.tick(1.4);
    expect(h.texts()).not.toContain("Who picks first?");
    expect(over(h)).toEqual([]);
  });

  test("isn't there with less motion", async () => {
    const g = keep(await made("waiting"));
    g.tell(begin(), 0.02);
    expect(over(g)).toEqual([]);
    expect(g.texts()).toContain("Pick one chart");
  });

  test("puts the new screen in its place, without its slide", async () => {
    const g = await enter({ slides: true });
    g.tick(0.37);
    expect(g.texts()).not.toContain("Lumi's match");
    const shade = g.scan().find((p) => p.name === "phigros-1v1-shade");
    expect([round(shade.x), round(shade.alpha)]).toEqual([0, 1]);
  });

  test.each(["Mask", "RectMask2D", "CanvasGroup"])("ends on a phone without %s", async (gone) => {
    const g = await scene("waiting", { gone });
    g.tick(3);
    g.tell(begin(), 0.02);
    g.tick(5);
    expect(over(g)).toEqual([]);
    expect(g.touch(330, 600)).toBe(true);
    g.tick(0.5);
    expect(g.touch(1920 - 250, 106)).toBe(true);
    g.forgive();
  });
});

describe("the end of a match", () => {
  describe.each(WIDTHS)("on a screen of $width, long names: $long", (options) => {
    test.each(["won", "close", "left", "draw"])("ends as it was: %s", (name) => same(name, { ...options, anyOrder: true }));
  });

  const enter = async (name, options, over) => {
    const g = await scene(SCENES[name].state.songs === 5 ? "between5" : "between", options);
    g.tick(3);
    g.tell({ ...SCENES[name].state, ...over }, 0.02);
    return g;
  };
  const over = (g) => g.scan().filter((p) => p.name.startsWith("phigros-1v1-ending"));
  const count = (g, name) => g.heard.filter((s) => s.name === name).length;
  const lost = { you: 2 };

  test.each([["won", {}], ["close", lost], ["won", lost], ["draw", {}]])("adds the songs up, then is as it always is (%s, %o)", async (name, other) => {
    const g = await enter(name, {}, other);
    const said = SCENES[name].state.totals.map((t, i) => ({ total: t, name: ["Lumi", "Kaito_Mochi"][i], last: 0 }));
    let most = 0;
    for (let i = 0; i < 40; i++) {
      g.tick(0.1);
      const texts = g.scan().filter((p) => p.name === "phigros-1v1-text" && p.size === 85 && /%$/.test(p.text) && p.x > -1000);
      const lowest = said.map((each) => each.total);
      const values = texts.map((p) => parseFloat(p.text)).toSorted((a, b) => a - b);
      if (values.length < 2) continue;
      expect(values.at(-1)).toBeLessThanOrEqual(Math.max(...lowest) + 0.01);
      expect(values.at(-1)).toBeGreaterThanOrEqual(most - 1e-6);
      most = values.at(-1);
    }
    expect(most).toBeCloseTo(Math.max(...SCENES[name].state.totals), 2);
    g.tick(2.7);
    expect(over(g)).toEqual([]);
    const h = keep(await made("between", {}));
    h.tell({ ...SCENES[name].state, ...other });
    h.tick(1);
    expect(sorted(seen(g))).toEqual(sorted(seen(h)));
  });

  test("shows two close totals with all their digits before the winner is told", async () => {
    const g = await enter("close");
    g.tick(3.8);
    expect(g.texts()).toEqual(expect.arrayContaining(["297.76001%", "297.76003%"]));
  });

  test("is loud for the winner and calm for the other", async () => {
    const g = await enter("won"), h = await enter("won", {}, lost);
    const shards = (each) => each.scan().filter((p) => p.name === "phigros-1v1-ending-shard").length;
    for (const each of [g, h]) each.tick(3.7);
    expect([count(g, "rise"), count(g, "win"), count(h, "rise"), count(h, "lose")]).toEqual([1, 0, 0, 0]);
    for (const each of [g, h]) each.tick(0.5);
    expect([count(g, "win"), count(g, "lose"), count(h, "win"), count(h, "lose")]).toEqual([1, 0, 0, 1]);
    expect(shards(g)).toBeGreaterThan(20);
    expect(shards(g)).toBeLessThanOrEqual(46);
    expect(shards(h)).toBe(0);
    g.tick(0.4);
    expect(g.texts()).toContain(" wins");
  });

  test("takes as long with 5 songs, without a tiebreak in the totals", async () => {
    const g = await enter("draw", {}, { winner: 1, why: "tiebreak" });
    g.tick(3.85);
    expect(g.texts()).not.toContain(" wins");
    expect(g.texts().filter((t) => t === "495.67%").length).toBeGreaterThanOrEqual(2);
    g.tick(0.8);
    expect(g.texts()).toContain(" wins");
    expect(count(g, "sweep")).toBe(1);
  });

  test("of a draw has no winner, and adds nothing up when the other left", async () => {
    const g = await enter("draw");
    g.tick(4.5);
    expect(g.texts()).toContain("Draw");
    expect(g.texts()).not.toContain(" wins");
    expect([count(g, "win"), count(g, "lose"), count(g, "ready")]).toEqual([0, 0, 1]);
    const h = await enter("left");
    h.tick(0.2);
    expect(over(h)).toEqual([]);
    expect(h.texts()).toContain("Rematch");
    expect(count(h, "win")).toBe(1);
  });

  test("is skipped by a tap, and Rematch can be pressed right after", async () => {
    const g = await enter("won");
    g.tick(1.5);
    expect(g.touch(1200, 500)).toBe(true);
    g.tick(0.6);
    expect(g.texts()).not.toContain("Total accuracy");
    expect(g.touch(1920 - 480, 130)).toBe(true);
    expect(g.said.filter((m) => m.t === "rematch")).toHaveLength(1);
  });

  test.each([["Back to 1v1", 1720, 140], ["Rematch", 1440, 130]])("isn't skipped into %s, which can't be seen yet", async (_, x, y) => {
    for (const between of [0.1, 0.35, 0.45]) {
      const g = await enter("won");
      g.tick(1.5);
      g.touch(x, y);
      g.tick(between);
      g.touch(x, y);
      g.tick(0.1);
      expect(g.said).toEqual([]);
      g.tick(1);
      g.touch(x, y);
      expect(g.said).toHaveLength(1);
    }
  });

  test("keeps a rematch asked for meanwhile, and stops for its picks and bans", async () => {
    const g = await enter("won");
    g.tick(1.5);
    g.tell({ ...SCENES.won.state, rematch: [false, true] });
    g.tick(5);
    expect(g.texts()).toContain("Kaito_Mochi wants a rematch.");
    const h = await enter("won");
    h.tick(1.5);
    h.tell(state("choosing", { left: 30_000, attempt: 3 }));
    h.tick(1);
    expect(over(h)).toEqual([]);
    expect(h.texts()).toContain("Who picks first?");
  });

  test("isn't told again to who finds the match over", async () => {
    const g = await scene("won", { first: true });
    g.tick(1);
    expect(over(g)).toEqual([]);
    expect([count(g, "win"), count(g, "tick")]).toEqual([0, 0]);
  });

  test.each(["Mask", "RectMask2D", "CanvasGroup"])("ends on a phone without %s", async (gone) => {
    const g = await scene("between", { gone });
    g.tick(3);
    g.tell(SCENES.won.state);
    g.tick(8);
    expect(over(g)).toEqual([]);
    expect(g.texts()).toContain("Rematch");
    g.forgive();
  });
});

describe("the lights behind the picks and bans", () => {
  const lit = (g) => g.scan().filter((p) => p.picture);
  const film = (g) => g.scan().filter((p) => p.film);
  const plates = (g) => g.scan().filter((p) => p.name === "phigros-1v1-under");

  test.each([1920, 2400, 2520])("cover a screen of %d from the first frame, under everything else", async (width) => {
    const g = await scene("choosing", { width, first: true });
    const pieces = g.scan().filter((p) => p.parent !== undefined && p.name !== "phigros-1v1-shade" && p.kind !== "panel" && p.kind !== "canvas");
    const drawn = pieces.filter((p) => ["RawImage", "bar", "rect", "text", "cover"].includes(p.kind));
    expect(drawn[0]).toMatchObject({ kind: "RawImage", picture: "lights.jpg", tap: false });
    const [p] = lit(g);
    expect(p.x).toBeLessThanOrEqual(0);
    expect(p.x + p.w).toBeGreaterThanOrEqual(width);
    expect(p.y).toBeLessThanOrEqual(0);
    expect(p.y + p.h).toBeGreaterThanOrEqual(1080);
    expect(p.w / p.h).toBeCloseTo(1600 / 720, 3);
    expect(p.x + p.w / 2).toBeCloseTo(width / 2, 1);
  });

  test("play one clip through turns, picks and bans, which can be tapped as before", async () => {
    const g = await scene("choosing");
    g.tick(2);
    const [before] = film(g);
    expect(before).toMatchObject({ film: "lights.mp4", tap: false });
    expect(lit(g)).toHaveLength(1); // not the still one under it as well
    expect(before.playing).toBeGreaterThan(1);
    expect(g.touch(400, 600)).toBe(true);
    g.tick(0.5);
    expect(g.touch(1920 - 250, 1080 - 974)).toBe(true);
    expect(g.said.filter((m) => m.t === "choose")).toHaveLength(1);
    g.tell(state("choosing", { left: 30_000, turn: 2, cards: SCENES.theirs.state.cards }));
    g.tick(1);
    expect(film(g)).toHaveLength(1);
    expect(Math.abs(film(g)[0].playing - before.playing - 1.5)).toBeLessThan(0.2); // give or take the frames of the taps
  });

  test.each(["never", "bad", "none"])("aren't needed: a clip that's %s", async (clip) => {
    const g = await scene("choosing", { clip });
    g.tick(2);
    expect(lit(g).map((p) => p.picture)).toEqual(clip === "none" ? [] : ["lights.jpg"]);
    expect(lit(g).filter((p) => p.playing !== undefined && p.playing !== null)).toEqual([]);
    expect(g.touch(400, 600)).toBe(true);
    g.tick(0.5);
    expect(g.touch(1920 - 250, 1080 - 974)).toBe(true);
    expect(g.said.filter((m) => m.t === "choose")).toHaveLength(1);
    g.emit("scene", "SongSelector");
    g.tick(5);
    expect(g.logs.filter((l) => /lights/.test(l)).length).toBeLessThanOrEqual(1);
  });

  test("stand still with less motion", async () => {
    const g = await scene("choosing", { moves: false });
    g.tick(3);
    expect(film(g)).toEqual([]);
    expect(lit(g)).toHaveLength(1);
  });

  test("are gone with the screen, and only there", async () => {
    const g = await scene("choosing");
    g.tick(2);
    g.tell(SCENES.between.state, 6);
    g.tick(1);
    expect(lit(g)).toEqual([]);
    for (const name of ["waiting", "won", "list"]) expect(lit(await scene(name))).toEqual([]);
    const h = await scene("choosing");
    h.tick(2);
    h.emit("scene", "SongSelector");
    h.tick(0.1);
    expect(lit(h)).toEqual([]);
  });

  test("are dimmed while the coin flips, until the board is open or it's skipped", async () => {
    const dark = (g) => g.scan().find((p) => p.name === "phigros-1v1-dimmed")?.colour[3] ?? 0;
    for (const skip of [false, true]) {
      const g = await scene("waiting");
      g.tick(3);
      g.tell(state("choosing", { left: 30_000 }), 1.5);
      expect(lit(g)).toHaveLength(1);
      expect(film(g)).toEqual([]);
      expect(dark(g)).toBeCloseTo(0.6);
      if (skip) g.touch(960, 500);
      g.tick(skip ? 0.3 : 1.55);
      expect(dark(g)).toBeGreaterThan(0);
      expect(dark(g)).toBeLessThan(0.6);
      g.tick(0.7);
      expect(dark(g)).toBe(0);
      expect(film(g)).toHaveLength(1);
    }
  });

  test("leave no empty plate where there's no button", async () => {
    const at = (g) => plates(g).filter((p) => p.x > 1400 && p.y < 150);
    const g = await scene("theirs");
    g.tick(3);
    expect(at(g)).toEqual([]);
    g.tell(SCENES.choosing.state);
    g.tick(2);
    expect(at(g)).toHaveLength(1);
  });

  test.each(WIDTHS)("leave every text outside the cards on a dark plate ($width, long names: $long)", async (options) => {
    for (const name of ["choosing", "theirs", "choosing5", "chosen5"]) {
      const g = await scene(name, options);
      g.tick(4);
      const under = plates(g);
      const texts = g.scan().filter((p) => p.kind === "text" && p.text && !clear(p) && (p.y + p.h / 2 < 1080 - 746 || p.y + p.h / 2 > 1080 - 156) && p.x > -1000);
      expect(texts.length).toBeGreaterThan(8);
      for (const t of texts) {
        const middle = t.y + t.h / 2, left = t.x, right = t.x + t.w;
        const on = under.filter((p) => {
          const lean = (y) => (p.y + p.h - y) * 0.268;
          const [high, low] = [middle + t.size * 0.35, middle - t.size * 0.35];
          return low >= p.y && high <= p.y + p.h && left >= p.x - lean(high) - 1 && right <= p.x + p.w - lean(low) + 1;
        });
        const box = g.scan().filter((p) => p.kind === "bar" && (p.colour?.[3] ?? 1) > 0.99 && p.y <= middle && p.y + p.h >= middle && p.x - p.h * 0.268 <= left && p.x + p.w >= right);
        expect(on.length + box.length, `${name}: ${t.text}`).toBeGreaterThan(0);
      }
    }
  });
});

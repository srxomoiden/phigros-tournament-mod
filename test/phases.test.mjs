// the screens of a match, whose server is only what these tests say it says. whole.test.mjs has the real one
import { afterEach, describe, expect, test } from "vitest";
import { KAITO, LUMI, rounds, SCENES, scene as made, stage as staged, state } from "./scenes.mjs";

const games = [];
const kept = (g) => (games.push(g), g);
const scene = async (...args) => kept(await made(...args));
const stage = async (...args) => kept(await staged(...args));
afterEach(() => games.splice(0).forEach((g) => g.close()));

const press = (g, label, nth) => {
  expect(g.tap(label, nth), `a tap on ${label}`).toBe(true);
  g.tick(0.1);
};
const has = (g, ...texts) => expect(g.texts()).toEqual(expect.arrayContaining(texts));
const hasNot = (g, ...texts) => texts.forEach((t) => expect(g.texts()).not.toContain(t));

describe("the waiting room", () => {
  test("shows its code, both players and what's played, and gets ready", async () => {
    const g = await scene("waiting");
    has(g, "Lumi's match", "K7Q2MX", "Lumi", "#2418", "RKS 15.87", "Not ready", "Kaito_Mochi", "#0814", "RKS 15.92", "Ready",
      "15.0 - 16.9", "3", "96", "Kaito_Mochi is ready.");
    press(g, "Ready", 2);
    expect(g.said).toEqual([{ t: "ready", ready: true }]);
    g.tell(state("waiting", { players: [{ ...LUMI, ready: true, told: true }, { ...KAITO, ready: false, told: true }] }));
    has(g, "Waiting for Kaito_Mochi to be ready.");
    g.tick(1);
    press(g, "Cancel");
    expect(g.said[1]).toEqual({ t: "ready", ready: false });
  });

  test("keeps VS over both players", async () => {
    const g = await scene("waiting");
    g.tell(state("waiting", { players: [{ ...LUMI, told: true }, { ...KAITO, ready: false, told: true }] }));
    const drawn = g.scan(), last = drawn.findLastIndex((p) => p.text === "Kaito_Mochi");
    expect(drawn.findIndex((p) => p.text === "VS")).toBeGreaterThan(last);
  });

  test("invites with the code and a link", async () => {
    const g = await scene("alone");
    has(g, "Waiting for a player");
    expect(g.tap("Ready")).toBe(false); // nobody to play against
    press(g, "Invite");
    const host = g.lua(`return require("config").host`);
    expect(g.shared).toHaveLength(1);
    expect(g.shared[0]).toContain("K7Q2MX");
    expect(g.shared[0]).toContain(`https://${host}/r/K7Q2MX`);
    expect(g.shared[0]).toContain("15.0 - 16.9");
  });

  test("without enough songs in common asks its host to widen the range", async () => {
    const g = await scene("few");
    has(g, "You have 3 songs in common, a match needs 5.");
    expect(g.tap("Ready")).toBe(false);
    press(g, "Widen range");
    expect(g.said).toEqual([{ t: "range", range: [140, 179] }]);
    const guest = await scene("fewGuest");
    has(guest, "You have 3 songs in common, a match needs 5.");
    hasNot(guest, "Widen range");
    expect(guest.toasts).toEqual([]);
    guest.tell(state("waiting", { you: 2, range: [140, 179] }));
    expect(guest.toasts).toEqual(["The range is now 14.0 - 17.9"]);
  });

  test("waits to know the songs of both", async () => {
    const g = await stage();
    g.tell(state("waiting", { charts: 0, titles: 0, players: [{ ...LUMI, told: true }, { ...KAITO, ready: false, told: false }] }));
    has(g, "Comparing your songs...");
    expect(g.tap("Ready")).toBe(false);
  });

  test("tells who's away, and when this phone is", async () => {
    const g = await scene("away");
    has(g, "Away", "Waiting for Kaito_Mochi to come back.");
    hasNot(g, "Connecting again...");
    g.lua(`require("net").on.down(1)`);
    g.tick();
    has(g, "Connecting again...");
  });

  test("is left at once alone, and after a question with someone", async () => {
    const g = await scene("alone");
    press(g, "arrow-left");
    expect(g.said).toEqual([{ t: "leave" }]);
    has(g, "1v1", "Create a match");
    const two = await scene("waiting");
    press(two, "arrow-left");
    expect(two.popup).toMatchObject({ title: "Leave the room?" });
    two.answer(false);
    two.tick();
    expect(two.said).toEqual([]);
    press(two, "arrow-left");
    two.answer(true);
    two.tick();
    expect(two.said).toEqual([{ t: "leave" }]);
  });
});

describe("picks and bans", () => {
  test("take a tap on a chart, then on the button", async () => {
    const g = await stage();
    g.tell(state("choosing", { left: 30_000 }));
    has(g, "Pick and ban", "Pick one chart", "Glass Meridian", "Ayane Holt", "IN 15.8", "Violet Engine", "AT 16.9", "30", "Picking", "Waiting", "A", "B", "Decider");
    expect(g.tap("Pick", 3)).toBe(false); // nothing is chosen, the first two are the steps'
    press(g, "Tidal Archive");
    expect(g.said).toEqual([]);
    press(g, "Violet Engine");
    press(g, "Pick", 3);
    g.tap("Pick", 3); // a second tap does nothing
    expect(g.said).toEqual([{ t: "choose", turn: 1, card: 5 }]);
  });

  test("take a finger anywhere on a slanted card, and none beside it", async () => {
    for (const songs of [3, 5]) {
      const g = await stage();
      g.tell(state("choosing", { songs, left: 30_000 }));
      const cards = g.scan().filter((p) => p.cover);
      expect(cards).toHaveLength(songs === 3 ? 5 : 7);
      const lit = () => g.scan().filter((p) => p.name === "phigros-1v1-bar" && p.h > 500).map((p) => p.colour[3] === 1);
      for (const [i, { x, y, w, h }] of cards.entries()) {
        for (const up of [0.03, 0.3, 0.5, 0.75, 0.97]) {
          for (const along of [0.08, 0.5, 0.92]) {
            const lean = (1 - up) * h * 0.268;
            g.touch(x + along * w - lean, y + up * h);
            g.tick(0.1);
            expect(lit(), `${along}, ${up} of card ${i + 1}`).toEqual(cards.map((_, j) => j === i));
          }
        }
      }
    }
  });

  test("leave what's taken alone, and forget the choice of an older turn", async () => {
    const g = await scene("choosing");
    has(g, "Ban one chart");
    press(g, "Ban", 4); // two of the steps, one on a card
    expect(g.said).toEqual([{ t: "choose", turn: 4, card: 1 }]);
    const h = await stage();
    h.tell(SCENES.choosing.state);
    h.tap("mizuki.k"); // picked
    h.tick();
    expect(h.tap("Ban", 4)).toBe(false);
    press(h, "Glass Meridian");
    h.tell(state("choosing", { left: 30_000, turn: 4, cards: SCENES.choosing.state.cards.map((c, i) => (i ? c : { ...c, state: "pick", by: 1 })) }));
    expect(h.tap("Ban", 4)).toBe(false);
    expect(h.said).toEqual([]);
  });

  test("start with nothing chosen in a rematch", async () => {
    const g = await stage();
    g.tell(state("choosing", { left: 30_000 }));
    press(g, "Glass Meridian");
    g.tell(SCENES.won.state);
    g.tick(1);
    g.tell(state("choosing", { left: 30_000, attempt: 3 }));
    g.tick(1);
    expect(g.tap("Pick", 3)).toBe(false);
    press(g, "Glass Meridian");
    press(g, "Pick", 3);
    expect(g.said).toEqual([{ t: "choose", turn: 1, card: 1 }]);
  });

  test("of the other can only be watched", async () => {
    const g = await scene("theirs");
    has(g, "Kaito_Mochi is banning", "Banning", "Waiting");
    g.tap("Glass Meridian");
    g.tick();
    expect(g.said).toEqual([]);
  });

  test("count down each frame without being drawn again", async () => {
    const g = await scene("theirs", { sound: "bad" });
    const bar = () => g.scan().find((p) => p.name === "phigros-1v1-left").w;
    has(g, "4");
    const long = bar();
    g.tick(1);
    const before = g.made;
    has(g, "3");
    expect(bar()).toBeLessThan(long);
    g.tick(5);
    has(g, "0");
    expect(bar()).toBe(0);
    expect(g.made).toBe(before);
  });

  test("have 7 charts in a match of 5 songs, then show what they made for a moment", async () => {
    const g = await stage();
    g.tell(SCENES.chosen5.before);
    expect(g.scan().filter((p) => p.cover)).toHaveLength(7);
    g.tell(SCENES.chosen5.state);
    has(g, "The songs are set", "Decider");
    press(g, "Continue");
    has(g, "Song 1 of 5");
    const waited = await scene("chosen5");
    has(waited, "The songs are set");
    waited.tick(6);
    has(waited, "Song 1 of 5");
  });
});

test.each(["waiting", "between"])("a second tap on Ready doesn't cancel it (%s)", async (name) => {
  const g = await scene(name);
  const { x, y, w, h } = g.scan().findLast((p) => p.text === "Ready");
  const tap = () => (g.touch(x + w / 2, y + h / 2), g.tick(0.1));
  tap();
  const s = SCENES[name].state;
  g.tell({ ...s, players: [{ ...s.players[0], ready: true }, { ...s.players[1], ready: false }] });
  tap();
  expect(g.said).toEqual([{ t: "ready", ready: true }]);
  g.tick(1);
  tap();
  expect(g.said[1]).toEqual({ t: "ready", ready: false });
});

describe("between two songs", () => {
  test("the totals, who leads, and what's next", async () => {
    const g = await scene("between");
    has(g, "Song 3 of 3", "99.10%", "99.62%", "99.54%", "98.85%", "Up next", "198.64%", "198.47%", "You lead by 0.17% before the last song.",
      "Red Shift Parade", "Orbit Drive", "AT 16.6", "Your best 98.74%", "Kaito_Mochi is ready", "Starts by itself in 0:42");
    g.tick(2);
    has(g, "Starts by itself in 0:40");
    press(g, "Ready");
    expect(g.said).toEqual([{ t: "ready", ready: true }]);
  });

  test("the lead is what the two totals on the screen are apart", async () => {
    const g = await stage();
    g.tell({ ...SCENES.between.state, totals: [198.376, 198.464] });
    g.tick(1);
    has(g, "198.38%", "198.46%", "You trail by 0.08% before the last song.");
  });

  test("before the first song nobody leads", async () => {
    const g = await scene("first");
    has(g, "Song 1 of 3", "Up next", "Kaito_Mochi isn't ready yet");
    hasNot(g, "0.00%");
  });

  test("a song left counts 0%, and one away holds the start", async () => {
    const g = await scene("between5");
    has(g, "Song 5 of 5", "0.00%", "You trail by 97.03% before the last song.", "Waiting for Kaito_Mochi to come back");
    expect(g.texts().filter((t) => t.startsWith("Starts by itself"))).toEqual([]);
  });

  test("a tiebreak", async () => {
    const g = await scene("tiebreak");
    has(g, "Tiebreak", "Your totals are level, this song decides.");
    hasNot(g, "Song 7 of 5");
  });

  test("the other still playing, with how they do", async () => {
    const g = await scene("playing");
    has(g, "Song 3 of 3", "99.12%", "98.70%", "297.76%", "297.17%", "Kaito_Mochi is still playing", "The totals count once this song is over.");
    hasNot(g, "Ready");
    g.lua(`require("match").theirs = { accuracy = 98.8, score = 700000 }`);
    g.tick(1);
    has(g, "98.80%", "297.27%");
  });
});

describe("the countdown to a song", () => {
  const shown = (g) => g.scan().filter((p) => p.kind !== "canvas" && !p.name.startsWith("phigros-1v1-start"));
  /** both were ready, in a match between two songs or before its first */
  const starts = (from, over = {}) => ({ ...from, phase: "playing", attempt: from.attempt + 1, left: 20_000, status: ["starting", "starting"],
    players: from.players.map((p) => ({ ...p, ready: false, here: true })), ...over });

  test.each(["between", "between5", "first", "tiebreak"])("goes over the screen there was, which only says they're ready (%s)", async (name) => {
    const g = await scene(name), before = g.texts(), covers = g.scan().filter((p) => p.cover).length, { made } = g;
    const foot = ["Ready", "Kaito_Mochi is ready", "Kaito_Mochi isn't ready yet", "Waiting for Kaito_Mochi to come back", "They have 2 minutes"];
    g.tell(starts(SCENES[name].state));
    has(g, "You're both ready");
    hasNot(g, "Ready", "Cancel");
    expect(g.texts().filter((t) => /Starts by itself|\d:\d\d/.test(t))).toEqual([]);
    has(g, ...before.filter((t) => t && !foot.includes(t) && !t.startsWith("Starts by itself")));
    expect(g.scan().filter((p) => p.cover)).toHaveLength(covers);
    expect(g.made - made).toBeLessThan(30);
  });

  test("says when it's the time that ran out", async () => {
    const g = await scene("tiebreak"); // 9 seconds left
    g.tick(9);
    g.tell(starts(SCENES.tiebreak.state));
    has(g, "Starting now");
    hasNot(g, "You're both ready", "Ready");
  });

  test("is over a screen that's gone when the song is asked for", async () => {
    const g = await scene("between");
    g.tell(starts(SCENES.between.state));
    for (let i = 0; i < 160 && !g.played.length; i++) {
      expect(shown(g).length).toBeGreaterThan(i < 130 ? 20 : -1);
      g.tick(1 / 30);
    }
    expect(g.played).toHaveLength(1);
    expect(shown(g)).toEqual([]);
    expect(g.errors).toEqual([]);
    g.tick(3);
    expect(g.song).toBeTruthy();
  });

  test("goes on under a question about leaving, whose answer still counts", async () => {
    for (const leaves of [true, false]) {
      const g = await scene("between");
      press(g, "arrow-left");
      expect(g.popup.title).toBe("Leave the match?");
      g.tell(starts(SCENES.between.state));
      g.tick(1);
      expect(g.popup.title).toBe("Leave the match?");
      g.answer(leaves);
      g.tick(4.5);
      g.tick(0.1);
      g.tick(0.1);
      expect(g.played).toHaveLength(leaves ? 0 : 1);
      expect(g.lua(`return require("match").state ~= nil`)).toBe(!leaves);
      if (leaves) expect(g.scan().filter((p) => p.name.startsWith("phigros-1v1-start"))).toEqual([]);
    }
  });

  test("comes over the game's result screen too, without one of the mod's", async () => {
    const g = await scene("between");
    g.emit("scene", "LevelOver");
    g.tick(0.1);
    g.tell(starts(SCENES.between.state));
    g.tick(1);
    expect(g.texts().filter(Boolean)).toEqual(["3"]);
    for (let i = 0; i < 8; i++) g.tick(0.5);
    expect(g.played).toHaveLength(1);
  });
});

describe("an opponent who left the song", () => {
  test("is judged once: 0%, or the song again", async () => {
    for (const [yes, again] of [[true, false], [false, true]]) {
      const g = await scene("settling");
      expect(g.popup).toMatchObject({ title: "Kaito_Mochi left the song", yes: "Count 0%", no: "Play again", danger: true });
      expect(g.popup.message).toContain("Red Shift Parade");
      expect(g.popup.message).toContain("0:2");
      expect(g.popup.progress).toBeGreaterThan(0.8);
      g.answer(yes);
      g.tick(1);
      expect(g.said).toEqual([{ t: "settle", attempt: 3, again }]);
      g.tell(SCENES.settling.state); // said again, as after the line dropped
      g.tick(1);
      expect(g.popup).toBeNull();
    }
  });

  test("is judged in each match, whose songs count from 1 again", async () => {
    const g = await scene("settling");
    g.answer(true);
    g.tick(1);
    g.lua(`require("match").leave()`);
    g.tick(1);
    g.lua(`require("match").enter("AAAAAA", "other") require("net").on.message({ t = "welcome", token = "other" })`);
    g.tell({ ...state("waiting"), code: "AAAAAA" });
    g.tell({ ...SCENES.settling.state, code: "AAAAAA" });
    g.tick(1);
    expect(g.popup?.title).toBe("Kaito_Mochi left the song");
  });

  test("is no more to judge once the time is up", async () => {
    const g = await scene("settling");
    g.tell(state("ready", { left: 60_000, turn: 5, round: 3, attempt: 3, rounds: rounds(3, [99.1, 99.62], [99.54, 98.85]), totals: [198.64, 198.47] }));
    g.tick(1);
    expect(g.popup).toBeNull();
    expect(g.said).toEqual([]);
  });

  test("waits for the other's choice", async () => {
    const g = await scene("judged");
    expect(g.popup).toBeNull();
    has(g, "You left the song", "Kaito_Mochi picks: play it again, or 0% for you. 0:27");
  });
});

test.each(["100%", "%d", "50% off", "Kai%s"])("a player named %j", async (name) => {
  const players = [LUMI, { ...KAITO, name }];
  const g = await stage();
  g.tell({ ...SCENES.judged.state, players });
  g.tick(1);
  has(g, `${name} picks: play it again, or 0% for you. 0:26`);
  g.tell({ ...SCENES.playing.state, status: ["left", "playing"], players });
  g.tick(1);
  has(g, `${name} picks what it counts for once they're done`);
  g.tell({ ...SCENES.settling.state, players });
  g.tick(1);
  expect(g.popup.title).toBe(`${name} left the song`);
  for (const each of ["waiting", "choosing", "theirs", "between", "between5", "playing", "won", "left"]) {
    g.tell({ ...SCENES[each].state, players: SCENES[each].state.players.map((p, i) => (i ? { ...p, name } : p)) });
    g.tick(1);
    expect(g.texts().some((t) => t.includes(name)), each).toBe(true);
  }
});

describe("the result", () => {
  test("of a match won, and the digits it takes", async () => {
    const g = await scene("won");
    has(g, "Lumi", "wins by 0.09%", "297.76%", "297.67%", "99.12%", "99.20%", "3 songs, constant 15.0 - 16.9", "Rematch", "Back to 1v1");
    const close = await scene("close");
    has(close, "wins by 0.00002%", "297.76001%", "297.76003%");
  });

  // 298.464 and 298.376 are 0.088 apart, which reads 0.09 next to 298.46 and 298.38
  test("is won by what the two totals on the screen are apart", async () => {
    const g = await stage();
    g.tell({ ...SCENES.won.state, totals: [298.464, 298.376] });
    g.tick(1);
    has(g, "298.46%", "298.38%", "wins by 0.08%");
  });

  test("decided another way", async () => {
    has(await scene("left"), "wins, opponent left");
    has(await scene("draw"), "Draw", "495.67%");
    const over = { round: 3, attempt: 3, rounds: rounds(3, [99.1, 99.1], [99, 99], [98, 98]), totals: [296.1, 296.1] };
    const score = await stage();
    score.tell(state("over", { ...over, winner: 2, why: "score" }));
    has(score, "Kaito_Mochi", "wins on score");
    const tie = await stage();
    tie.tell(state("over", { ...over, winner: 1, why: "tiebreak" }));
    has(tie, "wins the tiebreak");
  });

  test("is played again when both want to", async () => {
    const g = await scene("won");
    press(g, "Rematch");
    expect(g.said).toEqual([{ t: "rematch" }]);
    g.tell({ ...SCENES.won.state, rematch: [true, false] });
    has(g, "Waiting for Kaito_Mochi...");
    g.tap("Rematch");
    expect(g.said).toHaveLength(1);
    const asked = await scene("won");
    asked.tell({ ...SCENES.won.state, rematch: [false, true] });
    has(asked, "Kaito_Mochi wants a rematch.");
    asked.tell(state("choosing", { left: 30_000 }));
    has(asked, "Pick one chart");
  });

  test("has no rematch once the other is gone", async () => {
    const left = await scene("left");
    expect(left.tap("Rematch")).toBe(false);
    const g = await scene("won");
    g.tell({ t: "state", phase: "closed" });
    has(g, "Kaito_Mochi left.", "297.76%");
    expect(g.tap("Rematch")).toBe(false);
    press(g, "Back to 1v1");
    has(g, "Create a match");
  });

  test("goes back to the list", async () => {
    const g = await scene("won");
    press(g, "Back to 1v1");
    expect(g.said).toEqual([{ t: "leave" }]);
    has(g, "Create a match");
  });
});

test("leaving a match is asked first, and not once it's over", async () => {
  for (const name of ["choosing", "between", "playing"]) {
    const g = await scene(name);
    press(g, "arrow-left");
    expect(g.popup).toMatchObject({ title: "Leave the match?", yes: "Leave", danger: true });
    expect(g.popup.message).toContain("Kaito_Mochi wins");
    g.answer(true);
    g.tick();
    expect(g.said).toEqual([{ t: "leave" }]);
    has(g, "Create a match");
  }
  const g = await scene("choosing");
  press(g, "arrow-left");
  g.tell(SCENES.left.state);
  g.tick(1);
  expect(g.popup).toBeNull();
});

test("a song's row can be read however many there are", async () => {
  for (const name of ["between", "between5", "tiebreak", "won", "draw"]) {
    const small = (await scene(name)).scan().filter((p) => p.kind === "text" && p.text && p.size < 18);
    expect(small.map((p) => p.text), name).toEqual([]);
  }
});

test("the line at the bottom keeps off the totals", async () => {
  const g = await scene("between5", { long: true });
  const [line] = g.scan().filter((p) => p.text?.startsWith("Waiting for"));
  const bars = g.scan().filter((p) => p.h === 108);
  expect(bars).toHaveLength(2);
  for (const bar of bars) expect(box(g, line).high).toBeLessThan(bar.y);
});

/** where a text is, as high as its letters */
function box(g, p) {
  if (p.kind !== "text") return { left: p.x, right: p.x + p.w, low: p.y, high: p.y + p.h };
  const wide = g.measure(p.text, p.size), x = p.x + ((p.w - wide) * (p.align % 3)) / 2, y = p.y + p.h / 2;
  return { left: x, right: x + wide, low: y - p.size * 0.35, high: y + p.size * 0.35 };
}

describe.each([1920, 2400])("on a screen %d wide", (width) => {
  test.each(Object.keys(SCENES).flatMap((name) => [[name, false], [name, true]]))("%s fits, stretched: %s", async (name, long) => {
    const g = await scene(name, { width, long });
    const seen = g.scan().filter((p) => p.name !== "phigros-1v1-start-text"); // a countdown's number is meant to be over it all
    const found = seen.filter((p) => (p.kind === "text" && p.text) || p.avatar !== undefined && p.w < 100 || p.icon && p.w < 100)
      .map((p) => ({ what: p.text ?? p.icon ?? "avatar", ...box(g, p) }));
    expect(found.length).toBeGreaterThan(3);
    const wrong = found.filter((b) => b.left < 0 || b.right > width || b.low < 0 || b.high > 1080).map((b) => `${b.what} is off the screen`);
    found.forEach((a, i) => found.slice(i + 1).forEach((b) => {
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.low < b.high - 1 && b.low < a.high - 1) wrong.push(`${a.what} / ${b.what}`);
    }));
    expect(wrong).toEqual([]);
  });
});

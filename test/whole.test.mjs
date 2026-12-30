// whole matches between two phones with the mod, tapped through as players would, and a server
import { describe, expect, test } from "vitest";
import { boot, sleep, until } from "./game.mjs";
import { withServer } from "./server.mjs";

const SPEED = 20;
const server = withServer(SPEED);
/** a match on its own phones, next to the others */
const match = (name, run) => test.concurrent(name, async () => {
  const games = [];
  await run(async (tag, options = {}) => {
    const g = await boot({ host: server.host, clock: "real", speed: SPEED, tag, ...options });
    games.push(g);
    g.who = tag;
    return g;
  });
  games.forEach((g) => g.close());
}, 40_000);

/** a tap on what may be gone by now */
const tap = (g, label, nth) => {
  try {
    return g.tap(label, nth);
  } catch {
    return false;
  }
};
const stateOf = (g) => g.lua(`return require("match").state`);
const shows = (g, text) => g.texts().includes(text);
const wait = (g, text) => until(() => shows(g, text), { what: `${text} on ${g.who}, with ${JSON.stringify(g.texts())}`, timeout: 3000 });
async function press(g, label, nth) {
  await until(() => g.tap(label, nth), { what: `a tap on ${label} on ${g.who}, with ${JSON.stringify(g.texts())}`, timeout: 3000 });
  await sleep(20);
}

/** a play of a song of 1000 notes */
const playOf = (good, miss = 0) => ({ perfect: 1000 - good - miss, good, bad: 0, miss, combo: 1000 - miss,
  accuracy: (100 * (1000 - good - miss) + 65 * good) / 1000, score: 1_000_000 - 350 * good - 1000 * miss });

/** what a player does next by what's on their screen. plays gives how each song of theirs ends */
async function act(g, plays) {
  if (g.song) {
    if (g.ended === g.played.length) return;
    g.ended = g.played.length;
    const play = plays[g.count = (g.count ?? 0) + 1] ?? playOf(10);
    g.score({ ...play, perfect: Math.floor(play.perfect / 2) });
    await sleep(60);
    if (play.hangs) return;
    if (play.leaves) return g.emit("scene", "SongSelector");
    return g.finish(play);
  }
  if (g.scene === "LevelOver") return g.emit("scene", "SongSelector");
  if (g.popup) return;
  const texts = g.texts();
  if (texts.includes("Continue")) return void tap(g, "Continue");
  for (const kind of ["Pick", "Ban"]) {
    if (!texts.includes(`${kind} one chart`)) continue;
    const { cards, turn } = stateOf(g);
    if (g.turn === turn) return;
    tap(g, "phigros-1v1-cover", cards.findLastIndex((c) => c.state === "open") + 1);
    await sleep(20);
    const labels = g.texts().filter((t) => t === kind).length;
    if (tap(g, kind, labels)) g.turn = turn;
    return;
  }
  if (texts.includes("Ready") && !texts.includes("Cancel")) {
    // the seats say it too: the button is the last
    tap(g, "Ready", texts.filter((t) => t === "Ready").length);
  }
}

/** both play until the match is over */
async function playOut(phones, plays, also = async () => {}) {
  const start = Date.now();
  while (!phones.every((g) => stateOf(g)?.phase === "over" && g.scene !== "Level" && !g.song)) {
    if (Date.now() - start > 15_000) throw new Error(`the match stopped at ${JSON.stringify(phones.map((g) => [g.scene, g.texts(), g.popup, g.errors, g.logs.slice(-8), stateOf(g)?.phase]))}`);
    for (const [i, g] of phones.entries()) await act(g, plays[i]);
    await also();
    await sleep(15);
  }
  phones.forEach((g) => g.scene === "LevelOver" && g.emit("scene", "SongSelector"));
}

/** Alice makes a match, Bob comes by its link */
async function together(phone, songs) {
  const alice = await phone("Alice#0042");
  await press(alice, "swords");
  await press(alice, "Create a match");
  await press(alice, `${songs} songs`);
  await press(alice, "Create");
  await wait(alice, "Waiting for a player");
  await press(alice, "Invite");
  const [link] = alice.shared[0].match(/https:\/\/\S+/);
  const page = await (await fetch(server.url + new URL(link).pathname)).text();
  const bob = await phone("Bob#0007");
  bob.emit("link", page.match(/phigrospp:\/\/1v1\/\w+/)[0]);
  await until(() => bob.popup?.title === "Join Alice's match?");
  bob.answer(true);
  await wait(alice, "Bob");
  await wait(bob, "Alice");
  return [alice, bob];
}

const digits = (value) => `${value.toFixed(2)}%`;

describe.each([3, 5])("a match of %d songs", (songs) => {
  match("ends the same on both phones, and is played again", async (phone) => {
    const [alice, bob] = await together(phone, songs);
    const plays = [[], []];
    for (let i = 1; i <= songs * 2; i++) {
      plays[0][i] = playOf(10 + i);
      plays[1][i] = playOf(i % 2 ? 9 : 30);
    }
    const total = (who, from) => plays[who].slice(from, from + songs).reduce((sum, p) => sum + p.accuracy, 0);
    for (const from of [1, songs + 1]) {
      await playOut([alice, bob], plays);
      const [a, b] = [total(0, from), total(1, from)];
      for (const g of [alice, bob]) {
        await wait(g, `wins by ${digits(Math.abs(digits(a).slice(0, -1) - digits(b).slice(0, -1)))}`);
        expect(g.texts()).toEqual(expect.arrayContaining([a > b ? "Alice" : "Bob", digits(a), digits(b), "Rematch"]));
        expect(g.toasts).toEqual([]);
      }
      expect(stateOf(alice).rounds.map((r) => [r.card, r.plays])).toEqual(stateOf(bob).rounds.map((r) => [r.card, r.plays]));
      if (from > 1) break;
      alice.turn = bob.turn = undefined;
      await press(alice, "Rematch");
      await wait(bob, "Alice wants a rematch.");
      await press(bob, "Rematch");
      await until(() => [alice, bob].every((g) => stateOf(g).phase !== "over"));
    }
    const chosen = stateOf(alice).rounds.map((r) => stateOf(alice).cards[r.card - 1]);
    expect(alice.played.slice(-songs).map((p) => [p.id, p.level])).toEqual(chosen.map((c) => [c.id, c.level]));
    expect(alice.played).toEqual(bob.played);
    expect(alice.played.every((p) => p.mods === 0)).toBe(true);
    await press(bob, "Back to 1v1");
    await wait(alice, "Bob left.");
    await press(alice, "Back to 1v1");
    await wait(alice, "Create a match");
  });

  match("goes on through lost connections", async (phone) => {
    const [alice, bob] = await together(phone, songs);
    let last = Date.now(), drops = 0;
    await playOut([alice, bob], [[], []], async () => {
      if (Date.now() - last < 250) return;
      last = Date.now();
      [alice, bob][drops++ % 2].drop();
    });
    expect(drops).toBeGreaterThan(5);
    await wait(alice, "Draw"); // equal plays: the tiebreaks were played too
    expect(stateOf(alice).winner).toBe("draw");
    expect(stateOf(bob).rounds).toEqual(stateOf(alice).rounds);
    expect(stateOf(alice).rounds).toHaveLength(songs + 2);
  });
});

match("a song left is judged by the other: played again, then 0%", async (phone) => {
  const [alice, bob] = await together(phone, 3);
  const leaves = { ...playOf(0), leaves: true };
  const answers = [false, true]; // play again, count 0%
  await playOut([alice, bob], [[], [undefined, leaves, playOf(0), leaves]], async () => {
    if (alice.popup?.title !== "Bob left the song") return;
    alice.answer(answers.shift());
    await sleep(60);
  });
  expect(answers).toEqual([]);
  const { rounds, winner } = stateOf(alice);
  expect(rounds.map((r) => r.plays[1].zero)).toEqual([false, true, false]);
  expect(winner).toBe(1);
  await wait(bob, "wins by " + digits(100 - 2 * 0.35 + 0.35 * 0));
});

match("a game closed in a song comes back to the match", async (phone) => {
  const [alice, bob] = await together(phone, 3);
  let closed = false;
  const phones = [alice, bob];
  await playOut(phones, [[], [undefined, playOf(5), { ...playOf(0), hangs: true }]], async () => {
    if (alice.popup?.title === "Bob left the song") alice.answer(false);
    if (closed || bob.count !== 2) return;
    closed = true;
    bob.close();
    phones[1] = await phone("Bob#0007", { files: bob.files });
  });
  expect(closed).toBe(true);
  expect(stateOf(phones[1]).rounds).toEqual(stateOf(alice).rounds);
});

match("one phone alone against the bot", async (phone) => {
  const g = await phone("Alice#0042");
  await press(g, "swords");
  await press(g, "Practice with a bot");
  await until(() => g.popup?.title === "Practice with a bot");
  g.answer(true);
  await wait(g, "RKS 0.00");
  expect(shows(g, "Invite")).toBe(false);
  await playOut([g], [[]]);
  expect(stateOf(g).bot).toBe(true);
  await press(g, "Rematch");
  g.turn = undefined;
  await until(() => stateOf(g).phase !== "over", { what: "the bot's rematch" });
});

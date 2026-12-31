// a whole match between two phones with the mod, tapped through as players would, and a server
import { test } from "vitest";
import { boot, sleep, until } from "./game.mjs";
import { withServer } from "./server.mjs";

const SPEED = 20;
// the server's clock goes slower: at the games' speed its 20 seconds to get in a song are one, and a machine that stands
// still for it has the song counted as left and played again
export const server = withServer(10);
/** a match on its own phones, next to the others */
export const match = (name, run) => test.concurrent(name, async () => {
  const games = [];
  await run(async (tag, options = {}) => {
    const g = await boot({ host: server.host, clock: "real", speed: SPEED, tag, ...options });
    games.push(g);
    g.who = tag;
    return g;
  });
  games.forEach((g) => g.close());
}, 80_000);

/** a tap on what may be gone by now */
const tap = (g, label, nth) => {
  try {
    return g.tap(label, nth);
  } catch {
    return false;
  }
};
export const stateOf = (g) => g.lua(`return require("match").state`);
export const shows = (g, text) => g.texts().includes(text);
const seen = (g) => JSON.stringify([g.scene, g.texts(), g.popup, g.toasts, g.errors, stateOf(g)?.phase]);
export const wait = (g, text) => until(() => shows(g, text), { what: () => `${text} on ${g.who}, with ${seen(g)}`, timeout: 3000 });
export async function press(g, label, nth) {
  await until(() => g.tap(label, nth), { what: () => `a tap on ${label} on ${g.who}, with ${seen(g)}`, timeout: 3000 });
  await sleep(20);
}

/** a play of a song of 1000 notes */
export const playOf = (good, miss = 0) => ({ perfect: 1000 - good - miss, good, bad: 0, miss, combo: 1000 - miss,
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
export async function playOut(phones, plays, also = async () => {}) {
  const start = Date.now();
  while (!phones.every((g) => stateOf(g)?.phase === "over" && g.scene !== "Level" && !g.song)) {
    if (Date.now() - start > 35_000) throw new Error(`the match stopped at ${JSON.stringify(phones.map((g) => [g.scene, g.texts(), g.popup, g.errors, g.logs.slice(-8), stateOf(g)?.phase]))}`);
    for (const [i, g] of phones.entries()) await act(g, plays[i]);
    await also();
    await sleep(15);
  }
  phones.forEach((g) => g.scene === "LevelOver" && g.emit("scene", "SongSelector"));
}

/** Alice makes a match, Bob comes by its link */
export async function together(phone, songs) {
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

export const digits = (value) => `${value.toFixed(2)}%`;

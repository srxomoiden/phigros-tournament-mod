// the mod's match against the real server: Alice's game runs the mod, Bob is a player of the server's tests
import { afterEach } from "vitest";
import { boot, SONGS, until } from "./game.mjs";
import { withServer } from "./server.mjs";
import { join, open, ready as pressReady } from "../server/test/player.ts";

export const SPEED = 20; // 30 seconds are 1.5
export const server = withServer(SPEED);

/** every IN and AT of the fake game, as Bob's game has them */
export const CHARTS = SONGS.flatMap((s) => ["IN", "AT"].filter((level) => s.charts[level])
  .map((level) => ({ id: s.id, level, constant: Math.round(s.charts[level].constant * 10) })));

export const games = [];
/** a game with the mod's match alone, its screens come later */
export async function play(options = {}) {
  const g = await boot({ host: server.host, clock: "real", speed: SPEED, main: `require("match")`, ...options });
  games.push(g);
  g.match = (call) => g.lua(`return require("match").${call}`);
  Object.defineProperty(g, "state", { get: () => g.match("state") });
  g.see = (check, what = String(check)) => until(() => g.state && check(g.state), { what, timeout: 5000 });
  return g;
}
/** a game closed before its test ends, giving the files it leaves */
export function quit(g) {
  games.splice(games.indexOf(g), 1);
  g.close();
  return g.files;
}

afterEach(() => games.splice(0).forEach((g) => g.close()));

export const session = (g) => g.files["data/session.json"] && JSON.parse(g.files["data/session.json"]);
/** what goes to the server, by its t */
export const sent = (g, t) => g.sent.filter((m) => m !== "ping").map((m) => JSON.parse(m)).filter((m) => !t || m.t === t);

/** Alice, whose game runs the mod, in a room of hers with Bob */
export async function room(rules = {}, options = {}) {
  const { code, token } = await open(server.url, { range: [140, 170], ...rules });
  const g = await play(options);
  g.match(`enter("${code}", "${token}")`);
  await g.see((s) => s.phase === "waiting");
  const bob = await join(server.url, code, undefined, { name: "Bob", number: 7 });
  bob.tell(CHARTS);
  await g.see((s) => s.charts > 0);
  return { g, bob, code, token };
}

/** both ready, and through the picks and bans */
export async function chosen(rules, options) {
  const made = await room(rules, options);
  const { g, bob } = made;
  g.match("ready(true)");
  pressReady(bob);
  await g.see((s) => s.phase === "choosing");
  while (g.state.phase === "choosing") {
    const { turn, steps, cards, you } = g.state;
    const card = cards.findIndex((c) => c.state === "open") + 1;
    if (steps[turn - 1].by === you) g.match(`choose(${card})`);
    else bob.send({ t: "choose", turn, card });
    await g.see((s) => s.turn > turn || s.phase !== "choosing");
  }
  return made;
}

/** both in the song */
export async function begun({ g, bob }) {
  const { attempt } = g.state;
  g.match("ready(true)");
  pressReady(bob);
  await bob.until((s) => s.phase === "playing");
  bob.send({ t: "started", attempt: attempt + 1 });
  await until(() => g.song, { what: "the song" });
  await bob.until((s) => s.status.every((x) => x === "playing"));
}

export const STATS = { perfect: 980, good: 15, bad: 0, miss: 5, score: 985_000, accuracy: 98.975, combo: 300 };

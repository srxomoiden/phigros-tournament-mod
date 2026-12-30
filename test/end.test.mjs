import { expect, test } from "vitest";
import { begun, chosen, play, room, server, session, STATS } from "./duel.mjs";
import { until } from "./game.mjs";
import { open, result } from "../server/test/player.ts";

test("a match is won once its opponent leaves it", async () => {
  const { g, bob } = await chosen();
  bob.send({ t: "leave" });
  await g.see((s) => s.phase === "over");
  expect(g.state).toMatchObject({ winner: 1, why: "left", players: [{ here: true }, { here: false }] });
  g.match("leave()");
  expect([g.state, session(g)]).toEqual([undefined, undefined]);
});

test("a match played to its end is played again, and its last result stays once the other is gone", async () => {
  const made = await chosen(), { g, bob } = made;
  for (let round = 1; round <= 3; round++) {
    await begun(made);
    g.finish({ ...STATS, perfect: 980 + round, miss: 5 - round });
    result(bob, 99);
    await g.see((s) => s.phase === "over" || s.round > round);
    g.emit("scene", "SongSelector");
  }
  expect(g.state).toMatchObject({ winner: 1, why: "acc" });
  g.match("rematch()");
  bob.send({ t: "rematch" });
  await g.see((s) => s.phase === "choosing" && s.turn === 1);
  bob.send({ t: "choose", turn: g.state.turn, card: 1 });
  await g.see((s) => s.turn > 1);
  g.match("leave()");
  await bob.until((s) => s.phase === "over");
});

test("a result stays on screen once the other is gone", async () => {
  const made = await chosen(), { g, bob } = made;
  for (let round = 1; round <= 3; round++) {
    await begun(made);
    g.finish(STATS);
    result(bob, 99);
    await g.see((s) => s.phase === "over" || s.round > round);
    g.emit("scene", "SongSelector");
  }
  expect(g.state).toMatchObject({ winner: 2, why: "acc" });
  expect(session(g)).toBeTruthy();
  bob.send({ t: "leave" });
  await until(() => g.match("closed"));
  expect(g.state.phase).toBe("over");
  expect(session(g)).toBeUndefined();
  expect(g.popup).toBeNull();
  const { code } = await open(server.url);
  g.match(`enter("${code}")`); // another room, straight from the result
  await g.see((s) => s.code === code && s.phase === "waiting");
  g.match("leave()");
  expect(g.state).toBeUndefined();
});

test("nothing is resumed without a match, or with one long gone", async () => {
  const g = await play();
  expect(g.match("resume()")).toBe(false);
  const gone = await play({ files: { "data/session.json": JSON.stringify({ code: "ZZZZZZ", token: "0".repeat(64), player: { name: "Alice", avatar: "", rks: 1 } }) } });
  expect(gone.match("resume()")).toBe(true);
  await until(() => gone.toasts.length);
  expect(gone.toasts).toEqual(["Your last 1v1 is over"]);
  expect([gone.popup, session(gone)]).toEqual([null, undefined]);
  const odd = await play({ files: { "data/session.json": "{" } });
  expect(odd.match("resume()")).toBe(false);
});

test("the log never has the token", async () => {
  const { g, token } = await room();
  g.lua(`require("log").share()`);
  expect(g.shared[0]).toContain(g.state.code);
  expect(g.shared[0]).not.toContain(token);
  expect(g.logs.join("\n")).not.toContain(token);
});

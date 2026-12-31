// the countdown in a match against the real server
import { describe, expect, test } from "vitest";
import { chosen, play, quit, STATS } from "./duel.mjs";
import { sleep, until } from "./game.mjs";
import { ready as pressReady, result } from "../server/test/player.ts";

describe("the countdown to a song", () => {
  const black = (g) => g.scan().filter((p) => p.name === "phigros-1v1-start" && p.kind === "canvas");
  const hearts = (g) => g.sounds.filter((s) => s.name !== "music");
  /** what the server told Bob, as it would tell Alice */
  const told = (g, bob, state) => g.hear(JSON.stringify({ ...bob.state, you: 1, ...state }));
  /** both ready, and Alice's game counting */
  async function counted(made) {
    const { g, bob } = made;
    g.match("ready(true)");
    pressReady(bob);
    await until(() => g.match("counting()"), { what: "the countdown" });
    return made;
  }

  test("comes once both are ready, before their song", async () => {
    const { g } = await counted(await chosen());
    expect(g.match("counting()")).toBe("both");
    expect([g.played, black(g).length]).toEqual([[], 1]);
    await until(() => g.song);
    expect([g.played.length, g.match("counting()")]).toEqual([1, false]);
    await until(() => !black(g).length);
    expect(hearts(g)).toEqual([]);
    g.lua(`require("log").share()`);
    expect(g.shared[0]).toMatch(/started, 1000 notes, \d+\.\d s after both were ready/);
  });

  test("says when the song starts by itself", async () => {
    const { g } = await chosen();
    await until(() => g.match("counting()"), { what: "the countdown", timeout: 8000 });
    expect(g.match("counting()")).toBe("itself");
    await until(() => g.song);
    expect(g.played).toHaveLength(1);
  }, 15_000);

  test("isn't started again by what the server says meanwhile", async () => {
    const { g, bob } = await counted(await chosen({}, { speed: 5 }));
    const { left } = g.state;
    const at = () => hearts(g)[0].time;
    await until(() => at() > 0.2, { what: "the heartbeat" });
    for (const state of [{ status: ["starting", "playing"] }, { status: ["starting", "starting"] }, { status: ["starting", "playing"] }]) {
      const times = [at()];
      told(g, bob, { ...state, left });
      await until(() => times.push(at()) && times.at(-1) > times[0] + 0.2, { what: "the heartbeat going on" });
      expect(times).toEqual(times.toSorted((a, b) => a - b));
      expect(hearts(g)).toHaveLength(1);
    }
    await until(() => g.played.length);
    await sleep(100);
    expect(g.played).toHaveLength(1);
  });

  test("goes on while the line is down, and the server hears of the song after", async () => {
    const { g, bob } = await counted(await chosen());
    g.drop();
    await until(() => g.song);
    await bob.until((s) => s.status[0] === "playing");
    expect(g.played).toHaveLength(1);
  });

  test("only comes with the time for it", async () => {
    for (const [left, counts] of [[14_999, false], [15_000, "both"]]) {
      const { g, bob } = await chosen();
      told(g, bob, { phase: "playing", attempt: 1, status: ["starting", "starting"], left });
      expect([g.match("counting()"), g.played.length]).toEqual([counts, counts ? 0 : 1]);
    }
  });

  test("doesn't come over a song of the player's own", async () => {
    const { g, bob } = await chosen({}, { speed: 5 }); // it's left half a second after it starts
    g.lua(`phigrospp.play("Song.Two.0", "IN", 0)`);
    await until(() => g.song);
    told(g, bob, { phase: "playing", attempt: 1, status: ["starting", "starting"], left: 20_000 });
    expect([g.match("counting()"), g.played.length]).toEqual([false, 2]);
  });

  test("doesn't come again when the game is opened again in it", async () => {
    const { g } = await counted(await chosen());
    const again = await play({ files: quit(g) });
    again.match("resume()");
    await until(() => again.state);
    expect([again.match("counting()"), again.played.length, black(again)]).toEqual([false, 1, []]);
  });

  test.each([
    ["the other leaves", ({ bob }) => bob.send({ t: "leave" }), (g) => g.state?.phase === "over"],
    ["the player leaves", ({ g }) => g.match("leave()"), (g) => !g.state],
  ])("ends without the song when %s", async (_, go, done) => {
    const made = await counted(await chosen({}, { speed: 5 })), { g } = made;
    go(made);
    await until(() => done(g));
    expect(g.match("counting()")).toBe(false);
    expect(hearts(g).filter((s) => s.playing)).toEqual([]);
    await until(() => !black(g).length);
    await sleep(1000); // 5 seconds: it would have started
    expect(g.played).toEqual([]);
  });

  test("comes before each song, and leaves nothing after the last", async () => {
    const made = await chosen(), { g, bob } = made;
    let songs = 0;
    while (g.state.phase !== "over") {
      await counted(made);
      expect(black(g)).toHaveLength(1);
      await bob.until((s) => s.phase === "playing");
      bob.send({ t: "started", attempt: g.state.attempt });
      await until(() => g.song);
      expect(g.played).toHaveLength(++songs);
      await bob.until((s) => s.status.every((x) => x === "playing"));
      g.finish(STATS);
      g.emit("scene", "LevelOver");
      g.emit("scene", "SongSelector");
      const { round } = g.state;
      result(bob, 98);
      await g.see((s) => s.phase === "over" || s.round > round);
    }
    expect(songs).toBe(3);
    await until(() => !black(g).length);
    expect(hearts(g)).toEqual([]);
    expect(g.decoded.filter((f) => f.endsWith("heartbeat.ogg"))).toHaveLength(1);
  }, 20_000);
});

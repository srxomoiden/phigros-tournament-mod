import { describe, expect, test } from "vitest";
import { begun, chosen, play, quit, room, sent, server, STATS } from "./duel.mjs";
import { sleep, until } from "./game.mjs";
import { join, ready as pressReady, result } from "../server/test/player.ts";

describe("a song", () => {
  test("is started once, played without a pause, and told to the end", async () => {
    const made = await chosen(), { g, bob } = made;
    await begun(made);
    const card = g.state.cards[g.state.rounds[0].card - 1];
    expect(g.played).toEqual([{ id: card.id, level: card.level, mods: 0 }]);
    expect(g.pausing).toBe(false);
    g.score({ perfect: 10, accuracy: 100, score: 9000, combo: 10 });
    await until(() => bob.scores.length > 0);
    expect(bob.scores[0]).toEqual({ t: "score", attempt: 1, accuracy: 100, score: 9000, combo: 10 });
    await sleep(100); // 2 seconds: nothing was hit since
    expect(sent(g, "score")).toHaveLength(1);
    bob.send({ t: "score", attempt: 1, accuracy: 99.5, score: 8000, combo: 4 });
    await until(() => g.match("theirs"));
    expect(g.match("theirs")).toMatchObject({ accuracy: 99.5, score: 8000 });
    g.finish(STATS);
    await g.see((s) => s.status[0] === "done");
    expect(g.state.rounds[0].plays[0]).toEqual({ accuracy: 98.975, score: 985_000, zero: false });
    g.emit("scene", "LevelOver");
    g.emit("scene", "SongSelector");
    result(bob, 99);
    await g.see((s) => s.round === 2);
    expect(sent(g).filter((m) => ["started", "result", "quit"].includes(m.t)).map((m) => m.t)).toEqual(["started", "result"]);
    expect(g.match("theirs")).toMatchObject({ accuracy: 99.5 });
    await begun(made);
    expect(g.played).toHaveLength(2);
    expect(g.match("theirs")).toBeUndefined();
  });

  test("ended last isn't cut short for the match going on", async () => {
    const made = await chosen();
    const { g, bob } = made;
    await begun(made);
    result(bob, 98);
    await g.see((s) => s.status[g.state.you % 2] === "done");
    g.finish(STATS);
    await g.see((s) => s.phase === "ready");
    await until(() => !g.song, { what: "the end of the song" });
    expect(g.scene).toBe("LevelOver");
    expect(g.toasts).toEqual([]);
  });

  test("left before its end is given up", async () => {
    const made = await chosen(), { g, bob } = made;
    await begun(made);
    g.emit("scene", "SongSelector");
    await bob.until((s) => s.status[0] === "left");
    expect(sent(g, "quit")).toEqual([{ t: "quit", attempt: 1 }]);
    result(bob, 99);
    await g.see((s) => s.phase === "settling");
    bob.send({ t: "settle", attempt: 1, again: true });
    await g.see((s) => s.phase === "ready" && s.round === 1);
    await begun(made);
    expect(g.played).toHaveLength(2);
  });

  test("goes on without the server, which gets the result once it's back", async () => {
    const made = await chosen(), { g, bob } = made;
    await begun(made);
    const restarted = server.restart();
    await until(() => !g.match("up"));
    expect(g.song).toBeTruthy();
    g.finish(STATS);
    await restarted;
    const back = await join(server.url, made.code, bob.token, { name: "Bob" });
    await back.until((s) => s.status[0] === "done");
    expect(back.state.rounds[0].plays[0].score).toBe(985_000);
    await until(() => g.match("up"));
  }, 20_000);

  test("whose start was never heard of is told again", async () => {
    const made = await chosen(), { g, bob } = made;
    const { attempt } = g.state;
    g.match("ready(true)");
    pressReady(bob);
    await until(() => g.played.length === 1);
    g.drop();
    await until(() => g.song);
    await bob.until((s) => s.attempt === attempt + 1 && s.status[0] === "playing");
    expect(g.played).toHaveLength(1);
  });

  test("lost with the game is given up once it's open again", async () => {
    const made = await chosen(), { g, bob } = made;
    await begun(made);
    const again = await play({ files: quit(g), tag: null }); // the profile isn't there yet
    again.match("resume()");
    await bob.until((s) => s.status[0] === "left");
    expect(bob.state.players[0]).toMatchObject({ name: "Alice", number: 42 });
    expect(again.played).toEqual([]);
    expect(again.state).toMatchObject({ you: 1, phase: "playing" });
  });

  test("ended as the game closed still counts once it's open again", async () => {
    const made = await chosen(), { g, bob } = made;
    await begun(made);
    g.drop();
    g.finish(STATS);
    const again = await play({ files: quit(g) });
    again.match("resume()");
    await bob.until((s) => s.status[0] === "done");
    expect(bob.state.rounds[0].plays[0]).toMatchObject({ score: 985_000 });
  });

  test("ended without a connection still counts when the game opens again while the other is asked about it", async () => {
    const made = await chosen(), { g, bob } = made;
    await begun(made);
    result(bob, 98);
    await g.see((s) => s.status[1] === "done");
    g.drop();
    g.finish(STATS);
    const files = quit(g);
    await bob.until((s) => s.phase === "settling");
    const again = await play({ files });
    again.match("resume()");
    await bob.until((s) => s.rounds[0].plays[0]);
    expect(bob.state).toMatchObject({ phase: "ready", round: 2 });
    expect(bob.state.rounds[0].plays[0]).toMatchObject({ score: 985_000, zero: false });
  });

  test("that took longer than 20 seconds to load is played like any other", async () => {
    const made = await chosen({}, { loading: 25 }), { g, bob } = made;
    const { attempt } = g.state;
    g.match("ready(true)");
    pressReady(bob);
    await bob.until((s) => s.phase === "playing");
    bob.send({ t: "started", attempt: attempt + 1 });
    await bob.until((s) => s.status[0] === "left");
    await until(() => g.song);
    await bob.until((s) => s.status[0] === "playing");
    result(bob, 98);
    await g.see((s) => s.status[1] === "done");
    expect(g.song).toBeTruthy();
    g.finish(STATS);
    await g.see((s) => s.round === 2);
    expect(g.state.rounds[0].plays[0]).toMatchObject({ score: 985_000 });
  });

  test("the other left is told on the game's result screen, where nothing can be asked", async () => {
    const made = await chosen(), { g, bob } = made;
    await begun(made);
    bob.send({ t: "quit", attempt: 1 });
    await g.see((s) => s.status[1] === "left");
    expect(g.toasts).toEqual([]);
    g.finish(STATS);
    await g.see((s) => s.phase === "settling");
    expect(g.toasts).toEqual(["Bob left the song. Go back to the song list to choose what it counts for."]);
    g.emit("scene", "SongSelector");
    await bob.until((s) => s.phase === "ready");
    expect(g.toasts).toHaveLength(1);
  });

  test("paused for 30 seconds in all, by the clock of the phone, is given up", async () => {
    const made = await chosen(), { g, bob } = made;
    await begun(made);
    g.emit("pause");
    await sleep(700); // 14 seconds
    g.emit("resume");
    await sleep(100);
    expect(g.song).toBeTruthy();
    g.emit("pause");
    await bob.until((s) => s.status[0] === "left");
    await until(() => !g.song);
    expect(g.toasts).toEqual(["You were away for too long: this song counts as left"]);
    expect(sent(g, "quit")).toHaveLength(1);
  });

  test("of the player's own during a match doesn't count, and is left", async () => {
    const made = await chosen(), { g } = made;
    g.lua(`phigrospp.play("Song.Two.0", "IN", 0)`);
    await until(() => g.toasts.length);
    expect(g.toasts).toEqual(["That play doesn't count"]);
    expect([g.song, g.scene]).toEqual([undefined, "SongSelector"]);
    await begun(made);
    const { id, difficulty } = g.song;
    g.finish(STATS);
    g.emit("scene", "LevelOver");
    g.lua(`phigrospp.play("${id}", "${difficulty}", 0)`); // the result screen's Retry
    await until(() => g.toasts.length === 2);
    expect(g.song).toBeUndefined();
    expect(sent(g, "result")).toHaveLength(1);
  });

  test("of the match isn't left for one of the player's own just before it", async () => {
    const made = await chosen(), { g, bob } = made;
    pressReady(bob);
    await g.see((s) => s.players[1].ready);
    g.emit("song", { id: "Song.Two.0", difficulty: "IN", notes: 10 });
    await begun(made);
    await sleep(100); // 2 seconds
    expect(g.song).toBeTruthy();
  });

  test("of the player's own while waiting is theirs", async () => {
    const { g } = await room();
    g.lua(`phigrospp.play("Song.Two.0", "IN", 0)`);
    await until(() => g.song);
    await sleep(100);
    expect(g.song.id).toBe("Song.Two.0");
    expect(g.pausing).toBe(true);
    g.finish(STATS);
    expect([g.toasts, sent(g, "result")]).toEqual([[], []]);
  });

  test("isn't disturbed by a server saying nonsense", async () => {
    const made = await chosen(), { g } = made;
    await begun(made);
    for (const odd of ['{"t":"state","phase":"playing"}', '{"t":"state"}', "what", '{"t":"nothing"}', "[1]", '{"t":"score"}']) g.hear(odd);
    expect(g.song).toBeTruthy();
    expect(g.logs.join("\n")).toContain("1v1 failed");
    g.forgive();
    g.finish(STATS);
    await until(() => sent(g, "result").length === 1);
  });
});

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
    for (const state of [{ status: ["starting", "playing"] }, { status: ["starting", "starting"] }, { status: ["starting", "playing"] }]) {
      const at = hearts(g)[0].time;
      told(g, bob, { ...state, left });
      await sleep(30);
      expect(hearts(g)).toHaveLength(1);
      expect(hearts(g)[0].time).toBeGreaterThan(at);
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
    expect(g.decoded).toHaveLength(1);
  }, 20_000);
});

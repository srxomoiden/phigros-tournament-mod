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

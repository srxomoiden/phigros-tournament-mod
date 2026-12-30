import { describe, expect, test } from "vitest";
import { BOT, botAt, botMove } from "../src/bot.ts";
import { accuracy, due, LIMITS, type Play } from "../src/rules.ts";
import { ALICE, at, POOL, Room } from "./help.ts";

/** a room where the bot plays as the server lets it */
class Practice extends Room {
  constructor(options: ConstructorParameters<typeof Room>[0] = {}) {
    super(options);
    this.state = { ...this.state, bot: true };
    this.act(0, { t: "join", player: ALICE });
    this.act(1, { t: "join", player: BOT });
  }

  /** what the bot does within this time, and when */
  let(ms: number) {
    const did: [string, number][] = [], begun = this.now;
    for (let i = 0; i < 100; i++) {
      const next = botAt(this.state, LIMITS), alarm = due(this.state, LIMITS);
      if (alarm !== null && alarm <= begun + ms && (next === null || alarm <= next)) {
        this.wait(Math.max(0, alarm - this.now));
        continue;
      }
      if (next === null || next > begun + ms) {
        this.wait(begun + ms - this.now);
        return did;
      }
      this.wait(Math.max(0, next - this.now));
      const move = botMove(this.state, this.env);
      if (!move) throw new Error("the bot had nothing to do");
      if (!this.act(1, move)) throw new Error(`the bot's ${move.t} did nothing`);
      did.push([move.t, this.now - begun]);
    }
    throw new Error("the bot never stops");
  }

  start() {
    this.act(0, { t: "ready", ready: true });
    this.let(0);
    this.act(0, { t: "started", attempt: this.state.attempt });
    return this;
  }

  get human() {
    return { attempt: this.state.attempt };
  }
}

const picked = (options?: ConstructorParameters<typeof Room>[0]) => {
  const room = new Practice(options);
  room.act(0, { t: "pool", range: [140, 170], charts: POOL });
  room.let(0);
  room.act(0, { t: "ready", ready: true });
  expect(room.state.phase).toBe("choosing");
  for (let i = 0; i < 10 && room.state.phase === "choosing"; i++) {
    if (room.turnOf === 0) room.act(0, { t: "choose", turn: room.state.turn, card: room.state.cards.findIndex((c) => c.state === "open") });
    else room.let(2000);
  }
  expect(room.state.phase).toBe("ready");
  return room;
};

describe("the bot", () => {
  test("has the songs its opponent has, and is ready at once", () => {
    const room = new Practice();
    expect(room.let(60_000)).toEqual([]);
    room.act(0, { t: "pool", range: [140, 170], charts: POOL });
    expect(room.let(0).map(([t]) => t)).toEqual(["pool", "ready"]);
    room.act(0, { t: "range", range: [150, 170] });
    room.act(0, { t: "pool", range: [150, 170], charts: POOL.slice(0, 3) });
    expect(room.let(0).map(([t]) => t)).toEqual(["pool"]); // not ready for a match without enough songs
  });

  test("thinks 2 seconds before each of its turns", () => {
    let turns = 0;
    for (let seed = 0; seed < 20; seed++) {
      const room = new Practice({ seed, songs: 5 });
      room.act(0, { t: "pool", range: [140, 170], charts: POOL });
      room.let(0);
      room.act(0, { t: "ready", ready: true });
      expect(room.state.phase).toBe("choosing");
      for (let i = 0; i < 6; i++) {
        const { turn } = room.state;
        if (room.turnOf === 0) room.act(0, { t: "choose", turn, card: room.state.cards.findIndex((c) => c.state === "open") });
        else {
          expect(room.let(2000)[0]).toEqual(["choose", 2000]); // it may be ready for the first song right after
          expect(room.state.cards.some((c) => c.random)).toBe(false);
          turns++;
        }
      }
    }
    expect(turns).toBe(60);
  });

  test("plays about as well as its opponent, once they're done", () => {
    for (let seed = 0; seed < 50; seed++) {
      const room = picked({ seed }).start();
      expect(room.state.status).toEqual(["playing", "playing"]);
      expect(room.let(100_000)).toEqual([]);
      const play: Play = { perfect: 900, good: 80, bad: 5, miss: 15, score: 930_000, zero: false };
      room.act(0, { t: "result", ...room.human, play });
      expect(room.let(0).map(([t]) => t)).toEqual(["result", "ready"]);
      const theirs = room.state.rounds[0]!.plays[1]!;
      expect(theirs.perfect + theirs.good + theirs.bad + theirs.miss).toBe(1000);
      expect(Math.abs(accuracy(theirs) - accuracy(play))).toBeLessThanOrEqual(1);
      expect(Object.values(theirs).slice(0, 5).every((n) => Number.isInteger(n) && (n as number) >= 0)).toBe(true);
      expect(theirs.score).toBeLessThanOrEqual(1_000_000);
    }
  });

  test("never does better than a perfect play, nor worse than nothing", () => {
    for (let seed = 0; seed < 50; seed++) {
      for (const acc of [100, 0]) {
        const room = picked({ seed }).start();
        room.act(0, { t: "result", ...room.human, play: at(acc, acc * 10_000) });
        room.let(0);
        const theirs = room.state.rounds[0]!.plays[1]!;
        expect(accuracy(theirs)).toBeGreaterThanOrEqual(0);
        expect(accuracy(theirs)).toBeLessThanOrEqual(100);
      }
    }
  });

  test("lets its opponent play a song they left again", () => {
    const room = picked().start();
    room.act(0, { t: "quit", ...room.human });
    expect(room.let(5000).map(([t]) => t)).toEqual(["result", "settle", "ready"]);
    expect(room.state).toMatchObject({ phase: "ready", round: 0, players: [{ ready: false }, { ready: true }] });
  });

  test("leaves a room its opponent left", () => {
    const room = picked();
    room.act(0, { t: "leave" });
    room.let(6 * 60_000);
    expect(room.state.phase).toBe("closed");
    const away = picked().start();
    away.act(0, { t: "here", here: false });
    away.let(20 * 60_000);
    expect(away.state.phase).toBe("closed");
    const over = picked();
    for (let i = 0; i < 5 && over.state.phase !== "over"; i++) {
      over.start();
      over.act(0, { t: "result", ...over.human, play: at(98) });
      over.let(0);
    }
    over.act(0, { t: "leave" });
    expect(over.state.phase).toBe("closed");
  });

  test.each([3, 5] as const)("plays matches of %i songs to their end, and rematches", (songs) => {
    for (let seed = 0; seed < 100; seed++) {
      const room = picked({ songs, seed });
      for (let i = 0; i < songs + 2 && room.state.phase !== "over"; i++) {
        room.start();
        room.act(0, { t: "result", ...room.human, play: at(98) });
        room.let(0);
      }
      expect(room.state.phase).toBe("over");
      expect(room.state.rounds.length).toBeGreaterThanOrEqual(songs);
      expect(room.let(60_000)).toEqual([]);
      room.act(0, { t: "rematch" });
      expect(room.let(0).map(([t]) => t)).toEqual(["rematch"]);
      expect(room.state.phase).toBe("choosing");
    }
  });
});

import { describe, expect, test } from "vitest";
import { act, compare, due, LIMITS, totals, type Action, type Play, type Seat } from "../src/rules.ts";
import { ALICE, at, BOB, other, Room } from "./help.ts";

const SECOND = 1000, MINUTE = 60_000;

class Match extends Room {
  constructor(options: ConstructorParameters<typeof Room>[0] = {}) {
    super(options);
    this.gather().ready().choose();
  }

  /** both start the song */
  start() {
    this.ready();
    for (const who of [0, 1] as const) this.act(who, { t: "started", attempt: this.state.attempt });
    return this;
  }

  result(who: Seat, play: Play | number) {
    return this.act(who, { t: "result", attempt: this.state.attempt, play: typeof play === "number" ? at(play) : play });
  }

  play(host: Play | number, guest: Play | number) {
    this.start();
    this.now += 2 * MINUTE;
    this.result(0, host);
    this.result(1, guest);
    return this;
  }

  quit(who: Seat) {
    return this.act(who, { t: "quit", attempt: this.state.attempt });
  }

  away(who: Seat) {
    return this.act(who, { t: "here", here: false });
  }

  back(who: Seat) {
    return this.act(who, { t: "join", player: who === 0 ? ALICE : BOB });
  }
}

const playAll = (scores: [Play | number, Play | number][], songs: 3 | 5 = 3) => {
  const match = new Match({ songs });
  for (const [host, guest] of scores) match.play(host, guest);
  return match.state;
};

describe("the score", () => {
  test("the match of the rules' PDF", () => {
    const s = playAll([[99.62, 99.1], [98.85, 99.54], [99.2, 99.12]]);
    expect(totals(s).map((t) => t.toFixed(2))).toEqual(["297.67", "297.76"]);
    expect([s.phase, s.winner, s.why]).toEqual(["over", 1, "acc"]);
  });

  test("a match of 5 songs", () => {
    const s = playAll([[99, 98], [98, 99], [97, 97], [100, 99.99], [95, 95]], 5);
    expect(totals(s).map((t) => t.toFixed(2))).toEqual(["489.00", "488.99"]);
    expect([s.phase, s.winner, s.why]).toEqual(["over", 0, "acc"]);
  });

  const play = (perfect: number, good: number, miss: number, score = 900_000): Play => ({ perfect, good, bad: 0, miss, score, zero: false });

  test("a perfect being 100, a good 65, a bad and a miss nothing", () => {
    const s = playAll([[{ perfect: 50, good: 40, bad: 5, miss: 5, score: 1, zero: false }, 0], [0, 0], [0, 0]]);
    expect(totals(s)).toEqual([76, 0]);
  });

  test("isn't rounded: one note in 100000 decides", () => {
    // 0.00035% in total: both show as 299.99%
    const s = playAll([[play(99_990, 1, 9), play(99_990, 0, 10)], [100, 100], [100, 100]]);
    expect(totals(s).map((t) => t.toFixed(2))).toEqual(["299.99", "299.99"]);
    expect([s.winner, s.why]).toEqual([0, "acc"]);
  });

  test("is equal for equal parts of charts of different lengths", () => {
    // thirds, which no float holds
    expect(compare([play(1, 0, 2), play(1, 0, 2), play(1, 0, 2)], [play(700, 0, 0), play(0, 0, 5), play(0, 0, 9)])).toEqual({ acc: 0, score: 0 });
    const s = playAll([[play(1, 0, 2), play(700, 0, 0)], [play(1, 0, 2), play(0, 0, 5)], [play(1, 0, 2, 900_001), play(0, 0, 9)]]);
    expect(totals(s)[0]).toBe(totals(s)[1]);
    expect([s.winner, s.why]).toEqual([0, "score"]);
  });

  test("the game's score decides a tie", () => {
    const s = playAll([[99, 99], [98, 98], [at(97, 950_000), at(97, 950_001)]]);
    expect([s.winner, s.why]).toEqual([1, "score"]);
  });

  test("a banned song decides a tie of both, on its own", () => {
    const match = new Match();
    match.play(99, 98).play(98, 99).play(100, 100);
    expect(match.state).toMatchObject({ phase: "ready", round: 3, winner: null });
    const extra = match.state.rounds[3]!;
    expect(extra.tiebreak).toBe(true);
    expect(match.state.cards[extra.card]!.state).toBe("ban");
    match.play(at(97, 1), at(97, 0));
    expect(match.state).toMatchObject({ phase: "over", winner: 0, why: "tiebreak" });
    expect(totals(match.state)).toEqual([297, 297]); // the extra song isn't in the total
  });

  test("the other banned song comes next, then it's a draw", () => {
    const seen = new Set<number>();
    for (let seed = 0; seed < 20; seed++) {
      const match = new Match({ seed });
      for (let i = 0; i < 5; i++) match.play(99, 99);
      const { state } = match;
      expect(state).toMatchObject({ phase: "over", winner: "draw", why: null });
      const [, , , a, b] = state.rounds.map((r) => r.card);
      expect(a).not.toBe(b);
      expect([a, b].map((c) => state.cards[c!]!.state)).toEqual(["ban", "ban"]);
      seen.add(a! - Math.min(a!, b!));
    }
    expect(seen.size).toBe(2); // either can come first
  });
});

describe("a song", () => {
  test("starts for both once both are ready, or after a minute", () => {
    const match = new Match();
    expect(match.state).toMatchObject({ phase: "ready", deadline: match.now + MINUTE, attempt: 0 });
    match.act(0, { t: "ready", ready: true });
    match.wait(MINUTE - 1);
    expect(match.state.phase).toBe("ready");
    match.wait(1);
    expect(match.state).toMatchObject({ phase: "playing", attempt: 1, status: ["starting", "starting"] });
    const quick = new Match().ready();
    expect(quick.state).toMatchObject({ phase: "playing", attempt: 1, since: quick.now });
  });

  test("doesn't start without a player, who gets the whole minute once back", () => {
    const match = new Match();
    match.act(0, { t: "ready", ready: true });
    match.away(1);
    expect(match.state.deadline).toBeNull();
    match.wait(1.5 * MINUTE);
    expect(match.state.phase).toBe("ready");
    match.back(1);
    expect(match.state.deadline).toBe(match.now + MINUTE);
    match.away(1);
    match.act(0, { t: "ready", ready: false });
    match.act(0, { t: "ready", ready: true });
    expect(match.state.phase).toBe("ready");
  });

  test("nobody getting in within 20 seconds is nobody's fault", () => {
    const match = new Match().ready() as Match;
    match.wait(20 * SECOND - 1);
    expect(match.state.phase).toBe("playing");
    match.wait(1);
    expect(match.state).toMatchObject({ phase: "ready", round: 0, attempt: 1, winner: null });
    match.start();
    expect(match.state).toMatchObject({ phase: "playing", attempt: 2, status: ["playing", "playing"] });
  });

  test("a player not getting in is out of it, until they say they are", () => {
    const match = new Match().ready() as Match;
    match.act(0, { t: "started", attempt: 1 });
    match.wait(20 * SECOND);
    expect(match.state).toMatchObject({ phase: "playing", status: ["playing", "left"] });
    match.act(1, { t: "started", attempt: 1 });
    expect(match.state.status).toEqual(["playing", "playing"]);
  });

  test("a result counts once, and only for the start it's of", () => {
    const match = new Match().start();
    match.result(0, 99);
    expect(match.result(0, 100)).toBe(false);
    expect(match.act(0, { t: "started", attempt: 1 })).toBe(false);
    expect(match.quit(0)).toBe(false);
    expect(match.act(1, { t: "result", attempt: 0, play: at(100) })).toBe(false);
    match.result(1, 98);
    expect(match.state).toMatchObject({ phase: "ready", round: 1 });
    expect(match.result(1, 100)).toBe(false);
    expect(totals(match.state)).toEqual([99, 98]);
  });
});

describe("leaving a song", () => {
  const left = () => {
    const match = new Match();
    match.play(99, 98).start();
    match.quit(1);
    return match;
  };

  test("asks the other once they're done, for 30 seconds", () => {
    const match = left();
    match.wait(3 * MINUTE);
    expect(match.state).toMatchObject({ phase: "playing", status: ["playing", "left"] });
    match.result(0, 97);
    expect(match.state).toMatchObject({ phase: "settling", since: match.now, deadline: match.now + 30 * SECOND });
  });

  test("scores 0% when the other says so", () => {
    const match = left();
    match.result(0, 97);
    expect(match.act(1, { t: "settle", attempt: 2, again: true })).toBe(false);
    expect(match.act(0, { t: "settle", attempt: 1, again: false })).toBe(false);
    expect(match.act(0, { t: "settle", attempt: 2, again: false })).toBe(true);
    expect(match.state).toMatchObject({ phase: "ready", round: 2 });
    expect(match.state.rounds[1]!.plays[1]).toMatchObject({ zero: true, perfect: 0, score: 0 });
    expect(totals(match.state)).toEqual([196, 98]);
  });

  test.each(["said", "not answered"])("plays it again when %s", (how) => {
    const match = left();
    match.result(0, 97);
    if (how === "said") match.act(0, { t: "settle", attempt: 2, again: true });
    else match.wait(30 * SECOND);
    expect(match.state).toMatchObject({ phase: "ready", round: 1, players: [{ ready: false }, { ready: false }] });
    expect(match.state.rounds[1]!.plays).toEqual([null, null]);
    match.ready();
    expect(match.state.attempt).toBe(3);
    expect(match.act(1, { t: "result", attempt: 2, play: at(100) })).toBe(false);
  });

  test("by both plays it again", () => {
    const match = left();
    match.quit(0);
    expect(match.state).toMatchObject({ phase: "ready", round: 1, winner: null });
  });

  test("asks nothing of a player who lost the connection and comes back in time", () => {
    const match = new Match().start();
    match.away(1);
    match.wait(2.5 * MINUTE); // longer than one may be away out of a song
    match.result(0, 99);
    match.wait(29 * SECOND);
    expect(match.state.phase).toBe("playing");
    match.back(1);
    match.result(1, 98);
    expect(match.state).toMatchObject({ phase: "ready", round: 1 });
  });

  test("is what 30 seconds without a connection nor a result are, once the other is done", () => {
    const match = new Match().start();
    match.away(1);
    match.wait(MINUTE);
    match.result(0, 99);
    match.wait(30 * SECOND);
    expect(match.state).toMatchObject({ phase: "settling", status: ["done", "left"] });
    match.back(1);
    expect(match.result(1, 98)).toBe(true); // the result was only late
    expect(match.state).toMatchObject({ phase: "ready", round: 1 });
    expect(totals(match.state)).toEqual([99, 98]);
  });

  test("counts the 30 seconds from the connection lost last", () => {
    const match = new Match().start();
    match.result(0, 99);
    match.wait(20 * SECOND);
    match.away(1);
    match.wait(29 * SECOND);
    expect(match.state.phase).toBe("playing");
    match.wait(SECOND);
    expect(match.state.phase).toBe("settling");
  });

  test("is what never finishing is, 2 minutes after the other", () => {
    const match = new Match().start();
    match.result(0, 99);
    match.wait(2 * MINUTE);
    expect(match.state).toMatchObject({ phase: "settling", status: ["done", "left"] });
  });

  test("doesn't hang the match when the one still playing never comes back", () => {
    const match = new Match().start();
    match.quit(0);
    match.away(1);
    match.wait(5 * MINUTE);
    expect(match.state.phase).toBe("ready");
  });
});

describe("being away", () => {
  const phases: [string, () => Match][] = [
    ["choosing", () => {
      const room = new Match();
      room.state = new Room({ songs: 5 }).gather().ready().state; // 6 turns, longer than the 2 minutes
      return room;
    }],
    ["ready", () => new Match()],
  ];

  test.each(phases)("2 minutes while %s loses", (_, make) => {
    const match = make();
    match.wait(10 * SECOND);
    match.away(0);
    match.wait(2 * MINUTE - 1);
    expect(match.state.winner).toBeNull();
    match.wait(1);
    expect(match.state).toMatchObject({ phase: "over", winner: 1, why: "left" });
  });

  test("is counted from the end of the song", () => {
    const match = new Match().start();
    match.away(1);
    match.wait(3 * MINUTE);
    match.result(0, 99);
    match.wait(30 * SECOND);
    expect(match.state.phase).toBe("settling");
    match.wait(30 * SECOND);
    expect(match.state.phase).toBe("ready");
    match.wait(2 * MINUTE - 1);
    expect(match.state.phase).toBe("ready");
    match.wait(1);
    expect(match.state).toMatchObject({ phase: "over", winner: 0, why: "left" });
  });

  test("for both closes the room after 5 minutes, without a winner", () => {
    for (const make of [() => new Match(), () => new Match().start(), () => new Match().play(1, 2).play(1, 2).play(1, 2)]) {
      const match = make();
      match.away(0);
      match.wait(MINUTE);
      match.away(1);
      const { winner } = match.state;
      match.wait(5 * MINUTE - 1);
      expect(match.state.phase).not.toBe("closed");
      match.wait(1);
      expect(match.state).toMatchObject({ phase: "closed", winner });
    }
  });

  test("the one left alone doesn't win when they're gone too", () => {
    const match = new Match();
    match.away(0);
    match.wait(MINUTE);
    match.away(1);
    match.wait(MINUTE + 1);
    expect(match.state).toMatchObject({ phase: "ready", winner: null });
  });
});

test("the 2 minutes start again when the other comes back to find nobody", () => {
  const match = new Match();
  match.away(0);
  match.wait(MINUTE);
  match.away(1);
  match.wait(3 * MINUTE);
  match.back(1);
  match.wait(2 * MINUTE - 1);
  expect(match.state.phase).toBe("ready");
  match.wait(1);
  expect(match.state).toMatchObject({ phase: "over", winner: 1, why: "left" });
});

describe("the end", () => {
  test("leaving a match loses it", () => {
    for (const make of [...[() => new Match(), () => new Match().start(), () => new Match().play(100, 0)]]) {
      const match = make();
      match.act(0, { t: "leave" });
      expect(match.state).toMatchObject({ phase: "over", winner: 1, why: "left", players: [{ here: false }, { here: true }] });
    }
  });

  test("a rematch is a new match with the same rules", () => {
    const match = new Match({ songs: 5 });
    for (let i = 0; i < 5; i++) match.play(99, 98);
    expect(match.act(0, { t: "rematch" })).toBe(true);
    expect(match.act(0, { t: "rematch" })).toBe(false);
    expect(match.state).toMatchObject({ phase: "over", rematch: [true, false] });
    match.act(1, { t: "rematch" });
    expect(match.state).toMatchObject({ phase: "choosing", turn: 0, round: 0, rounds: [], winner: null, why: null, rematch: [false, false],
      attempt: 5, deadline: match.now + 30 * SECOND });
    expect(match.state.cards.map((c) => c.state)).toEqual(Array(7).fill("open"));
    expect(totals(match.state)).toEqual([0, 0]);
    match.choose();
    for (let i = 0; i < 5; i++) match.play(98, 99);
    expect(match.state).toMatchObject({ phase: "over", winner: 1 });
  });

  test("a rematch waits for a player who lost the connection", () => {
    const match = new Match().play(1, 2).play(1, 2).play(1, 2);
    match.act(1, { t: "rematch" });
    match.away(1);
    match.act(0, { t: "rematch" });
    expect(match.state.phase).toBe("over");
    match.back(1);
    expect(match.state.phase).toBe("choosing");
  });

  test("leaving after it keeps it for the other, who may not have seen it yet", () => {
    const match = new Match().play(1, 2).play(1, 2).play(1, 2);
    match.away(0);
    match.act(1, { t: "leave" });
    match.wait(5 * MINUTE - 1);
    match.back(0);
    expect(match.state).toMatchObject({ phase: "over", winner: 1, why: "acc", players: [{ here: true }, { here: false }] });
    match.act(0, { t: "rematch" });
    expect(match.state.phase).toBe("over");
    match.wait(1);
    expect(match.state).toMatchObject({ phase: "closed", winner: 1, why: "acc" });
  });

  test("the room closes once both left", () => {
    for (const first of [0, 1] as const) {
      const played = new Match().play(1, 2).play(1, 2).play(1, 2);
      played.act(first, { t: "leave" });
      played.act(other(first), { t: "leave" });
      expect(played.state.phase).toBe("closed");
      const left = new Match();
      left.act(first, { t: "leave" });
      expect(left.state.phase).toBe("over");
      left.act(other(first), { t: "leave" });
      expect(left.state.phase).toBe("closed");
    }
  });
});

test("a closed room does nothing", () => {
  const match = new Match();
  match.act(0, { t: "leave" });
  match.act(1, { t: "leave" });
  expect(match.state.phase).toBe("closed");
  for (const action of [{ t: "join", player: ALICE }, { t: "ready", ready: true }, { t: "rematch" }, { t: "leave" }, { t: "time" }] as Action[]) {
    expect(act(match.state, 0, action, match.env)).toBe(match.state);
  }
  expect(due(match.state, LIMITS)).toBeNull();
});

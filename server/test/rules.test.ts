import { describe, expect, test } from "vitest";
import { shared, steps, type Chart, type Seat } from "../src/rules.ts";
import { ALICE, BOB, chart, other, POOL, Room } from "./help.ts";

const MINUTE = 60_000;

describe("the songs both can play", () => {
  test("have the same song, level and constant on both sides, in the range with its ends", () => {
    const room = new Room({ range: [150, 160] });
    const mine = [chart("Low", 149), chart("First", 150), chart("Last", 160), chart("High", 161), chart("Mine", 155),
      chart("Moved", 155), chart("Both", 152), chart("Both", 158, "AT"), chart("Level", 155, "AT")];
    const theirs = [chart("Low", 149), chart("First", 150), chart("Last", 160), chart("High", 161), chart("Theirs", 155),
      chart("Moved", 156), chart("Both", 152), chart("Both", 158, "AT"), chart("Level", 155, "IN")];
    room.gather([mine, theirs]);
    expect(shared(room.state)).toEqual([chart("First", 150), chart("Last", 160), chart("Both", 152), chart("Both", 158, "AT")]);
  });

  test("are none until both told theirs", () => {
    const room = new Room();
    room.act(0, { t: "join", player: ALICE });
    room.act(0, { t: "pool", range: [140, 170], charts: POOL });
    expect(shared(room.state)).toEqual([]);
  });

  test("are listed once, however often a phone says them", () => {
    const room = new Room().gather([[...POOL, ...POOL], [...POOL, ...POOL]]);
    expect(shared(room.state)).toHaveLength(POOL.length);
  });
});

describe("the draw", () => {
  test.each([[3, 5], [5, 7]] as const)("of a %i song match has %i different songs", (songs, count) => {
    // every song has both levels, so drawing charts alone would give a song twice
    const pool = POOL.slice(0, count).flatMap((c) => [c, { ...c, level: "AT" as const, constant: c.constant + 5 }]);
    for (let seed = 0; seed < 200; seed++) {
      const room = new Room({ songs, seed }).gather([pool, pool]).ready();
      expect(new Set(room.state.cards.map((c) => c.id)).size).toBe(count);
      expect(room.state.cards).toHaveLength(count);
      expect(room.state.cards.every((c) => c.state === "open" && c.by === null)).toBe(true);
    }
  });

  test.each([[3, 5], [5, 7]] as const)("a %i song match can't start under %i songs", (songs, count) => {
    const pool: Chart[] = [...POOL.slice(0, count - 1), { ...POOL[0]!, level: "AT" }];
    const room = new Room({ songs }).gather([pool, pool]);
    expect(room.act(0, { t: "ready", ready: true })).toBe(false);
    expect(room.ready().state.phase).toBe("waiting");
    room.gather();
    expect(room.ready().state.phase).toBe("choosing");
  });

  test("every song and both sides of the coin come up", () => {
    const seen = new Set<string>(), first = new Set<Seat>();
    for (let seed = 0; seed < 100; seed++) {
      const { state } = new Room({ seed }).gather().ready();
      state.cards.forEach((c) => seen.add(c.id));
      first.add(state.first);
    }
    expect([seen.size, first.size]).toEqual([POOL.length, 2]);
  });

  test("a player losing songs is not ready anymore", () => {
    const room = new Room().gather();
    room.act(0, { t: "ready", ready: true });
    room.act(1, { t: "pool", range: [140, 170], charts: POOL.slice(0, 2) });
    expect(room.state.players[0]!.ready).toBe(false);
  });
});

describe("the range", () => {
  test("a new one makes both tell their songs and be ready again", () => {
    const room = new Room().gather();
    room.act(1, { t: "ready", ready: true });
    expect(room.act(0, { t: "range", range: [150, 165] })).toBe(true);
    expect(room.state.range).toEqual([150, 165]);
    expect(room.state.players.map((p) => [p!.pool, p!.ready])).toEqual([[null, false], [null, false]]);
  });

  test("is the host's to change, before the match", () => {
    const room = new Room().gather();
    expect(room.act(1, { t: "range", range: [150, 165] })).toBe(false);
    room.ready();
    expect(room.act(0, { t: "range", range: [150, 165] })).toBe(false);
  });

  test.each([[[165, 150]], [[9, 150]], [[150, 201]], [[150.5, 160]]])("can't be %j", (range) => {
    expect(new Room().gather().act(0, { t: "range", range: range as [number, number] })).toBe(false);
  });

  test("songs told for the one before don't count", () => {
    const room = new Room().gather();
    room.act(0, { t: "range", range: [150, 165] });
    expect(room.act(1, { t: "pool", range: [140, 170], charts: POOL })).toBe(false);
    expect(room.act(1, { t: "pool", range: [150, 165], charts: POOL })).toBe(true);
  });
});

describe("picks and bans", () => {
  test("start once both are ready, 30 seconds a turn", () => {
    const room = new Room().gather();
    room.act(0, { t: "ready", ready: true });
    room.act(0, { t: "ready", ready: false });
    room.act(1, { t: "ready", ready: true });
    expect(room.state.phase).toBe("waiting");
    room.act(0, { t: "ready", ready: true });
    expect(room.state).toMatchObject({ phase: "choosing", turn: 0, since: room.now, deadline: room.now + 30_000 });
  });

  test("wait for a ready player who lost the connection", () => {
    const room = new Room().gather();
    room.act(1, { t: "ready", ready: true });
    room.act(1, { t: "here", here: false });
    room.act(0, { t: "ready", ready: true });
    expect(room.state.phase).toBe("waiting");
    room.act(1, { t: "join", player: BOB });
    expect(room.state.phase).toBe("choosing");
  });

  test("go in the rules' order", () => {
    expect(steps(3).map((s) => `${s.by} ${s.kind}`)).toEqual(["A pick", "B pick", "B ban", "A ban"]);
    expect(steps(5).map((s) => `${s.by} ${s.kind}`)).toEqual(["A pick", "B pick", "B pick", "A pick", "B ban", "A ban"]);
  });

  test.each([3, 5] as const)("of a %i song match leave its songs in the order they're played", (songs) => {
    const room = new Room({ songs }).gather().ready();
    const { first } = room.state;
    for (const [turn, { by, kind }] of steps(songs).entries()) {
      const who = by === "A" ? first : other(first), card = steps(songs).length - turn; // from the last card but one down
      expect(room.act(other(who), { t: "choose", turn, card })).toBe(false);
      expect(room.act(who, { t: "choose", turn, card })).toBe(true);
      expect(room.state.cards[card]).toMatchObject({ state: kind, by: who, random: false });
    }
    const { state } = room;
    expect(state).toMatchObject({ phase: "ready", round: 0 });
    expect(state.cards[0]).toMatchObject({ state: "decider", by: null });
    const top = steps(songs).length;
    expect(state.rounds.map((r) => r.card)).toEqual([...Array(songs - 1).keys()].map((i) => top - i).concat(0));
    expect(state.rounds.every((r) => !r.tiebreak && r.plays[0] === null && r.plays[1] === null)).toBe(true);
  });

  test("ignore a taken card, a turn gone by and a card that isn't there", () => {
    const room = new Room().gather().ready();
    room.act(room.turnOf, { t: "choose", turn: 0, card: 2 });
    room.now += 10_000;
    expect(room.act(room.turnOf, { t: "choose", turn: 1, card: 2 })).toBe(false);
    expect(room.act(room.turnOf, { t: "choose", turn: 0, card: 3 })).toBe(false);
    expect(room.act(room.turnOf, { t: "choose", turn: 1, card: 5 })).toBe(false);
    expect(room.act(room.turnOf, { t: "choose", turn: 1, card: 3 })).toBe(true);
    expect(room.state.deadline).toBe(room.now + 30_000);
  });

  test("are random once the time is up", () => {
    const seen = new Set<number>();
    for (let seed = 0; seed < 60; seed++) {
      const room = new Room({ seed }).gather().ready();
      const who = room.turnOf;
      room.act(who, { t: "choose", turn: 0, card: 0 });
      room.wait(29_999);
      expect(room.state.turn).toBe(1);
      room.wait(1);
      const card = room.state.cards.findIndex((c) => c.random);
      expect(room.state.cards[card]).toMatchObject({ state: "pick", by: other(who) });
      seen.add(card);
      room.wait(60_000);
      expect(room.state.phase).toBe("ready");
    }
    expect([...seen].sort()).toEqual([1, 2, 3, 4]);
  });
});

describe("the waiting room", () => {
  test("waits for its host, who may be in a chat to invite, and lets a guest in meanwhile", () => {
    const room = new Room();
    room.act(0, { t: "join", player: ALICE });
    room.act(0, { t: "here", here: false });
    room.wait(14 * MINUTE);
    expect(room.act(1, { t: "join", player: BOB })).toBe(true);
    room.wait(4.9 * MINUTE);
    room.act(0, { t: "join", player: ALICE });
    room.wait(60 * MINUTE);
    expect(room.state).toMatchObject({ phase: "waiting", players: [{ name: "Alice", here: true }, { name: "Bob", here: true }] });
    room.act(0, { t: "here", here: false });
    room.wait(5 * MINUTE);
    expect(room.state.phase).toBe("closed");
  });

  test("closes when its host never comes", () => {
    const room = new Room();
    room.wait(15 * MINUTE - 1);
    expect(room.state.phase).toBe("waiting");
    room.wait(1);
    expect(room.state.phase).toBe("closed");
  });

  test("gives a guest's seat up after 2 minutes away", () => {
    const room = new Room().gather();
    room.act(1, { t: "here", here: false });
    room.wait(2 * MINUTE - 1);
    expect(room.state.players[1]).not.toBeNull();
    room.wait(1);
    expect(room.state.players[1]).toBeNull();
  });

  test("closes after 15 minutes without a guest, counted from the last one", () => {
    const room = new Room();
    room.act(0, { t: "join", player: ALICE });
    room.wait(14 * MINUTE);
    room.act(1, { t: "join", player: BOB });
    room.wait(MINUTE * 5);
    room.act(1, { t: "leave" });
    room.wait(15 * MINUTE - 1);
    expect(room.state.phase).toBe("waiting");
    room.wait(1);
    expect(room.state.phase).toBe("closed");
  });

  test("opens again when the guest leaves, closes when the host does", () => {
    const room = new Room().gather();
    room.act(0, { t: "ready", ready: true });
    room.act(1, { t: "leave" });
    expect(room.state).toMatchObject({ phase: "waiting", players: [{ name: "Alice", ready: false }, null] });
    room.act(0, { t: "leave" });
    expect(room.state.phase).toBe("closed");
    expect(room.act(1, { t: "join", player: BOB })).toBe(false);
  });
});

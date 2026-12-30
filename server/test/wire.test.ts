import { describe, expect, test } from "vitest";
import { parse, view } from "../src/wire.ts";
import type { Play } from "../src/rules.ts";
import { ALICE, at, BOB, Room } from "./help.ts";

const say = (message: unknown) => parse(JSON.stringify(message));
const HELLO = { t: "hello", v: 1, name: "Alice", number: 42, avatar: "Avatar.1", rks: 15.5 };

describe("a message", () => {
  test("is what players say, with places counted from 1", () => {
    expect(say(HELLO)).toEqual(HELLO);
    expect(say({ ...HELLO, number: undefined, token: "abc" })).toEqual({ t: "hello", v: 1, name: "Alice", avatar: "Avatar.1", rks: 15.5, token: "abc" });
    expect(say({ t: "choose", turn: 1, card: 5 })).toEqual({ t: "choose", turn: 0, card: 4 });
    expect(say({ t: "ready", ready: true })).toEqual({ t: "ready", ready: true });
    expect(say({ t: "range", range: [150, 160] })).toEqual({ t: "range", range: [150, 160] });
    expect(say({ t: "started", attempt: 2 })).toEqual({ t: "started", attempt: 2 });
    expect(say({ t: "quit", attempt: 2 })).toEqual({ t: "quit", attempt: 2 });
    expect(say({ t: "settle", attempt: 2, again: false })).toEqual({ t: "settle", attempt: 2, again: false });
    expect(say({ t: "rematch" })).toEqual({ t: "rematch" });
    expect(say({ t: "leave" })).toEqual({ t: "leave" });
    expect(say({ t: "score", attempt: 1, accuracy: 99.5, score: 5000, combo: 3 })).toEqual({ t: "score", attempt: 1, accuracy: 99.5, score: 5000, combo: 3 });
    const charts = [{ id: "Song.One.0", level: "IN", constant: 150 }];
    expect(say({ t: "pool", range: [150, 160], charts })).toEqual({ t: "pool", range: [150, 160], charts });
    expect(say({ t: "pool", range: [150, 160], charts: [] })).toEqual({ t: "pool", range: [150, 160], charts: [] });
  });

  test("keeps only what it's made of, and never says a result is a zero", () => {
    const play = { perfect: 1, good: 2, bad: 3, miss: 4, score: 5 };
    expect(say({ t: "result", attempt: 1, play: { ...play, zero: true, more: 1 }, seat: 0 })).toEqual({ t: "result", attempt: 1, play: { ...play, zero: false } });
  });

  test("has a name to read: on a line, without tags nor what hides in it, 24 characters long", () => {
    const named = (name: string) => (say({ ...HELLO, name }) as { name: string }).name;
    expect(named("a\nb<color=red>🎵")).toBe("a bcolor=red🎵");
    expect(named("  Nguyễn   Văn\tA ")).toBe("Nguyễn Văn A");
    expect(named("🎵".repeat(30))).toBe("🎵".repeat(24));
    expect(named("a\u202eb\u200bc")).toBe("abc");
    expect(named(`${"a".repeat(23)} b`)).toBe("a".repeat(23));
    expect(named(" \n<> ")).toBe("Player");
  });

  const play = { perfect: 1, good: 0, bad: 0, miss: 0, score: 0 };
  const chart = { id: "Song.One.0", level: "IN", constant: 150 };
  test.each<[string, unknown]>([
    ["nothing", null], ["a list", []], ["a number", 5], ["no type", {}], ["an unknown type", { t: "win" }],
    ["what only the server does", { t: "time" }], ["being here", { t: "here", here: true }], ["joining", { t: "join", player: HELLO }],
    ["a hello without a version", { ...HELLO, v: undefined }], ["a name that isn't one", { ...HELLO, name: 5 }],
    ["a number under 0", { ...HELLO, number: -1 }], ["a number over 9999", { ...HELLO, number: 10000 }],
    ["an rks that isn't a number", { ...HELLO, rks: "15" }], ["an avatar too long", { ...HELLO, avatar: "a".repeat(201) }], ["a token that isn't one", { ...HELLO, token: 5 }],
    ["ready without saying it", { t: "ready" }], ["turn 0", { t: "choose", turn: 0, card: 1 }], ["half a card", { t: "choose", turn: 1, card: 1.5 }],
    ["a range of one", { t: "range", range: [150] }], ["a range the wrong way", { t: "range", range: [160, 150] }], ["a range too wide", { t: "range", range: [0, 150] }],
    ["another level", { t: "pool", range: [150, 160], charts: [{ ...chart, level: "HD" }] }],
    ["a constant with a dot", { t: "pool", range: [150, 160], charts: [{ ...chart, constant: 15.5 }] }],
    ["a song without a name", { t: "pool", range: [150, 160], charts: [{ ...chart, id: "" }] }],
    ["over 1000 charts", { t: "pool", range: [150, 160], charts: Array(1001).fill({ id: "a", level: "IN", constant: 1 }) }],
    ["charts that aren't", { t: "pool", range: [150, 160], charts: [null] }],
    ["a result of no notes", { t: "result", attempt: 1, play: { ...play, perfect: 0 } }],
    ["notes under 0", { t: "result", attempt: 1, play: { ...play, miss: -1 } }],
    ["half a note", { t: "result", attempt: 1, play: { ...play, good: 0.5 } }],
    ["more notes than a chart has", { t: "result", attempt: 1, play: { ...play, good: 1e9 } }],
    ["a score over a million", { t: "result", attempt: 1, play: { ...play, score: 1_000_001 } }],
    ["a result without a play", { t: "result", attempt: 1 }], ["a result of nothing", { t: "result", play }],
    ["an accuracy over 100", { t: "score", attempt: 1, accuracy: 100.1, score: 0, combo: 0 }],
    ["settling without saying how", { t: "settle", attempt: 1 }],
  ])("isn't %s", (_, message) => expect(say(message)).toBeNull());

  test("isn't what isn't json, nor over 64 KB", () => {
    expect(parse("{t:")).toBeNull();
    expect(parse("")).toBeNull();
    const id = "a".repeat(100), long = { t: "pool", range: [150, 160], charts: Array(600).fill({ id, level: "IN", constant: 150 }) };
    expect(JSON.stringify(long).length).toBeGreaterThan(65536);
    expect(say(long)).toBeNull();
  });
});

describe("what a player sees", () => {
  const seen = (room: Room, seat: 0 | 1 = 0) => view(room.state, seat, room.now) as Record<string, any>;

  test("of a room waiting for a guest", () => {
    const room = new Room();
    room.act(0, { t: "join", player: ALICE });
    expect(seen(room)).toEqual({
      t: "state", code: "ABC234", range: [140, 170], songs: 3, open: true, bot: false, phase: "waiting", you: 1,
      players: [{ name: "Alice", number: 42, avatar: "a", rks: 15.5, ready: false, here: true, told: false }, false],
      charts: 0, titles: 0, needs: 5, round: 1, attempt: 0, rounds: [], cards: [], steps: [], turn: 1, totals: [0, 0], status: ["starting", "starting"], rematch: [false, false],
    });
    room.gather();
    expect(seen(room, 1)).toMatchObject({ you: 2, charts: 12, titles: 12, players: [{ told: true }, { name: "Bob", told: true }] });
  });

  test("of a match, from its picks to its end", () => {
    const room = new Room().gather().ready();
    const first = room.state.first + 1, second = 3 - first;
    room.now += 10_000;
    expect(seen(room)).toMatchObject({ phase: "choosing", left: 20_000, first, turn: 1,
      steps: [{ by: first, kind: "pick" }, { by: second, kind: "pick" }, { by: second, kind: "ban" }, { by: first, kind: "ban" }] });
    room.now += 30_000;
    expect(seen(room).left).toBe(0);
    room.choose();
    expect(seen(room).cards[0]).toMatchObject({ state: "pick", by: first, random: false });
    expect(seen(room).cards[4]).not.toHaveProperty("by");
    expect(seen(room)).toMatchObject({ phase: "ready", round: 1, left: 60_000, rounds: [{ card: 1, tiebreak: false, plays: [false, false] }, { card: 2 }, { card: 5 }] });
    const plays: [Play, Play][] = [[at(99.5, 990_000), at(98)], [at(100), at(97)], [at(50), at(50)]];
    for (const [host, guest] of plays) {
      room.ready();
      for (const who of [0, 1] as const) room.act(who, { t: "started", attempt: room.state.attempt });
      expect(seen(room)).toMatchObject({ phase: "playing", status: ["playing", "playing"] });
      room.act(0, { t: "result", attempt: room.state.attempt, play: host });
      room.act(1, { t: "result", attempt: room.state.attempt, play: guest });
    }
    expect(seen(room)).toMatchObject({ phase: "over", winner: 1, why: "acc", totals: [249.5, 245], attempt: 3 });
    expect(seen(room).rounds[0].plays[0]).toEqual({ accuracy: 99.5, score: 990_000, zero: false });
    expect(seen(room)).not.toHaveProperty("left");
  });

  test("has no null, which Lua's lists can't hold, and tells no one's songs", () => {
    const room = new Room();
    for (const step of [() => {}, () => room.gather(), () => room.ready(), () => room.choose(), () => room.ready()]) {
      step();
      expect(JSON.stringify(seen(room))).not.toMatch(/null|"pool"|"since"|token/);
    }
    room.act(1, { t: "leave" });
    expect(seen(room, 1)).toMatchObject({ phase: "over", winner: 1, why: "left", players: [{}, { ...BOB, here: false }] });
  });
});

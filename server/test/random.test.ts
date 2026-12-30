import { describe, expect, test } from "vitest";
import { due, LIMITS, totals, type Action, type Seat, type State } from "../src/rules.ts";
import { ALICE, at, BOB, POOL, Room, seeded } from "./help.ts";

describe("whatever happens", () => {
  // each player does what they could, some of it late, twice or out of turn
  function anything(s: State, who: Seat, random: () => number, troubles: boolean): Action {
    const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]!;
    const attempt = s.attempt - (random() < 0.05 ? 1 : 0);
    const trouble: Action[] = troubles
      ? [{ t: "here", here: false }, { t: "here", here: false }, { t: "quit", attempt }, { t: "settle", attempt, again: random() < 0.5 },
        ...(random() < 0.02 ? [{ t: "leave" } as const] : [])]
      : [];
    if (!s.players[who]?.here && random() < 0.7) return { t: "join", player: who === 0 ? ALICE : BOB };
    if (s.phase === "waiting" && s.players[who]?.pool === null) return { t: "pool", range: s.range, charts: POOL };
    return pick<Action>([
      { t: "ready", ready: random() < 0.8 }, { t: "ready", ready: true }, { t: "choose", turn: s.turn, card: Math.floor(random() * 8) },
      { t: "choose", turn: s.turn, card: Math.floor(random() * 8) }, { t: "started", attempt }, { t: "result", attempt, play: at(pick([97, 98, 99])) },
      ...trouble,
    ]);
  }

  test.each([[3, false], [3, true], [5, false], [5, true]] as const)("a match of %i songs ends with one result (trouble: %s)", (songs, troubles) => {
    const random = seeded(songs + (troubles ? 100 : 0)), results = new Map<string, number>();
    for (let n = 0; n < 2000; n++) {
      const room = new Room({ songs, seed: n + 1 }).gather();
      let steps = 0;
      while (room.state.phase !== "over" && room.state.phase !== "closed") {
        if (++steps > 5000) throw new Error(`match ${n} never ends: ${JSON.stringify(room.state)}`);
        room.act(random() < 0.5 ? 0 : 1, anything(room.state, random() < 0.5 ? 0 : 1, random, troubles));
        if (random() < 0.3) room.wait(random() * (random() < 0.1 ? 60_000 : 4000));
      }
      const { state } = room, main = state.rounds.filter((r) => !r.tiebreak);
      results.set(`${state.phase} ${state.why}`, (results.get(`${state.phase} ${state.why}`) ?? 0) + 1);
      if (state.phase === "closed" || state.why === "left") continue;
      expect(main).toHaveLength(songs);
      expect(state.rounds.every((r) => r.plays[0] && r.plays[1])).toBe(true);
      expect(new Set(state.rounds.map((r) => r.card)).size).toBe(state.rounds.length);
      expect(state.cards.filter((c) => c.state === "ban")).toHaveLength(2);
      const [a, b] = totals(state);
      if (state.why === "acc") expect(state.winner).toBe(a > b ? 0 : 1);
      else expect(a).toBe(b);
      expect(state.winner === null).toBe(false);
      if (state.players.every((p) => p!.here)) expect(due(state, LIMITS)).toBeNull();
    }
    if (!troubles) expect([...results.keys()].filter((k) => k !== "over acc")).toEqual(expect.arrayContaining(["over tiebreak"]));
    else expect(results.get("over left")).toBeGreaterThan(0);
  }, 60_000);
});

// what the tests of the rules share: players, charts and a room to act in
import { act, create, due, LIMITS, type Action, type Chart, type Env, type Play, type Seat, type State } from "../src/rules.ts";

export const ALICE = { name: "Alice", number: 42, avatar: "a", rks: 15.5 };
export const BOB = { name: "Bob", number: 7, avatar: "b", rks: 15.1 };

export const chart = (id: string, constant = 150, level: "IN" | "AT" = "IN"): Chart => ({ id, level, constant });
export const POOL = Array.from({ length: 12 }, (_, i) => chart(`Song${i}`, 150 + i));

/** a random that always gives the same numbers for the same seed */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** what changes a frozen object throws. what's frozen already has all of it frozen */
function freeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
}

/** a room with a clock of its own. a rule changing the state it was given fails */
export class Room {
  now = 1_000_000;
  state: State;
  random: () => number;

  constructor({ songs = 3 as 3 | 5, seed = 1, range = [140, 170] as [number, number] } = {}) {
    this.random = seeded(seed);
    this.state = create({ code: "ABC234", range, songs, open: true, bot: false }, this.now);
  }

  get env(): Env {
    return { now: this.now, random: this.random, limits: LIMITS };
  }

  /** does it, and says whether something changed */
  act(who: Seat | null, action: Action) {
    const before = freeze(this.state);
    this.state = act(before, who, action, this.env);
    return this.state !== before;
  }

  /** the time goes by, as the server's alarms follow it */
  wait(ms: number) {
    const end = this.now + ms;
    for (let i = 0; ; i++) {
      const at = due(this.state, LIMITS);
      if (at === null || at > end) break;
      if (i > 50) throw new Error("the alarms never end");
      this.now = Math.max(this.now, at);
      if (!this.act(null, { t: "time" })) throw new Error(`nothing happened at ${at} in ${this.state.phase}`);
    }
    this.now = end;
  }

  /** both in the room with songs in common */
  gather(pools: [Chart[], Chart[]] = [POOL, POOL]) {
    this.act(0, { t: "join", player: ALICE });
    this.act(1, { t: "join", player: BOB });
    for (const who of [0, 1] as const) this.act(who, { t: "pool", range: this.state.range, charts: pools[who] });
    return this;
  }

  ready() {
    this.act(0, { t: "ready", ready: true });
    this.act(1, { t: "ready", ready: true });
    return this;
  }

  get turnOf(): Seat {
    const order = this.state.songs === 3 ? "ABBA" : "ABBABA";
    return order[this.state.turn] === "A" ? this.state.first : other(this.state.first);
  }

  /** picks and bans the first card left at each turn */
  choose() {
    while (this.state.phase === "choosing") {
      const card = this.state.cards.findIndex((c) => c.state === "open");
      this.act(this.turnOf, { t: "choose", turn: this.state.turn, card });
    }
    return this;
  }
}

export const other = (who: Seat): Seat => (who === 0 ? 1 : 0);

/** a play of 10000 notes with this accuracy */
export const at = (acc: number, score = 900_000): Play =>
  ({ perfect: Math.round(acc * 100), good: 0, bad: 0, miss: 10_000 - Math.round(acc * 100), score, zero: false });

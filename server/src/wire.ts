// what goes over the network. places (seats, cards, turns, rounds) count from 0 in the rules and from 1 on the wire, as
// Lua's lists do, and nothing is null there: false in a list, left out elsewhere

import { accuracy, isRange, needs, shared, steps, titles, totals, type Action, type Chart, type Profile, type Seat, type State } from "./rules.ts";

export const PROTOCOL = 1;
export const LONGEST = 65_536;

export type Hello = { t: "hello"; v: number; token?: string } & Profile;
/** how a song goes, passed on to the other and not kept */
export type Score = { t: "score"; attempt: number; accuracy: number; score: number; combo: number };

type Raw = Record<string, unknown>;
const NAME = 24, TEXT = 200, CHARTS = 1000, NOTES = 100_000, SCORE = 1_000_000;

const whole = (value: unknown, low: number, high: number): value is number => Number.isInteger(value) && (value as number) >= low && (value as number) <= high;
const text = (value: unknown): value is string => typeof value === "string" && value.length <= TEXT;
const object = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);
const attempt = (m: Raw) => whole(m.attempt, 0, 1e6);

/** a name on a line, without what would colour it, turn it around or hide in it */
function cleaned(name: string) {
  const line = name.replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, " ").replace(/[<>\p{Cf}\p{Cs}\p{Co}]/gu, "").replace(/\s+/g, " ").trim();
  return [...line].slice(0, NAME).join("").trim() || "Player";
}

function range(value: unknown): [number, number] | null {
  return Array.isArray(value) && value.length === 2 && isRange(value as [number, number]) ? [value[0], value[1]] : null;
}

function chart(value: unknown): Chart | null {
  if (!object(value) || !text(value.id) || !value.id || value.level !== "IN" && value.level !== "AT" || !whole(value.constant, 0, 1000)) return null;
  return { id: value.id, level: value.level, constant: value.constant };
}

const READ: Record<string, (m: Raw) => Hello | Score | Action | null> = {
  hello(m) {
    if (!whole(m.v, 0, 1e6) || !text(m.name) || !text(m.avatar) || typeof m.rks !== "number" || !(m.rks >= 0 && m.rks <= 100)) return null;
    if (m.number !== undefined && !whole(m.number, 0, 9999) || m.token !== undefined && !text(m.token)) return null;
    return {
      t: "hello", v: m.v, name: cleaned(m.name), avatar: m.avatar, rks: m.rks,
      ...(m.number !== undefined && { number: m.number as number }), ...(m.token !== undefined && { token: m.token as string }),
    };
  },
  pool(m) {
    const of = range(m.range);
    if (!of || !Array.isArray(m.charts) || m.charts.length > CHARTS) return null;
    const charts = m.charts.map(chart);
    return charts.includes(null) ? null : { t: "pool", range: of, charts: charts as Chart[] };
  },
  range(m) {
    const of = range(m.range);
    return of && { t: "range", range: of };
  },
  ready: (m) => (typeof m.ready === "boolean" ? { t: "ready", ready: m.ready } : null),
  choose: (m) => (whole(m.turn, 1, 100) && whole(m.card, 1, 100) ? { t: "choose", turn: m.turn - 1, card: m.card - 1 } : null),
  started: (m) => (attempt(m) ? { t: "started", attempt: m.attempt as number } : null),
  quit: (m) => (attempt(m) ? { t: "quit", attempt: m.attempt as number } : null),
  settle: (m) => (attempt(m) && typeof m.again === "boolean" ? { t: "settle", attempt: m.attempt as number, again: m.again } : null),
  result(m) {
    const p = m.play;
    if (!attempt(m) || !object(p)) return null;
    const { perfect, good, bad, miss, score } = p;
    if (!whole(perfect, 0, NOTES) || !whole(good, 0, NOTES) || !whole(bad, 0, NOTES) || !whole(miss, 0, NOTES)) return null;
    if (perfect + good + bad + miss === 0 || !whole(score, 0, SCORE)) return null;
    return { t: "result", attempt: m.attempt as number, play: { perfect, good, bad, miss, score, zero: false } };
  },
  score(m) {
    if (!attempt(m) || typeof m.accuracy !== "number" || !(m.accuracy >= 0 && m.accuracy <= 100)) return null;
    if (!whole(m.score, 0, SCORE) || !whole(m.combo, 0, NOTES)) return null;
    return { t: "score", attempt: m.attempt as number, accuracy: m.accuracy, score: m.score, combo: m.combo };
  },
  rematch: () => ({ t: "rematch" }),
  leave: () => ({ t: "leave" }),
};

/** a message of a player, null for what isn't one. what only the server does (join, here, time) isn't theirs to say */
export function parse(said: string): Hello | Score | Action | null {
  if (said.length > LONGEST) return null;
  let message: unknown;
  try {
    message = JSON.parse(said);
  } catch {
    return null;
  }
  if (!object(message) || typeof message.t !== "string" || !Object.hasOwn(READ, message.t)) return null;
  return READ[message.t]!(message);
}

/** the whole state for the player of a seat, its "state" message */
export function view(s: State, seat: Seat, now: number): object {
  const waiting = s.phase === "waiting", charts = waiting ? shared(s) : [];
  const player = (p: State["players"][0]) => p && {
    name: p.name, ...(p.number !== undefined && { number: p.number }), avatar: p.avatar, rks: p.rks, ready: p.ready, here: p.here,
    ...(waiting && { told: p.pool !== null }),
  };
  return {
    t: "state", code: s.code, range: s.range, songs: s.songs, open: s.open, bot: s.bot, phase: s.phase, you: seat + 1,
    ...(s.deadline !== null && { left: Math.max(0, Math.round(s.deadline - now)) }),
    players: s.players.map((p) => player(p) || false),
    ...(waiting && { charts: charts.length, titles: titles(charts), needs: needs(s.songs) }),
    ...(!waiting && { first: s.first + 1 }),
    steps: waiting ? [] : steps(s.songs).map(({ by, kind }) => ({ by: (by === "A" ? s.first : 1 - s.first) + 1, kind })),
    turn: s.turn + 1,
    cards: s.cards.map(({ by, ...card }) => ({ ...card, ...(by !== null && { by: by + 1 }) })),
    rounds: s.rounds.map((r) => ({
      card: r.card + 1, tiebreak: r.tiebreak, plays: r.plays.map((p) => p && { accuracy: accuracy(p), score: p.score, zero: p.zero } || false),
    })),
    round: s.round + 1, attempt: s.attempt, status: s.status, totals: totals(s),
    ...(s.winner !== null && { winner: s.winner === "draw" ? "draw" : s.winner + 1 }), ...(s.why && { why: s.why }),
    rematch: s.rematch,
  };
}

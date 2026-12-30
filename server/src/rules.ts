// the rules of a 1v1: a state, what someone does, the state after it. nothing here knows of the network, the clock or
// chance, they're given. a seat is 0 for the host and 1 for the guest

export type Seat = 0 | 1;
/** constants are whole tenths, 158 for 15.8 */
export type Chart = { id: string; level: "IN" | "AT"; constant: number };
export type Settings = { code: string; range: [number, number]; songs: 3 | 5; open: boolean; bot: boolean };
export type Profile = { name: string; number?: number; avatar: string; rks: number };
/** since: when they came, or left */
export type Player = Profile & { ready: boolean; here: boolean; since: number; pool: Chart[] | null };
export type Card = Chart & { state: "open" | "pick" | "ban" | "decider"; by: Seat | null; random: boolean };
/** zero: given up, scored as 0% */
export type Play = { perfect: number; good: number; bad: number; miss: number; score: number; zero: boolean };
export type Round = { card: number; tiebreak: boolean; plays: [Play | null, Play | null] };
export type Status = "starting" | "playing" | "done" | "left";
export type State = Settings & {
  phase: "waiting" | "choosing" | "ready" | "playing" | "settling" | "over" | "closed";
  since: number;
  /** when the time to act of this phase is up, for the players to see */
  deadline: number | null;
  players: [Player | null, Player | null];
  /** who the coin made A */
  first: Seat;
  cards: Card[];
  turn: number;
  rounds: Round[];
  round: number;
  /** goes up each time a song starts: what's told of another start is late */
  attempt: number;
  status: [Status, Status];
  winner: Seat | "draw" | null;
  why: "acc" | "score" | "tiebreak" | "left" | null;
  rematch: [boolean, boolean];
};

export type Action =
  | { t: "join"; player: Profile }
  | { t: "here"; here: boolean }
  | { t: "pool"; range: [number, number]; charts: Chart[] }
  | { t: "ready"; ready: boolean }
  | { t: "range"; range: [number, number] }
  | { t: "choose"; turn: number; card: number }
  | { t: "leave" }
  | { t: "time" };

/** in ms */
export const LIMITS = {
  turn: 30_000, // to pick or ban
  autostart: 60_000, // before a song starts without both being ready
  away: 120_000, // for one to be away
  both: 300_000, // for both to be, or the host of a waiting room
  empty: 900_000, // for a room to wait for a guest
};
export type Limits = typeof LIMITS;
export type Env = { now: number; random: () => number; limits: Limits };

export const RANGE: [number, number] = [10, 200];
const SEATS = [0, 1] as const;
const ORDER = { 3: ["A pick", "B pick", "B ban", "A ban"], 5: ["A pick", "B pick", "B pick", "A pick", "B ban", "A ban"] };
const STEPS = Object.fromEntries(Object.entries(ORDER).map(([songs, list]) =>
  [songs, list.map((step) => ({ by: step[0] as "A" | "B", kind: step.slice(2) as "pick" | "ban" }))]));

export const steps = (songs: 3 | 5) => STEPS[songs]!;
/** the songs drawn for a match: one stays once all steps are done */
export const needs = (songs: 3 | 5) => steps(songs).length + 1;
export const titles = (charts: Chart[]) => new Set(charts.map((c) => c.id)).size;
const other = (who: Seat): Seat => (who === 0 ? 1 : 0);

/** whose turn it is, while choosing */
export const turnOf = (s: State): Seat => (steps(s.songs)[s.turn]!.by === "A" ? s.first : other(s.first));

export const isRange = ([low, high]: [number, number]) =>
  Number.isInteger(low) && Number.isInteger(high) && RANGE[0] <= low && low <= high && high <= RANGE[1];

export function create(settings: Settings, now: number): State {
  return {
    ...settings, phase: "waiting", since: now, deadline: null, players: [null, null], first: 0, cards: [], turn: 0, rounds: [],
    round: 0, attempt: 0, status: ["starting", "starting"], winner: null, why: null, rematch: [false, false],
  };
}

/** the charts both players have, as the first one tells them */
export function shared({ players: [host, guest], range: [low, high] }: State): Chart[] {
  if (!host?.pool || !guest?.pool) return [];
  const key = (c: Chart) => `${c.level} ${c.constant} ${c.id}`;
  const theirs = new Set(guest.pool.map(key));
  const found = new Map<string, Chart>();
  for (const c of host.pool) {
    if (c.constant >= low && c.constant <= high && theirs.has(key(c))) found.set(`${c.level} ${c.id}`, c);
  }
  return [...found.values()];
}

// what happens in a copy of the state, which the functions below change ---------------------------------------------

function copy(s: State): State {
  return {
    ...s,
    players: [s.players[0] && { ...s.players[0] }, s.players[1] && { ...s.players[1] }],
    cards: s.cards.map((c) => ({ ...c })),
    rounds: s.rounds.map((r) => ({ ...r, plays: [...r.plays] })),
    status: [...s.status],
    rematch: [...s.rematch],
  };
}

const bothHere = (s: State) => s.players.every((p) => p?.here);
const bothReady = (s: State) => s.players.every((p) => p?.ready);

function enter(s: State, phase: State["phase"], now: number, limit: number | null = null) {
  s.phase = phase;
  s.since = now;
  s.deadline = limit === null ? null : now + limit;
}

function unready(s: State) {
  for (const p of s.players) if (p) p.ready = false;
}

/** tosses the coin and draws the songs */
function draw(s: State, env: Env) {
  const charts = shared(s);
  for (let i = charts.length - 1; i > 0; i--) {
    const j = Math.floor(env.random() * (i + 1));
    [charts[i], charts[j]] = [charts[j]!, charts[i]!];
  }
  const drawn = new Map<string, Chart>();
  for (const c of charts) if (drawn.size < needs(s.songs) && !drawn.has(c.id)) drawn.set(c.id, c);
  s.cards = [...drawn.values()].map((c) => ({ ...c, state: "open", by: null, random: false }));
  s.first = env.random() < 0.5 ? 0 : 1;
  s.turn = 0;
  s.rounds = [];
  s.round = 0;
  enter(s, "choosing", env.now, env.limits.turn);
}

function choose(s: State, index: number, random: boolean, env: Env) {
  const card = s.cards[index]!, { kind } = steps(s.songs)[s.turn]!;
  Object.assign(card, { state: kind, by: turnOf(s), random });
  if (kind === "pick") s.rounds.push({ card: index, tiebreak: false, plays: [null, null] });
  s.turn++;
  if (s.turn < steps(s.songs).length) {
    s.deadline = env.now + env.limits.turn;
    return;
  }
  const last = s.cards.findIndex((c) => c.state === "open");
  s.cards[last]!.state = "decider";
  s.rounds.push({ card: last, tiebreak: false, plays: [null, null] });
  prepare(s, env);
}

/** the screen before a song: it starts once both are ready, or by itself while both are there */
function prepare(s: State, env: Env) {
  unready(s);
  enter(s, "ready", env.now, bothHere(s) ? env.limits.autostart : null);
}

/** after something changed in the waiting room: ready without enough songs isn't, and both ready starts */
function settleWaiting(s: State, env: Env) {
  if (titles(shared(s)) < needs(s.songs)) unready(s);
  if (bothReady(s) && bothHere(s)) draw(s, env);
}

function vacate(s: State, env: Env) {
  s.players[1] = null;
  s.since = env.now;
  unready(s);
}

// what time brings: each phase's limits, and what they do once over ---------------------------------------------------

type Timer = { at: number; run: (s: State, env: Env) => void };

function timers(s: State, limits: Limits): Timer[] {
  const list: Timer[] = [];
  const add = (at: number, run: Timer["run"]) => list.push({ at, run });
  const [host, guest] = s.players;
  const close = (_: State, env: Env) => enter(s, "closed", env.now);
  if (s.phase === "waiting") {
    if (!host?.here) add((host?.since ?? s.since) + limits.both, close);
    if (!guest) add(s.since + limits.empty, close);
    else if (!guest.here) add(guest.since + limits.away, vacate);
  }
  if (s.phase === "choosing") {
    add(s.deadline!, (s, env) => {
      const open = s.cards.flatMap((c, i) => (c.state === "open" ? [i] : []));
      choose(s, open[Math.floor(env.random() * open.length)]!, true, env);
    });
  }
  return list;
}

const next = (s: State, limits: Limits) => timers(s, limits).reduce<Timer | null>((a, b) => (a && a.at <= b.at ? a : b), null);

/** when act(…, null, { t: "time" }) has something to do, null for never */
export const due = (state: State, limits: Limits) => next(state, limits)?.at ?? null;

// what players do ------------------------------------------------------------------------------------------------------

/** the state after what someone did, the very same one when it changes nothing: late, twice, or not theirs to do */
export function act(state: State, who: Seat | null, action: Action, env: Env): State {
  const s = copy(state);
  if (action.t === "time") {
    const timer = next(s, env.limits);
    if (!timer || timer.at > env.now) return state;
    timer.run(s, env);
    return s;
  }
  return who !== null && s.phase !== "closed" && perform(s, who, action, env) ? s : state;
}

function perform(s: State, who: Seat, action: Exclude<Action, { t: "time" }>, env: Env): boolean {
  const me = s.players[who], waiting = s.phase === "waiting";
  if (action.t === "join") {
    if (!me && !waiting) return false;
    s.players[who] = { ...action.player, ready: me?.ready ?? false, pool: me?.pool ?? null, here: true, since: env.now };
    if (waiting) settleWaiting(s, env);
    return true;
  }
  if (!me) return false;
  switch (action.t) {
    case "here":
      if (me.here === action.here) return false;
      me.here = action.here;
      me.since = env.now;
      if (waiting) settleWaiting(s, env);
      return true;
    case "pool":
      if (!waiting || action.range[0] !== s.range[0] || action.range[1] !== s.range[1]) return false;
      me.pool = action.charts;
      settleWaiting(s, env);
      return true;
    case "range":
      if (!waiting || who !== 0 || !isRange(action.range)) return false;
      if (action.range[0] === s.range[0] && action.range[1] === s.range[1]) return false;
      s.range = action.range;
      for (const seat of SEATS) if (s.players[seat]) s.players[seat].pool = null;
      unready(s);
      return true;
    case "ready":
      if (!waiting || me.ready === action.ready) return false;
      me.ready = action.ready;
      settleWaiting(s, env);
      return me.ready === action.ready || s.phase !== "waiting";
    case "choose":
      if (s.phase !== "choosing" || action.turn !== s.turn || turnOf(s) !== who || s.cards[action.card]?.state !== "open") return false;
      choose(s, action.card, false, env);
      return true;
    case "leave":
      if (!waiting) return false;
      if (who === 0) enter(s, "closed", env.now);
      else vacate(s, env);
      return true;
  }
}

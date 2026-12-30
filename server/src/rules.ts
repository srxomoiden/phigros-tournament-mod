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
  /** when this phase began, or its first result came */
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
  /** who left the match for good */
  gone: [boolean, boolean];
};

export type Action =
  | { t: "join"; player: Profile }
  | { t: "here"; here: boolean }
  | { t: "pool"; range: [number, number]; charts: Chart[] }
  | { t: "ready"; ready: boolean }
  | { t: "range"; range: [number, number] }
  | { t: "choose"; turn: number; card: number }
  | { t: "started"; attempt: number }
  | { t: "result"; attempt: number; play: Play }
  | { t: "quit"; attempt: number }
  | { t: "settle"; attempt: number; again: boolean }
  | { t: "rematch" }
  | { t: "leave" }
  | { t: "time" };

/** in ms */
export const LIMITS = {
  turn: 30_000, // to pick or ban
  think: 2_000, // for the bot before its turns
  autostart: 60_000, // before a song starts without both being ready
  start: 20_000, // to get in a song
  late: 120_000, // to end it after the other did
  lost: 30_000, // the same, without a connection
  ask: 30_000, // to say what's done of a song the other left
  away: 120_000, // for one to be away out of a song
  both: 300_000, // for both to be, or the host while a guest waits. also for one to see the result after the other left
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
const notes = (p: Play) => p.perfect + p.good + p.bad + p.miss;

/** whose turn it is, while choosing */
export const turnOf = (s: State): Seat => (steps(s.songs)[s.turn]!.by === "A" ? s.first : other(s.first));

export const isRange = ([low, high]: [number, number]) =>
  Number.isInteger(low) && Number.isInteger(high) && RANGE[0] <= low && low <= high && high <= RANGE[1];

export function create(settings: Settings, now: number): State {
  return {
    ...settings, phase: "waiting", since: now, deadline: null, players: [null, null], first: 0, cards: [], turn: 0, rounds: [],
    round: 0, attempt: 0, status: ["starting", "starting"], winner: null, why: null, rematch: [false, false],
    gone: [false, false],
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

/** the plays' accuracies added up in whole numbers: { of, in } is of / in percents */
function sum(plays: Play[]) {
  return plays.reduce((a, p) => {
    const n = BigInt(notes(p));
    return { of: a.of * n + BigInt(100 * p.perfect + 65 * p.good) * a.in, in: a.in * n };
  }, { of: 0n, in: 1n });
}

/** which plays are better, 1 for a: by their accuracy, never rounded, and by the game's score */
export function compare(a: Play[], b: Play[]): { acc: -1 | 0 | 1; score: -1 | 0 | 1 } {
  const x = sum(a), y = sum(b);
  const left = x.of * y.in, right = y.of * x.in;
  const points = (plays: Play[]) => plays.reduce((total, p) => total + p.score, 0);
  return { acc: left > right ? 1 : left < right ? -1 : 0, score: Math.sign(points(a) - points(b)) as -1 | 0 | 1 };
}

const DIGITS = 10_000_000_000n;

/** the accuracies of the match added up, to show. a tiebreak isn't part of it, equal ones are the very same number */
export function totals(s: State): [number, number] {
  const of = (who: Seat) => {
    const total = sum(s.rounds.flatMap((r) => (r.tiebreak || !r.plays[who] ? [] : [r.plays[who]])));
    return Number((total.of * DIGITS) / total.in) / Number(DIGITS);
  };
  return [of(0), of(1)];
}

/** a play's accuracy, as the game counts it */
export const accuracy = (p: Play) => (100 * p.perfect + 65 * p.good) / notes(p);

// what happens in a copy of the state, which the functions below change ---------------------------------------------

function copy(s: State): State {
  return {
    ...s,
    players: [s.players[0] && { ...s.players[0] }, s.players[1] && { ...s.players[1] }],
    cards: s.cards.map((c) => ({ ...c })),
    rounds: s.rounds.map((r) => ({ ...r, plays: [...r.plays] })),
    status: [...s.status],
    rematch: [...s.rematch],
    gone: [...s.gone],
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
  s.rounds[s.round]!.plays = [null, null];
  unready(s);
  enter(s, "ready", env.now, bothHere(s) ? env.limits.autostart : null);
}

function go(s: State, env: Env) {
  s.attempt++;
  s.status = ["starting", "starting"];
  s.rounds[s.round]!.plays = [null, null];
  unready(s);
  enter(s, "playing", env.now, env.limits.start);
}

/** someone is out of the song: the other says what becomes of it once done, both out play it again */
function drop(s: State, who: Seat, env: Env) {
  s.status[who] = "left";
  const rest = s.status[other(who)];
  if (rest === "left") prepare(s, env);
  else if (rest === "done") enter(s, "settling", env.now, env.limits.ask);
}

function finish(s: State, winner: State["winner"], why: State["why"], env: Env) {
  s.winner = winner;
  s.why = why;
  s.rematch = [false, false];
  enter(s, "over", env.now);
}

/** a song has both plays: the next one, or the end */
function advance(s: State, env: Env) {
  if (s.round + 1 < s.songs) {
    s.round++;
    return prepare(s, env);
  }
  const extra = s.rounds[s.round]!.tiebreak;
  const played = extra ? [s.rounds[s.round]!] : s.rounds;
  const { acc, score } = compare(played.map((r) => r.plays[0]!), played.map((r) => r.plays[1]!));
  if (acc || score) return finish(s, (acc || score) > 0 ? 0 : 1, extra ? "tiebreak" : acc ? "acc" : "score", env);
  const banned = s.cards.flatMap((c, i) => (c.state === "ban" && !s.rounds.some((r) => r.card === i) ? [i] : []));
  if (!banned.length) return finish(s, "draw", null, env);
  s.rounds.push({ card: banned[Math.floor(env.random() * banned.length)]!, tiebreak: true, plays: [null, null] });
  s.round++;
  prepare(s, env);
}

/** the 20 seconds to get in are only for who isn't */
function started(s: State) {
  if (!s.status.includes("starting")) s.deadline = null;
}

/** starts what both are ready for. in the waiting room nobody is without enough songs */
function begin(s: State, env: Env) {
  if (s.phase === "waiting" && titles(shared(s)) < needs(s.songs)) unready(s);
  if (!bothHere(s)) return;
  if (s.phase === "waiting" && bothReady(s)) draw(s, env);
  else if (s.phase === "ready" && bothReady(s)) go(s, env);
  else if (s.phase === "over" && s.rematch[0] && s.rematch[1]) {
    s.winner = s.why = null;
    s.rematch = [false, false];
    draw(s, env);
  }
}

function present(s: State, who: Seat, here: boolean, env: Env) {
  const me = s.players[who]!;
  const was = me.here;
  me.here = here;
  me.since = env.now;
  if (s.phase === "ready" && was !== here) s.deadline = bothHere(s) ? env.now + env.limits.autostart : null;
  begin(s, env);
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
    if (!guest) add(s.since + limits.empty, close);
    else {
      if (!host?.here) add(Math.max(host?.since ?? s.since, guest.since) + limits.both, close);
      if (!guest.here) add(guest.since + limits.away, vacate);
    }
  }
  if (s.phase === "choosing") {
    add(s.deadline!, (s, env) => {
      const open = s.cards.flatMap((c, i) => (c.state === "open" ? [i] : []));
      choose(s, open[Math.floor(env.random() * open.length)]!, true, env);
    });
  }
  if (host && guest && s.phase !== "waiting" && s.phase !== "closed") {
    const alone = Math.max(host.since, guest.since);
    if (!host.here && !guest.here) add(alone + limits.both, close);
    else if (!(host.here && guest.here) && ["choosing", "ready", "settling"].includes(s.phase)) {
      add(Math.max(s.since, alone) + limits.away, (s, env) => finish(s, host.here ? 0 : 1, "left", env));
    }
  }
  for (const who of SEATS) if (s.phase === "over" && s.gone[who]) add(s.players[who]!.since + limits.both, close);
  if (s.phase === "ready" && s.deadline !== null) add(s.deadline, go);
  if (s.phase === "settling") add(s.deadline!, prepare);
  if (s.phase === "playing") {
    if (s.deadline !== null) {
      add(s.deadline, (s, env) => {
        for (const who of SEATS) if (s.status[who] === "starting") drop(s, who, env);
        if (s.phase === "playing") started(s);
      });
    }
    for (const who of SEATS) {
      if (s.status[who] === "done" || s.status[who] === "left") continue;
      const me = s.players[who]!, out = (s: State, env: Env) => drop(s, who, env);
      if (s.status[other(who)] === "done") add(me.here ? s.since + limits.late : Math.max(s.since, me.since) + limits.lost, out);
      else if (!me.here) add(me.since + limits.both, out);
    }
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
  if (s.gone[who]) return false;
  if (action.t === "join") {
    if (!me && !waiting) return false;
    s.players[who] = { ...action.player, ready: me?.ready ?? false, pool: me?.pool ?? null, here: me?.here ?? false, since: env.now };
    present(s, who, true, env);
    return true;
  }
  if (!me) return false;
  switch (action.t) {
    case "here":
      if (me.here === action.here) return false;
      present(s, who, action.here, env);
      return true;
    case "pool":
      if (!waiting || action.range[0] !== s.range[0] || action.range[1] !== s.range[1]) return false;
      me.pool = action.charts;
      begin(s, env);
      return true;
    case "range":
      if (!waiting || who !== 0 || !isRange(action.range)) return false;
      if (action.range[0] === s.range[0] && action.range[1] === s.range[1]) return false;
      s.range = action.range;
      for (const seat of SEATS) if (s.players[seat]) s.players[seat].pool = null;
      unready(s);
      return true;
    case "ready":
      if (!waiting && s.phase !== "ready" || me.ready === action.ready) return false;
      me.ready = action.ready;
      begin(s, env);
      return me.ready === action.ready || s.phase !== "waiting"; // refused without enough songs
    case "choose":
      if (s.phase !== "choosing" || action.turn !== s.turn || turnOf(s) !== who || s.cards[action.card]?.state !== "open") return false;
      choose(s, action.card, false, env);
      return true;
    case "started":
      if (s.phase !== "playing" || action.attempt !== s.attempt || s.status[who] === "playing" || s.status[who] === "done") return false;
      s.status[who] = "playing";
      started(s);
      return true;
    case "result": {
      const { plays } = s.rounds[s.round] ?? {};
      if (s.phase !== "playing" && s.phase !== "settling" || action.attempt !== s.attempt || !plays || plays[who]) return false;
      plays[who] = action.play;
      s.status[who] = "done";
      started(s);
      const rest = s.status[other(who)];
      if (rest === "done") advance(s, env);
      else if (rest === "left") enter(s, "settling", env.now, env.limits.ask);
      else s.since = env.now;
      return true;
    }
    case "quit":
      if (s.phase !== "playing" || action.attempt !== s.attempt || s.status[who] === "done" || s.status[who] === "left") return false;
      drop(s, who, env);
      if (s.phase === "playing") started(s);
      return true;
    case "settle": {
      if (s.phase !== "settling" || action.attempt !== s.attempt || s.status[who] !== "done") return false;
      const { plays } = s.rounds[s.round]!;
      if (action.again) prepare(s, env);
      else {
        plays[other(who)] = { perfect: 0, good: 0, bad: 0, miss: notes(plays[who]!), score: 0, zero: true };
        advance(s, env);
      }
      return true;
    }
    case "rematch":
      if (s.phase !== "over" || s.rematch[who]) return false;
      s.rematch[who] = true;
      begin(s, env);
      return true;
    case "leave":
      if (waiting && who === 1) vacate(s, env);
      else if (waiting || s.phase === "over" && (s.bot || s.gone[other(who)])) enter(s, "closed", env.now);
      else {
        s.gone[who] = true;
        Object.assign(me, { here: false, since: env.now });
        if (s.phase !== "over") finish(s, other(who), "left", env); // else the other may still have to see the result
      }
      return true;
  }
}

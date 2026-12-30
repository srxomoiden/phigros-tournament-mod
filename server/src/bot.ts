// the opponent of "Practice with a bot": it plays in the guest's seat by the same rules, so a phone alone can go through
// a whole match

import { accuracy, needs, shared, titles, turnOf, type Action, type Env, type Limits, type Play, type Profile, type State } from "./rules.ts";

export const BOT: Profile = { name: "Bot", avatar: "", rks: 0 };

const SPREAD = 0.9; // how far from its opponent's accuracy it plays, in percents. the notes being whole adds a little

/** a play of as many notes, about as good */
function like(play: Play | null, random: () => number): Play {
  const notes = play ? play.perfect + play.good + play.bad + play.miss : 1000;
  const aim = (play ? accuracy(play) : 98) + (random() * 2 - 1) * SPREAD;
  const perfect = Math.round((notes * Math.min(100, Math.max(0, aim))) / 100);
  return { perfect, good: 0, bad: 0, miss: notes - perfect, score: Math.floor((1_000_000 * perfect) / notes), zero: false };
}

/** what the bot does next and when, null while it waits for its opponent */
function plan(s: State, limits: Limits): { at: number; move: (env: Env) => Action } | null {
  const [host, bot] = s.players, { attempt } = s;
  if (!host || !bot) return null;
  const now = (action: Action) => ({ at: 0, move: () => action });
  switch (s.phase) {
    case "waiting":
      if (host.pool && !bot.pool) return now({ t: "pool", range: s.range, charts: host.pool });
      return !bot.ready && titles(shared(s)) >= needs(s.songs) ? now({ t: "ready", ready: true }) : null;
    case "choosing":
      if (turnOf(s) !== 1) return null;
      return {
        at: s.deadline! - limits.turn + limits.think,
        move(env) {
          const open = s.cards.flatMap((c, i) => (c.state === "open" ? [i] : []));
          return { t: "choose", turn: s.turn, card: open[Math.floor(env.random() * open.length)]! };
        },
      };
    case "ready":
      return bot.ready ? null : now({ t: "ready", ready: true });
    case "playing":
      if (s.status[1] === "starting") return now({ t: "started", attempt });
      if (s.status[1] !== "playing" || s.status[0] !== "done" && s.status[0] !== "left") return null;
      return { at: 0, move: (env) => ({ t: "result", attempt, play: like(s.rounds[s.round]!.plays[0], env.random) }) };
    case "settling":
      return s.status[1] === "done" ? { at: s.since + limits.think, move: () => ({ t: "settle", attempt, again: true }) } : null;
    case "over":
      if (!host.here) return { at: host.since + limits.both, move: () => ({ t: "leave" }) };
      return s.rematch[0] && !s.rematch[1] ? now({ t: "rematch" }) : null;
    case "closed":
      return null;
  }
}

/** when the bot has something to do: 0 for at once, null for nothing */
export const botAt = (state: State, limits: Limits) => plan(state, limits)?.at ?? null;

/** what it does then */
export const botMove = (state: State, env: Env) => plan(state, env.limits)?.move(env) ?? null;

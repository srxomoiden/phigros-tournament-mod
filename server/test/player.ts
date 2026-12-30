// a player for the tests of the rooms, talking to the server as the mod does
import type { Settings } from "../src/rules.ts";
import { at, POOL } from "./help.ts";

export const RULES = { range: [140, 170], songs: 3, open: true, bot: false };

export async function open(url: string, rules: Partial<Settings> = {}): Promise<{ code: string; token: string }> {
  const answer = await fetch(`${url}/rooms`, { method: "POST", body: JSON.stringify({ ...RULES, ...rules }) });
  if (answer.status !== 201) throw new Error(`the room wasn't made: ${answer.status}`);
  return answer.json() as Promise<{ code: string; token: string }>;
}

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function until<T>(check: () => T | Promise<T>, what = "it", ms = 5000): Promise<NonNullable<T>> {
  for (const end = Date.now() + ms; ; await sleep(5)) {
    const found = await check();
    if (found) return found;
    if (Date.now() > end) throw new Error(`${what} never happened`);
  }
}

type Message = Record<string, any>;

export class Fake {
  state: Message = {};
  token = "";
  error = "";
  closed = false;
  scores: Message[] = [];
  heard = 0;
  #socket: WebSocket;
  #ping: ReturnType<typeof setInterval>;

  constructor(url: string, code: string, hello: Message = {}, quiet = false) {
    this.#socket = new WebSocket(`${url.replace("http", "ws")}/rooms/${code}/ws`);
    this.#socket.onopen = () => this.send({ t: "hello", v: 1, name: "Alice", number: 42, avatar: "a", rks: 15.5, ...hello });
    this.#socket.onmessage = ({ data }) => {
      if (data === "pong") return;
      this.heard++;
      const message = JSON.parse(data as string) as Message;
      if (message.t === "state") this.state = message;
      if (message.t === "welcome") this.token = message.token;
      if (message.t === "score") this.scores.push(message);
      if (message.t === "error") this.error = message.code;
    };
    this.#socket.onclose = () => {
      this.closed = true;
      clearInterval(this.#ping);
    };
    this.#ping = setInterval(() => quiet || this.raw("ping"), 80);
  }

  raw(text: string) {
    if (this.#socket.readyState === WebSocket.OPEN) this.#socket.send(text);
  }

  send(message: Message) {
    this.raw(JSON.stringify(message));
    return this;
  }

  until(check: (state: Message) => unknown, what = String(check), ms?: number) {
    return until(() => this.state.t && check(this.state), `${what} (${this.state.phase}, ${this.error || "no error"})`, ms);
  }

  /** the connection is lost */
  drop() {
    this.#socket.close();
  }

  get me() {
    return this.state.players[this.state.you - 1];
  }

  tell(charts = POOL) {
    return this.send({ t: "pool", range: this.state.range, charts });
  }
}

/** in the room, once it says so */
export async function join(url: string, code: string, token?: string, hello: Message = {}): Promise<Fake> {
  const fake = new Fake(url, code, { ...(token && { token }), ...hello });
  await until(() => fake.state.t || fake.error || fake.closed, "joining");
  return fake;
}

/** two players in a room of their own, with songs in common */
export async function pair(url: string, rules: Partial<Settings> = {}): Promise<[Fake, Fake, string]> {
  const { code, token } = await open(url, rules);
  const host = await join(url, code, token);
  const guest = await join(url, code, undefined, { name: "Bob", number: 7 });
  host.tell();
  guest.tell();
  await host.until((s) => s.charts > 0);
  return [host, guest, code];
}

export const ready = (...players: Fake[]) => players.forEach((p) => p.send({ t: "ready", ready: true }));

/** picks and bans, from the first card left on */
export async function choose(a: Fake, b: Fake) {
  await a.until((s) => s.phase === "choosing");
  for (let turn = 1; turn <= a.state.steps.length; turn++) {
    await Promise.all([a, b].map((p) => p.until((s) => s.turn === turn, `turn ${turn}`)));
    const who = a.state.steps[turn - 1].by === a.state.you ? a : b;
    who.send({ t: "choose", turn, card: a.state.cards.findIndex((c: Message) => c.state === "open") + 1 });
  }
  await Promise.all([a, b].map((p) => p.until((s) => s.phase === "ready")));
}

export async function start(a: Fake, b: Fake) {
  const { attempt } = a.state;
  ready(a, b);
  await Promise.all([a, b].map((p) => p.until((s) => s.phase === "playing" && s.attempt === attempt + 1)));
  for (const p of [a, b]) p.send({ t: "started", attempt: attempt + 1 });
  await Promise.all([a, b].map((p) => p.until((s) => s.status.every((x: string) => x === "playing"))));
}

export const result = (who: Fake, acc: number) => {
  const { zero: _, ...play } = at(acc);
  return who.send({ t: "result", attempt: who.state.attempt, play });
};

// a room: who's connected, the state and what comes to it. everything that changes the state goes through #step, which
// keeps it before telling anyone, so a room goes on where it was after the server starts again
import { DurableObject } from "cloudflare:workers";
import { BOT, botAt, botMove } from "./bot.ts";
import type { Env } from "./index.ts";
import { act, create, due, LIMITS, type Action, type Env as Now, type Limits, type Profile, type Seat, type Settings, type State } from "./rules.ts";
import { LONGEST, parse, PROTOCOL, view, type Score } from "./wire.ts";

const SILENCE = 25_000; // a phone says ping every 10 seconds
const ANNOUNCE = 600_000; // the list forgets rooms it hears nothing of
const NONSENSE = 5; // messages that aren't, before being shown out

/** what the list and the invite page say of a room */
export type Summary = {
  code: string;
  host: { name: string; number?: number; avatar: string };
  range: [number, number];
  songs: number;
  players: number;
  playing: boolean;
};

/** why a player is shown out: no such room, two in it already, another protocol, the seat taken from another place, nonsense */
type Refusal = "gone" | "full" | "version" | "elsewhere" | "bad";
/** kept with each socket, which outlives this object in memory. seat: null before the hello, and once shown out */
type Visitor = { seat: Seat | null; heard: number; nonsense: number };

const seatsOf = [0, 1] as const;

export function refuse(socket: WebSocket, code: Refusal) {
  socket.send(JSON.stringify({ t: "error", code }));
  socket.close(4000, code);
}

const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
const hashed = async (token: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))));

export class Match extends DurableObject<Env> {
  #state: State | null;
  /** the hashes of the players' tokens */
  #tokens: [string | null, string | null];
  #speed: number;
  #limits: Limits;
  #lobby: DurableObjectStub<import("./lobby.ts").Lobby>;
  #announced = { text: "", at: 0 };

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.#speed = Number(env.SPEED) || 1;
    this.#limits = Object.fromEntries(Object.entries(LIMITS).map(([name, ms]) => [name, ms / this.#speed])) as Limits;
    this.#lobby = env.LOBBY.getByName("lobby");
    this.#state = ctx.storage.kv.get<State>("state") ?? null;
    this.#tokens = ctx.storage.kv.get<[string | null, string | null]>("tokens") ?? [null, null];
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    this.#recount();
  }

  /** makes the room of this code. gives the host's token, null when there's one already */
  async open(settings: Settings): Promise<string | null> {
    if (this.#state) return null;
    const token = hex(crypto.getRandomValues(new Uint8Array(32))), hash = await hashed(token);
    if (this.#state) return null;
    this.#tokens = [hash, null];
    this.ctx.storage.kv.put("tokens", this.#tokens);
    this.#state = create(settings, Date.now());
    if (settings.bot) this.#state = act(this.#state, 1, { t: "join", player: BOT }, this.#now);
    this.#keep();
    return token;
  }

  summary(): Summary | null {
    const s = this.#state, host = s?.players[0];
    if (!s || !host) return null;
    return {
      code: s.code, host: { name: host.name, ...(host.number !== undefined && { number: host.number }), avatar: host.avatar },
      range: s.range, songs: s.songs, players: s.players.filter(Boolean).length, playing: s.phase !== "waiting",
    };
  }

  override async fetch(): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    if (this.#state) {
      this.ctx.acceptWebSocket(server);
      this.#remember(server, { seat: null, heard: Date.now(), nonsense: 0 });
      this.#wake();
    } else {
      server.accept();
      refuse(server, "gone");
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  // what players say ---------------------------------------------------------------------------------------------------

  override async webSocketMessage(socket: WebSocket, said: string | ArrayBuffer) {
    const visitor = this.#visitor(socket);
    visitor.heard = Date.now();
    const message = typeof said === "string" ? parse(said) : null;
    if (typeof said !== "string" || said.length > LONGEST) return this.#out(socket, "bad");
    if (!message) {
      if (++visitor.nonsense >= NONSENSE) return this.#out(socket, "bad");
      return this.#remember(socket, visitor);
    }
    this.#remember(socket, visitor);
    if (visitor.seat === null) {
      if (message.t !== "hello") return this.#out(socket, "bad");
      const { t: _, v, token, ...player } = message;
      if (v !== PROTOCOL) return this.#out(socket, "version");
      // what they say next waits for their seat
      return this.ctx.blockConcurrencyWhile(() => this.#welcome(socket, player, token));
    }
    if (message.t === "hello") return;
    if (message.t === "score") return this.#pass(visitor.seat, message);
    this.#step(visitor.seat, message);
    if (message.t === "leave") this.#forget(visitor.seat);
  }

  async #welcome(socket: WebSocket, player: Profile, token?: string) {
    const known = token ? this.#tokens.indexOf(await hashed(token)) : -1;
    const s = this.#state;
    if (!s || s.phase === "closed") return this.#out(socket, "gone");
    let seat = known as Seat;
    if (known < 0) {
      if (s.players[1] || s.phase !== "waiting") return this.#out(socket, "full");
      seat = 1;
      token = hex(crypto.getRandomValues(new Uint8Array(32)));
      this.#tokens[1] = await hashed(token);
      this.ctx.storage.kv.put("tokens", this.#tokens);
    }
    for (const other of this.#sockets(seat)) this.#out(other, "elsewhere");
    this.#remember(socket, { ...this.#visitor(socket), seat });
    this.#tell(socket, { t: "welcome", token });
    this.#step(seat, { t: "join", player });
  }

  /** a score goes to the other as it is. the bot's follows its opponent's a little under */
  #pass(seat: Seat, score: Score) {
    const s = this.#state;
    if (!s || s.phase !== "playing" || score.attempt !== s.attempt) return;
    if (s.bot) {
      const bots = { ...score, accuracy: Math.max(0, score.accuracy - 0.4), score: Math.floor(score.score * 0.99) };
      for (const socket of this.#sockets(seat)) this.#tell(socket, bots);
    } else for (const socket of this.#sockets((1 - seat) as Seat)) this.#tell(socket, score);
  }

  override async webSocketClose(socket: WebSocket) {
    this.#lost(socket);
  }

  override async webSocketError(socket: WebSocket) {
    this.#lost(socket);
  }

  #lost(socket: WebSocket) {
    const { seat } = this.#visitor(socket);
    if (seat === null) return;
    this.#remember(socket, { seat: null, heard: 0, nonsense: 0 });
    if (!this.#sockets(seat).length) this.#step(seat, { t: "here", here: false });
  }

  /** shows a socket out. its seat isn't left: another socket has it, or #lost says so */
  #out(socket: WebSocket, why: Refusal) {
    const { seat } = this.#visitor(socket);
    try {
      refuse(socket, why);
    } catch {} // it was closed already
    if (why === "elsewhere" || seat === null) this.#remember(socket, { seat: null, heard: 0, nonsense: 0 });
    else this.#lost(socket);
  }

  /** a player who left has no seat to come back to */
  #forget(seat: Seat) {
    if (!this.#state) return;
    this.#tokens[seat] = null;
    this.ctx.storage.kv.put("tokens", this.#tokens);
    for (const socket of this.#sockets(seat)) {
      this.#remember(socket, { seat: null, heard: 0, nonsense: 0 });
      socket.close(1000, "left");
    }
  }

  // the state ----------------------------------------------------------------------------------------------------------

  get #now(): Now {
    return { now: Date.now(), random: Math.random, limits: this.#limits };
  }

  #step(who: Seat | null, action: Action) {
    const before = this.#state;
    if (!before) return;
    this.#state = act(before, who, action, this.#now);
    if (action.t === "result") this.#compare(before, this.#state);
    this.#follow();
    if (this.#state !== before) this.#share();
    else this.#wake();
  }

  /** what time brought, and what the bot does */
  #follow() {
    for (let i = 0; i < 50 && this.#state; i++) {
      const s = this.#state, now = this.#now, limit = due(s, this.#limits), bot = s.bot ? botAt(s, this.#limits) : null;
      if (limit !== null && limit <= now.now) this.#state = act(s, null, { t: "time" }, now);
      else if (bot !== null && bot <= now.now) this.#state = act(s, 1, botMove(s, now)!, now);
      if (this.#state === s) return;
    }
  }

  /** keeps the state and tells it to both */
  #share() {
    const s = this.#state!;
    this.#keep();
    for (const seat of seatsOf) {
      const seen = view(s, seat, Date.now()) as { left?: number };
      if (seen.left !== undefined) seen.left = Math.round(seen.left * this.#speed); // on the clock of the rules
      for (const socket of this.#sockets(seat)) this.#tell(socket, seen);
    }
    if (s.phase === "waiting" && !s.players[1] && this.#tokens[1]) {
      this.#tokens[1] = null; // the guest was away for too long
      this.ctx.storage.kv.put("tokens", this.#tokens);
    }
    if (s.phase === "closed") this.#close();
  }

  #keep() {
    if (this.#state!.phase !== "closed") this.ctx.storage.kv.put("state", this.#state);
    this.#announce();
    this.#wake();
  }

  /** the room is over: nothing of it stays, its code is free again */
  #close() {
    this.#state = null;
    this.#tokens = [null, null];
    for (const socket of this.ctx.getWebSockets()) {
      this.#remember(socket, { seat: null, heard: 0, nonsense: 0 });
      socket.close(1000, "closed");
    }
    this.ctx.waitUntil(this.ctx.storage.deleteAll());
    this.ctx.waitUntil(this.ctx.storage.deleteAlarm());
  }

  /** charts of different versions of the game have different notes: worth knowing when a result is discussed */
  #compare(before: State, after: State) {
    const plays = after.rounds[before.round]?.plays;
    if (!plays?.[0] || !plays[1] || before === after) return;
    const [a, b] = plays.map((p) => p!.perfect + p!.good + p!.bad + p!.miss);
    const card = after.cards[after.rounds[before.round]!.card]!;
    if (a !== b) console.log(`${after.code}: ${card.id} ${card.level} has ${a} notes for one and ${b} for the other`);
  }

  /** the list of rooms hears of what it shows, and of a room still there from time to time */
  #announce() {
    const s = this.#state!;
    if (s.bot || !s.open) return;
    const summary = s.phase === "closed" || s.gone.includes(true) ? null : this.summary(), text = JSON.stringify(summary);
    if (text === this.#announced.text && Date.now() - this.#announced.at < ANNOUNCE) return;
    if (!summary && !this.#announced.text && s.phase !== "closed") return; // nobody came yet
    this.#announced = { text, at: Date.now() };
    this.ctx.waitUntil(this.#lobby.set(s.code, summary).catch((err) => console.log(`${s.code}: the list doesn't answer: ${err}`)));
  }

  // time ---------------------------------------------------------------------------------------------------------------

  /** has the alarm go off at the next thing to do: a limit of the rules, the bot, a socket silent for too long */
  #wake() {
    const s = this.#state;
    if (!s) return;
    const times = [due(s, this.#limits), s.bot ? botAt(s, this.#limits) : null,
      ...this.ctx.getWebSockets().map((socket) => (this.#gone(socket) ? null : this.#heard(socket) + SILENCE / this.#speed))];
    const next = Math.min(...times.filter((at) => at !== null));
    if (Number.isFinite(next)) this.ctx.waitUntil(this.ctx.storage.setAlarm(Math.max(Date.now(), next)));
  }

  override async alarm() {
    const before = this.#state;
    if (!before) return;
    for (const socket of this.ctx.getWebSockets()) {
      if (this.#gone(socket) || this.#heard(socket) + SILENCE / this.#speed > Date.now()) continue;
      const { seat } = this.#visitor(socket);
      this.#remember(socket, { seat: null, heard: 0, nonsense: 0 });
      socket.close(4000, "silent");
      if (seat !== null && !this.#sockets(seat).length) this.#state = act(this.#state!, seat, { t: "here", here: false }, this.#now);
    }
    this.#follow();
    if (this.#state !== before) this.#share();
    else {
      this.#announce();
      this.#wake();
    }
  }

  // the sockets --------------------------------------------------------------------------------------------------------

  /** a deploy drops every socket without a word: who the state thinks is here may not be */
  #recount() {
    const s = this.#state;
    if (!s) return;
    for (const seat of seatsOf) {
      if (s.players[seat]?.here && !(s.bot && seat === 1) && !this.#sockets(seat).length) {
        this.#state = act(this.#state!, seat, { t: "here", here: false }, this.#now);
      }
    }
    if (this.#state !== s) this.#share();
  }

  #visitor = (socket: WebSocket): Visitor => (socket.deserializeAttachment() as Visitor | null) ?? { seat: null, heard: 0, nonsense: 0 };
  #remember = (socket: WebSocket, visitor: Visitor) => socket.serializeAttachment(visitor);
  #sockets = (seat: Seat) => this.ctx.getWebSockets().filter((socket) => this.#visitor(socket).seat === seat);
  /** shown out, or lost: only its closing is left */
  #gone = (socket: WebSocket) => this.#visitor(socket).heard === 0;
  /** when something last came from it, pings included, which are answered without waking this object */
  #heard = (socket: WebSocket) => Math.max(this.#visitor(socket).heard, this.ctx.getWebSocketAutoResponseTimestamp(socket)?.getTime() ?? 0);

  #tell(socket: WebSocket, message: object) {
    try {
      socket.send(JSON.stringify(message));
    } catch {} // closing: its close event comes next
  }
}

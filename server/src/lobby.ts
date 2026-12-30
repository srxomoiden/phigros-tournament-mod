// the list of open rooms. each room tells it what changed (match.ts)
import { DurableObject } from "cloudflare:workers";
import type { Env } from "./index.ts";
import type { Summary } from "./match.ts";

const FORGET = 1_200_000; // a room not heard of for this long is gone, it says it's there every 10 minutes
const SHOWN = 200;

type Entry = { room: Summary; made: number; heard: number };

export class Lobby extends DurableObject<Env> {
  #rooms: Map<string, Entry>;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.#rooms = new Map(ctx.storage.kv.list<Entry>());
  }

  /** what a room is now, null once it closed */
  async set(code: string, room: Summary | null) {
    if (!room) return this.#drop(code);
    const entry = { room, made: this.#rooms.get(code)?.made ?? Date.now(), heard: Date.now() };
    this.#rooms.set(code, entry);
    this.ctx.storage.kv.put(code, entry);
  }

  /** those waiting for a player first, the newest first */
  async list(): Promise<Summary[]> {
    for (const [code, { heard }] of this.#rooms) if (Date.now() - heard > FORGET) this.#drop(code);
    const free = ({ playing, players }: Summary) => Number(!playing && players < 2);
    return [...this.#rooms.values()].sort((a, b) => free(b.room) - free(a.room) || b.made - a.made).slice(0, SHOWN).map(({ room }) => room);
  }

  #drop(code: string) {
    this.#rooms.delete(code);
    this.ctx.storage.kv.delete(code);
  }
}

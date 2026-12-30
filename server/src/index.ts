// the server of the 1v1 mod: what goes where. a room is a Match, the list of them is the Lobby
import type { Lobby } from "./lobby.ts";
import { refuse, type Match, type Summary } from "./match.ts";
import { FRONT, GONE, invite } from "./page.ts";
import { isRange, type Settings } from "./rules.ts";

export { Lobby } from "./lobby.ts";
export { Match } from "./match.ts";

export interface Env {
  SPEED: string;
  BOT: string;
  MATCH: DurableObjectNamespace<Match>;
  LOBBY: DurableObjectNamespace<Lobby>;
}

const LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // none that looks like another
const CODE = new RegExp(`^[${LETTERS}]{6}$`);

function html(body: string, status = 200) {
  return new Response(body, { status, headers: {
    "content-type": "text/html; charset=utf-8", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'",
  } });
}

// says back what it hears: the first test build checks sockets with it
function echo(request: Request) {
  if (request.headers.get("upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
  const { 0: client, 1: server } = new WebSocketPair();
  server.accept();
  server.addEventListener("message", (event) => server.send(event.data));
  return new Response(null, { status: 101, webSocket: client });
}

/** 6 letters, each as likely as the others */
function newCode() {
  let code = "";
  while (code.length < 6) {
    const [n] = crypto.getRandomValues(new Uint8Array(1));
    if (n! < 256 - (256 % LETTERS.length)) code += LETTERS[n! % LETTERS.length];
  }
  return code;
}

/** the settings a room is asked with, null for what isn't */
function settings(body: string, env: Env): Omit<Settings, "code"> | null {
  if (body.length > 1000) return null;
  try {
    const { range, songs, open, bot } = JSON.parse(body) ?? {};
    if (!Array.isArray(range) || range.length !== 2 || !isRange(range as [number, number]) || songs !== 3 && songs !== 5) return null;
    if (typeof open !== "boolean" || typeof bot !== "boolean" || bot && env.BOT !== "1") return null;
    return { range: [range[0], range[1]], songs, open, bot };
  } catch {
    return null;
  }
}

async function make(request: Request, env: Env) {
  const asked = settings(await request.text(), env);
  if (!asked) return Response.json({ error: "bad" }, { status: 400 });
  for (let i = 0; i < 5; i++) {
    const code = newCode(), token = await env.MATCH.getByName(code).open({ code, ...asked });
    if (token) return Response.json({ code, token }, { status: 201 });
  }
  return Response.json({ error: "full" }, { status: 503 });
}

export default {
  async fetch(request, env) {
    const [first = "", second = "", third, more] = new URL(request.url).pathname.slice(1).split("/");
    if (first === "" && !second) return html(FRONT);
    if (first === "echo" && !second) return echo(request);
    const code = second.toUpperCase(), room = CODE.test(code) ? env.MATCH.getByName(code) : null;
    if (first === "rooms" && !second) {
      if (request.method === "POST") return make(request, env);
      return Response.json({ rooms: await env.LOBBY.getByName("lobby").list() });
    }
    if (first === "rooms" && third === "ws" && more === undefined) {
      if (request.headers.get("upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
      if (room) return room.fetch(request);
      const { 0: client, 1: server } = new WebSocketPair();
      server.accept();
      refuse(server, "gone");
      return new Response(null, { status: 101, webSocket: client });
    }
    if ((first === "rooms" || first === "r") && third === undefined) {
      const summary = room && await room.summary() as Summary | null;
      if (first === "r") return summary ? html(invite(summary)) : html(GONE, 404);
      return summary ? Response.json(summary) : Response.json({ error: "gone" }, { status: 404 });
    }
    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;

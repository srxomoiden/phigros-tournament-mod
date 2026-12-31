// a stand-in for the game: it runs the mod's real Lua files with game.lua playing Phigros++, and connects what they ask
// of the network to a server on this machine
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LuaFactory } from "wasmoon";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const MOD = path.join(HERE, "../mod");
export const ALLOWED = JSON.parse(fs.readFileSync(path.join(HERE, "allowed.json"), "utf8"));
const GAME = fs.readFileSync(path.join(HERE, "game.lua"), "utf8");
const FRAME = 1 / 30;

const factory = new LuaFactory();

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** waits until check() is true, or fails with what it last saw. what can be a function, to say how things are by then */
export async function until(check, { timeout = 10_000, what = "it" } = {}) {
  const end = Date.now() + timeout;
  let last;
  for (;;) {
    try {
      if ((last = await check())) return last;
    } catch (err) {
      last = err;
    }
    if (Date.now() > end) throw new Error(`${typeof what === "function" ? what() : what} never happened (last: ${last})`);
    await sleep(15);
  }
}

/** songs that aren't the game's: Song.One.0 to Song.Forty.0, INs from 10.0 up by 0.2 and some ATs */
const NUMBERS = ("One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen " +
  "Seventeen Eighteen Nineteen Twenty TwentyOne TwentyTwo TwentyThree TwentyFour TwentyFive TwentySix TwentySeven " +
  "TwentyEight TwentyNine Thirty ThirtyOne ThirtyTwo ThirtyThree ThirtyFour ThirtyFive ThirtySix ThirtySeven " +
  "ThirtyEight ThirtyNine Forty").split(" ");
export const SONGS = NUMBERS.map((name, i) => ({
  id: `Song.${name}.0`,
  name: `Song ${name}`,
  composer: `Composer ${name}`,
  illustrator: `Illustrator ${name}`,
  charts: {
    EZ: { constant: 1 + i / 10 },
    IN: { constant: Math.round(100 + 2 * i) / 10 },
    ...(i >= 20 && { AT: { constant: Math.round(130 + i) / 10 } }),
  },
}));

// about as wide as the game's font, without counting what a phone draws in two
const roughly = (text, size) => [...text].reduce((sum, c) => sum + (c.codePointAt(0) > 0x2e7f ? 1 : /[A-Z0-9mw]/.test(c) ? 0.62
  : /[ .,:;'!|ijl]/.test(c) ? 0.28 : 0.52), 0) * size;

/**
 * @param host where the server is, as "127.0.0.1:8787"
 * @param locked charts the player doesn't have, as "Song.Two.0 IN"
 * @param clock "real" runs by itself, "manual" only with tick()
 * @param measure how wide a text is, from its size
 * @param respond what a server that isn't there would answer to a method and a path, in place of host
 * @param main what runs instead of the mod's init.lua, to try a part of it
 * @param pixels how high the phone's screen is
 * @param loading how many seconds a song takes to start
 * @param sound how the mod's sound goes: "ok", "bad" when it can't be read, "stuck" when it plays without moving
 * @param music how loud the menus' music is, false for none
 * @param listed whether the songs started are in the list that's open, which then isn't loaded again
 * @param reduced whether Phigros++ skips the game's loading screen, as its own setting does
 * @param broken the function of phigrospp.ui that fails, gone the class or function of Unity that isn't there
 * @param videos { clips, players, scenes } of the game in memory, cut the class this version of the game hasn't
 * @param slides whether the mod's screens slide in as they open, as on a phone
 * @param clip how the mod's video goes: "ready", "never" when it doesn't play, "bad" when it can't be made, "none" when its picture can't either
 * @param speed how much faster than the wall's the game's clock goes, as the server's SPEED
 */
export async function boot({ host = "127.0.0.1:9", tag = "Alice#0042", rks = 15.5, avatar = "", songs = SONGS, locked = [],
  clock = "manual", speed = 1, width = 1920, files = {}, settings = {}, notes = 1000, mod = MOD, main,
  scene = "ChapterSelector", records = [], pixels = 1080, loading = 2, measure = roughly, respond, sound = "ok",
  music = 0.8, reduced = false, broken, gone, videos, cut, listed = false, slides = false, clip = "ready" } = {}) {
  const lua = await factory.createEngine();
  const granted = {};
  for (const each of JSON.parse(fs.readFileSync(path.join(mod, "mod.json"), "utf8")).permissions.network.hosts) {
    // permissions.lua: a name, neither an address nor a url
    if (!/^[a-z\d.-]+\.[a-z][a-z\d-]+$/.test(each)) throw new Error(`mod.json names an unusable host: ${each}`);
    granted[each] = true;
  }
  const sockets = new Map();
  const sent = [], requests = [];
  let kept; // the files as the game closed
  let closed = false;
  let timer;

  const local = (url) => {
    const at = new URL(url);
    return `${at.protocol === "wss:" ? "ws" : "http"}://${host}${at.pathname}${at.search}`;
  };
  const call = (name, args = {}) => {
    if (closed) throw new Error("this game is closed");
    return JSON.parse(CALL(name, JSON.stringify(args)));
  };

  lua.global.set("HOST", {
    width: () => width,
    icon: (name) => ALLOWED.icons.includes(name),
    measure,
    file: (name) => {
      if (main && name === "init.lua") return main;
      const at = path.join(mod, name);
      return fs.existsSync(at) ? fs.readFileSync(at, "utf8") : undefined;
    },
    request(id, method, url, body) {
      requests.push(`${method} ${url}`);
      const said = (status, text) => closed || call("answered", { id, status, body: text });
      if (respond) return void setTimeout(() => said(200, JSON.stringify(respond(method, new URL(url).pathname))));
      fetch(local(url), { method, body: body || undefined, headers: body ? { "content-type": "application/json" } : {} })
        .then(async (r) => [r.status, await r.text()]) // which may be cut short
        .then(([status, text]) => said(status, text), () => said(0, ""));
    },
    connect(id, url) {
      const socket = new WebSocket(local(url));
      const heard = (what, text) => closed || call("heard", { id, what, text });
      sockets.set(id, socket);
      socket.addEventListener("open", () => heard("open"));
      socket.addEventListener("message", ({ data }) => heard("message", data));
      socket.addEventListener("close", () => {
        if (sockets.delete(id)) heard("close");
      });
      socket.addEventListener("error", () => {});
    },
    send(id, text) {
      const socket = sockets.get(id);
      if (socket?.readyState !== WebSocket.OPEN) return;
      sent.push(text);
      socket.send(text);
    },
    hang(id) {
      const socket = sockets.get(id);
      sockets.delete(id);
      socket?.close();
    },
  });
  await lua.doString(GAME);
  const CALL = lua.global.get("CALL");

  const state = () => call("state");
  const game = {
    host,
    emit: (event, ...args) => (event === "scene" ? call("scene", { name: args[0] }) : call("emit", { event, args })),
    tick(seconds = FRAME) {
      for (let left = seconds; left > 1e-9; left -= FRAME * speed) call("frame", { seconds: Math.min(left, FRAME * speed) });
    },
    lua: (code) => call("lua", { code }).value,
    tap: (label, nth) => call("tap", { label, nth }),
    /** a finger at a place, from the bottom left */
    touch: (x, y) => call("touch", { x, y }),
    type: (hint, text) => call("type", { hint, text }),
    texts: () => call("texts"),
    /** every piece on screen with where it is, for render.mjs */
    scan: () => call("scan"),
    width,
    measure,
    /** the popup open, nothing for none */
    get popup() { return call("popup"); },
    answer: (yes, text) => call("answer", { yes, text }),
    /** what the player does in a song */
    score: (stats) => call("stats", stats),
    finish: (stats) => {
      if (stats) call("stats", stats);
      call("finish");
    },
    setting: (label, value) => call("setting", { label, value }),
    unlock: (chart) => call("unlock", { chart }),
    button: (label) => call("button", { label }),
    /** the connections drop, as when the phone loses its network */
    drop() {
      for (const [id, socket] of [...sockets]) {
        sockets.delete(id);
        call("heard", { id, what: "close" });
        socket.close();
      }
    },
    /** what the mod sent over its connections */
    sent,
    /** what it asked for, as "GET https://..." */
    requests,
    /** as if the last connection said this */
    hear: (text) => call("heard", { id: Math.max(...sockets.keys()), what: "message", text }),
    /** the phone's clock goes on while the game stands still, as when the app is hidden */
    sleep: (seconds) => call("sleep", { seconds }),
    /** the errors so far were meant to be */
    forgive: () => call("forgive"),
    /** how many pieces were ever put on screen */
    get made() { return state().made; },
    /** what can be heard, with the menus' music */
    get sounds() { return state().sounds; },
    /** the sounds played over others, each { name, loud, at = the game's second } */
    get heard() { return state().heard; },
    /** the sound files read so far */
    get decoded() { return state().decoded; },
    get toasts() { return state().toasts; },
    get played() { return state().played; },
    get shared() { return state().shared; },
    get errors() { return state().errors; },
    get logs() { return state().logs; },
    get files() { return closed ? kept : state().files; },
    get scene() { return state().scene; },
    get song() { return state().song; },
    get pausing() { return state().pausing; },
    get clock() { return state().clock; },
    /** ends the game, and fails when the mod had an error in it */
    close() {
      if (closed) return;
      const { errors, logs, files } = state();
      kept = files;
      errors.push(...logs.filter((line) => line.startsWith("1v1 failed"))); // those the mod caught itself
      clearInterval(timer);
      closed = true;
      for (const socket of sockets.values()) socket.close();
      lua.global.close();
      if (errors.length) throw new Error(`the mod failed:\n${errors.join("\n")}`);
    },
  };

  call("start", { allowed: ALLOWED, options: { slides, clip, sound, music, listed, reduced, broken, gone, videos, cut, granted, tag, rks, avatar, songs, records, pixels, loading, files, settings, notes, epoch: Date.now() / 1000,
    locked: Object.fromEntries(locked.map((each) => [each, true])) } });
  call("scene", { name: scene });
  if (clock === "real") {
    let last = performance.now();
    timer = setInterval(() => {
      const time = performance.now();
      call("frame", { seconds: ((time - last) / 1000) * speed });
      last = time;
    }, 1000 * FRAME / 2);
  }
  return game;
}

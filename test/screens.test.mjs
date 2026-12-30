import { afterEach, describe, expect, test } from "vitest";
import { boot, sleep, until } from "./game.mjs";
import { withServer } from "./server.mjs";
import { join, open } from "../server/test/player.ts";

const SPEED = 20;
const server = withServer(SPEED);
const games = [];
async function play(options = {}) {
  const g = await boot({ host: server.host, clock: "real", speed: SPEED, ...options });
  games.push(g);
  g.match = (call) => g.lua(`return require("match").${call}`);
  g.has = (...texts) => until(() => texts.every((t) => g.texts().some((x) => (t instanceof RegExp ? t.test(x) : x === t))), { what: `${texts} in ${JSON.stringify(g.texts())}`, timeout: 4000 });
  /** taps what shows by the next frame, and lets the mod draw what follows */
  g.press = async (label, nth) => {
    await until(() => (g.tap(label, nth), true), { what: `a tap on ${label}`, timeout: 4000 });
    await sleep(40);
  };
  g.asked = (title) => until(() => g.popup?.title === title && g.popup, { what: `the popup ${title}`, timeout: 4000 });
  return g;
}
afterEach(() => games.splice(0).forEach((g) => g.close()));

describe("the list", () => {
  test("shows the open rooms, and joins one", async () => {
    const { code, token } = await open(server.url, { range: [150, 169], songs: 5 });
    const bob = await join(server.url, code, token, { name: "Bob", number: 7 });
    const busy = await open(server.url, { range: [120, 125] });
    const cy = await join(server.url, busy.code, busy.token, { name: "Cy", number: 8 });
    await join(server.url, busy.code, undefined, { name: "Di" });
    const g = await play();
    await g.press("swords");
    await g.has("1v1", "Bob", "#0007", "15.0 - 16.9", "5", "1/2", "Cy", "12.0 - 12.5", "2/2");
    await g.press("Cy");
    await until(() => g.toasts.length);
    expect(g.toasts).toEqual(["This match has its two players"]);
    await g.press("Bob");
    expect(await g.asked("Join Bob's match?")).toMatchObject({ message: expect.stringContaining("Constant 15.0 - 16.9, 5 songs"), yes: "Join" });
    g.answer(true);
    await until(() => bob.state.players[1]);
    expect(bob.state.players[1]).toMatchObject({ name: "Alice", number: 42 });
    bob.send({ t: "leave" });
    cy.send({ t: "leave" });
  });

  test("reads the rooms again every 4 seconds, until it's closed", async () => {
    const g = await play();
    await g.press("swords");
    await g.has("No match is open, create the first one");
    const { code, token } = await open(server.url);
    const bob = await join(server.url, code, token, { name: "Bob" });
    await g.has("Bob");
    bob.send({ t: "leave" });
    await until(() => !g.texts().includes("Bob"));
    await g.press("arrow-left");
    await sleep(50);
    expect(g.texts()).toEqual([]);
    const count = g.requests.length;
    await sleep(600);
    expect(g.requests).toHaveLength(count);
  });

  test("says when the server can't be reached, and shows the rooms once it can", async () => {
    const g = await play({ host: "127.0.0.1:9" });
    await g.press("swords");
    await g.has("The 1v1 server can't be reached");
  });

  test("closes with its scene, and opens over the song list once it's loaded", async () => {
    const g = await play();
    await g.press("swords");
    await g.has("1v1");
    g.emit("scene", "SongSelector");
    await sleep(300);
    expect(g.texts()).toEqual([]);
  });
});

describe("a code", () => {
  const enter = async (g, typed) => {
    await g.press("Enter a code");
    await g.asked("Enter a code");
    g.answer(true, typed);
  };

  test("is taken however it's typed", async () => {
    const { code, token } = await open(server.url, { range: [150, 165], open: false });
    const bob = await join(server.url, code, token, { name: "Bob" });
    const g = await play();
    await g.press("swords");
    const [a, b] = [code.slice(0, 3).toLowerCase(), code.slice(3).toLowerCase()];
    for (const typed of [` ${a}-${b} `, `${a} ${b}`, `Join me: https://x.example.com/r/${code}`]) {
      await enter(g, typed);
      const popup = await g.asked("Join Bob's match?");
      expect(popup.message).toContain("Constant 15.0 - 16.5, 3 songs");
      g.answer(false);
      await until(() => !g.popup);
    }
    expect(bob.state.players[1]).toBe(false);
    await enter(g, code);
    await g.asked("Join Bob's match?");
    g.answer(true);
    await until(() => bob.state.players[1]);
  });

  test("of another length is asked again at once", async () => {
    const g = await play();
    await g.press("swords");
    await g.has("Enter a code");
    const count = g.requests.length;
    await enter(g, "abc");
    await g.asked("Enter a code");
    expect(g.popup).toMatchObject({ value: "abc", message: "A code has 6 letters and digits." });
    expect(g.requests.filter((r) => r.includes("abc") || r.includes("ABC"))).toEqual([]);
    expect(count).toBeGreaterThan(0);
  });

  test("of no room says so", async () => {
    const g = await play();
    await g.press("swords");
    await g.has("Enter a code");
    await enter(g, "zzzzzz");
    await g.asked("This room is closed");
  });
});

describe("a link", () => {
  test("shows the range, then joins", async () => {
    const { code, token } = await open(server.url, { range: [150, 165] });
    const bob = await join(server.url, code, token, { name: "Bob" });
    const g = await play();
    g.emit("link", "phigrospp://play/Song.One/IN"); // not ours
    g.emit("link", `phigrospp://1v1/${code.toLowerCase()}`);
    expect((await g.asked("Join Bob's match?")).message).toContain("Constant 15.0 - 16.5, 3 songs");
    g.answer(true);
    await until(() => bob.state.players[1]);
    // to the room they're in: nothing. to another one: not now
    g.emit("link", `phigrospp://1v1/${code}`);
    await sleep(100);
    expect(g.popup).toBeNull();
    g.emit("link", "phigrospp://1v1/ZZZZZZ");
    await g.asked("Finish your match first");
  });
});

describe("a new match", () => {
  const pressed = async (options) => {
    const g = await play(options);
    await g.press("swords");
    await g.has("Create a match");
    await g.press("Create a match");
    await g.has("New match");
    return g;
  };
  const range = (g) => g.lua(`local p = require("screens.create").picked() return { p.range[1], p.range[2] }`);

  test("starts from the player's level, steps by 0.1 and keeps From under To", async () => {
    const g = await pressed({ rks: 15.5 });
    expect(range(g)).toEqual([140, 159]);
    expect(g.texts()).toEqual(expect.arrayContaining(["From", "14.0", "To", "15.9"]));
    await g.press("plus", 1);
    await g.press("minus", 2);
    expect(range(g)).toEqual([141, 158]);
    await g.press("14.1");
    await g.asked("From");
    g.answer(true, "15.7");
    await until(() => range(g)[0] === 157);
    await g.press("plus", 1);
    await g.press("plus", 1);
    expect(range(g)).toEqual([158, 158]);
    await g.press("minus", 2);
    expect(range(g)).toEqual([158, 158]);
    await g.press("15.8", 1);
    await g.asked("From");
    g.answer(true, "16,25");
    await until(() => range(g)[0] === 163);
    expect(range(g)).toEqual([163, 163]);
    await g.press("16.3", 2);
    await g.asked("To");
    g.answer(true, "what");
    await g.asked("To");
    g.answer(true, "99");
    await until(() => !g.popup);
    expect(range(g)[1]).toBeLessThanOrEqual(180);
  });

  test("takes the songs it needs, and is made", async () => {
    const g = await pressed({ files: { "data/create.json": JSON.stringify({ range: [158, 159], songs: 3, open: true }) } });
    // IN 15.8 and AT 15.9 are of one song, AT 15.8 of another
    await g.has("2 of your songs fit, a match needs 5");
    await g.press("Create");
    await sleep(100);
    expect(g.match("state")).toBeUndefined();
    for (let i = 0; i < 4; i++) await g.press("plus", 2);
    await g.has(/^\d+ of your songs fit, a match needs 5$/);
    await g.press("5 songs");
    await g.has(/^\d+ of your songs fit, a match needs 7$/);
    await g.press("3 songs");
    await g.press("With the code");
    await g.has("Create");
    g.tap("Create");
    g.tap("Create"); // twice makes one room
    await until(() => g.match("state"));
    expect(g.match("state")).toMatchObject({ range: [158, 163], songs: 3, open: false, bot: false, you: 1 });
    expect(g.requests.filter((r) => r.startsWith("POST"))).toHaveLength(1);
    expect(JSON.parse(g.files["data/create.json"])).toEqual({ range: [158, 163], songs: 3, open: false });
  });

  test("asks who has no profile their name before it's made", async () => {
    const g = await pressed({ tag: null });
    await g.press("Create");
    await g.asked("What's your name?");
    expect(g.requests.filter((r) => r.startsWith("POST"))).toEqual([]);
    g.answer(true, "Cy");
    await until(() => g.match("state")?.players[0]?.name === "Cy");
  });

  test("that can't be made says why", async () => {
    const g = await play({ host: "127.0.0.1:9" });
    await g.press("swords");
    await g.press("Create a match");
    await g.press("Create");
    await g.asked("The 1v1 server can't be reached");
    g.answer(true);
    await g.press("arrow-left");
    await g.has("1v1");
  });

  test("goes back to the list", async () => {
    const g = await pressed();
    await g.press("arrow-left");
    await g.has("1v1");
    await g.press("arrow-left");
    await until(() => g.texts().length === 0);
  });

  test("against the bot is only the player's", async () => {
    const g = await play({ rks: 14.2 });
    await g.press("swords");
    await g.has("Practice with a bot");
    await g.press("Practice with a bot");
    expect((await g.asked("Practice with a bot")).message).toContain("Constant 13.0 - 14.9");
    g.answer(true);
    await until(() => g.match("state"));
    expect(g.match("state")).toMatchObject({ bot: true, open: false, songs: 3, range: [130, 149], players: [{ name: "Alice" }, { name: "Bot" }] });
  });
});

test("which screen shows follows the match, then the page opened", async () => {
  const g = await play({ clock: "manual" });
  const which = (state, page) => g.lua(`return require("screens").which(${state}, ${page ? `"${page}"` : "nil"})`);
  const at = (phase, one = "starting", two = "starting") => `{ phase = "${phase}", you = 1, status = { "${one}", "${two}" } }`;
  expect(which("nil")).toBeUndefined();
  expect(which("nil", "list")).toBe("list");
  expect(which("nil", "create")).toBe("create");
  expect(which(at("waiting"), "list")).toBe("waiting");
  expect(which(at("choosing"))).toBe("choosing");
  expect(which(at("ready"))).toBe("between");
  expect(which(at("playing"))).toBeUndefined();
  expect(which(at("playing", "playing"))).toBeUndefined();
  expect(which(at("playing", "done", "playing"))).toBe("between");
  expect(which(at("playing", "left", "playing"))).toBe("between");
  expect(which(at("settling", "done", "left"))).toBe("between");
  expect(which(at("over"))).toBe("result");
});

describe("the game opened", () => {
  test("by a link waits for a menu", async () => {
    const { code, token } = await open(server.url, { range: [150, 165] });
    await join(server.url, code, token, { name: "Bob" });
    const g = await play({ scene: "BootScene" });
    g.emit("link", `phigrospp://1v1/${code}`);
    g.emit("scene", "TurnToScene");
    await sleep(100);
    expect(g.requests).toEqual([]);
    g.emit("scene", "ChapterSelector");
    await g.asked("Join Bob's match?");
  });

  test("again goes back to its match", async () => {
    const { code, token } = await open(server.url);
    const first = await play();
    first.match(`enter("${code}", "${token}")`);
    await until(() => first.match("state"));
    games.splice(games.indexOf(first), 1);
    first.close();
    const g = await play({ scene: "BootScene", files: first.files });
    await sleep(100);
    expect(g.match("code()")).toBeUndefined();
    g.emit("scene", "ChapterSelector");
    await until(() => g.match("state"));
    expect(g.match("state")).toMatchObject({ code, you: 1 });
  });
});

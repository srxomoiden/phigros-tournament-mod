import { once } from "node:events";
import net from "node:net";
import { describe, expect, test } from "vitest";
import { CHARTS, play, room, sent, server, session, SPEED } from "./duel.mjs";
import { sleep, until } from "./game.mjs";
import { join, open, ready as pressReady } from "../server/test/player.ts";

describe("a room", () => {
  test("gets the charts of its range, again when it changes", async () => {
    const { g, bob, code } = await room();
    expect(g.state).toMatchObject({ code, you: 1, players: [{ name: "Alice", number: 42, rks: 15.5 }, { name: "Bob" }] });
    const [pool] = sent(g, "pool");
    expect(pool.range).toEqual([140, 170]);
    expect(pool.charts.every((c) => c.constant >= 140 && c.constant <= 170)).toBe(true);
    expect(pool.charts).toHaveLength(CHARTS.filter((c) => c.constant >= 140 && c.constant <= 170).length);
    g.match("range(150, 160)");
    await until(() => sent(g, "pool").length === 2);
    expect(sent(g, "pool")[1].range).toEqual([150, 160]);
    bob.until((s) => s.range[0] === 150).then(() => bob.tell(CHARTS));
    await g.see((s) => s.range[1] === 160 && s.charts > 0);
  });

  test("without a chart in range still says so", async () => {
    const { code, token } = await open(server.url, { range: [100, 101] });
    const g = await play({ locked: ["Song.One.0 IN"] });
    g.match(`enter("${code}", "${token}")`);
    await g.see((s) => s.players[0].told);
    expect(sent(g, "pool")[0].charts).toEqual([]);
  });

  test("is left for good", async () => {
    const { g, bob } = await room();
    expect(session(g)).toMatchObject({ code: g.state.code });
    g.match("leave()");
    expect(g.state).toBeUndefined();
    expect(session(g)).toBeUndefined();
    await until(() => bob.state.phase === "closed");
    expect(g.popup).toBeNull();
  });

  test("its host closed says so to the guest", async () => {
    const { code, token } = await open(server.url);
    const bob = await join(server.url, code, token, { name: "Bob" });
    const g = await play();
    g.match(`enter("${code}")`);
    await g.see((s) => s.you === 2);
    bob.send({ t: "leave" });
    await until(() => g.popup);
    expect(g.popup).toMatchObject({ title: "This room is closed", yes: "OK", no: false });
    expect([g.state, session(g)]).toEqual([undefined, undefined]);
  });

  test.each([
    ["gone", "This room is closed"], ["full", "This room is full"], ["version", "The 1v1 mod needs an update"],
  ])("refusing with %s says why", async (why, title) => {
    const { code, token } = await open(server.url);
    if (why === "full") await Promise.all([join(server.url, code, token), join(server.url, code)]);
    const g = await play();
    if (why === "version") g.lua(`require("config").protocol = 99`);
    g.match(why === "gone" ? `enter("ZZZZZZ")` : `enter("${code}")`);
    await until(() => g.popup);
    expect(g.popup).toMatchObject({ title, no: false });
    expect([g.state, session(g), g.match("entering")]).toEqual([undefined, undefined, undefined]);
  });

  test("taken from another phone says so, and stops", async () => {
    const { g, code } = await room();
    await join(server.url, code, session(g).token);
    await until(() => g.popup);
    expect(g.popup.title).toBe("You joined from another device");
    expect([g.state, session(g)]).toEqual([undefined, undefined]);
  });

  test("can't be reached: says so after a few tries", async () => {
    const g = await play({ host: "127.0.0.1:9" });
    g.match(`enter("ZZZZZZ")`);
    expect(g.match("entering")).toBe("ZZZZZZ");
    await until(() => g.popup);
    expect(g.popup.title).toBe("The 1v1 server can't be reached");
    expect(g.match("entering")).toBeUndefined();
  });

  test("of a server that never answers is given up too", async () => {
    const mute = net.createServer(() => {}).listen(0, "127.0.0.1");
    await once(mute, "listening");
    const g = await play({ host: `127.0.0.1:${mute.address().port}` });
    const since = Date.now();
    g.match(`enter("ZZZZZZ")`);
    await until(() => g.popup);
    expect(g.popup.title).toBe("The 1v1 server can't be reached");
    expect((Date.now() - since) / 1000 * SPEED).toBeLessThan(35);
    mute.close();
  });

  test("whose answer is cut short can't be reached either", async () => {
    const torn = net.createServer((socket) => {
      socket.on("error", () => {});
      socket.once("data", () => socket.write("HTTP/1.1 200 OK\r\nContent-Length: 100\r\n\r\n{", () => socket.destroy()));
    }).listen(0, "127.0.0.1");
    await once(torn, "listening");
    const g = await play({ host: `127.0.0.1:${torn.address().port}` });
    g.lua(`local net = require("net") net.told = { answers = 0 }
      net.room("ZZZZZZ", function(room, why) net.told = { answers = net.told.answers + 1, room = room or false, why = why } end)`);
    await until(() => g.lua(`return require("net").told.answers > 0`), { what: "the answer" });
    expect(g.lua(`return require("net").told`)).toEqual({ answers: 1, room: false, why: "The 1v1 server can't be reached" });
    torn.close();
  });

  test("isn't entered from a room of the game's own multiplayer", async () => {
    const { code } = await open(server.url);
    const g = await play();
    g.emit("room", { id: "ABCD" });
    g.match(`enter("${code}")`);
    await until(() => g.popup);
    expect(g.popup.title).toBe("Leave your room first");
    g.answer(true);
    expect(g.match("entering")).toBeUndefined();
    g.emit("room", null);
    g.match(`enter("${code}")`);
    await g.see((s) => s.you === 2);
  });

  test("asks who has no profile their name first", async () => {
    const { code } = await open(server.url);
    const g = await play({ tag: null });
    g.match(`enter("${code}")`);
    await until(() => g.popup);
    expect(g.popup.title).toBe("What's your name?");
    g.answer(true, "Cy");
    await g.see((s) => s.players[1]?.name === "Cy");
    expect(g.state.players[1].number).toBeUndefined();
  });
});

describe("choosing", () => {
  test("says one choice a turn, however often it's tapped", async () => {
    const { g, bob } = await room();
    g.match("ready(true)");
    pressReady(bob);
    await g.see((s) => s.phase === "choosing");
    if (g.state.steps[0].by === 2) {
      bob.send({ t: "choose", turn: 1, card: 1 });
      await g.see((s) => s.turn === 2);
    }
    const { turn } = g.state;
    g.match("choose(3)");
    g.match("choose(4)");
    await g.see((s) => s.turn === turn + 1);
    expect(sent(g, "choose")).toEqual([{ t: "choose", turn, card: 3 }]);
    expect(g.state.cards[2].by).toBe(1);
  });

  test("counts the time left by the game's clock", async () => {
    const { g, bob } = await room();
    expect(g.match("left()")).toBeUndefined();
    g.match("ready(true)");
    pressReady(bob);
    await g.see((s) => s.phase === "choosing");
    const before = g.match("left()");
    expect(before).toBeGreaterThan(20_000);
    expect(before).toBeLessThanOrEqual(30_000);
    await sleep(200); // 4 seconds of the game's
    expect(before - g.match("left()")).toBeGreaterThan(3000);
    expect(before - g.match("left()")).toBeLessThan(8000);
  });
});

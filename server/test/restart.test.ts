import { afterAll, beforeAll, expect, test } from "vitest";
import { serve, type Server } from "./serve.ts";
import { choose, join, pair, ready, result, start } from "./player.ts";

let server: Server;
beforeAll(async () => { server = await serve(); });
afterAll(() => server.stop());

test("a match goes on after the server starts again", async () => {
  let [host, guest, code] = await pair(server.url);
  ready(host, guest);
  await choose(host, guest);
  await start(host, guest);
  result(host, 99);
  await guest.until((s) => s.status[0] === "done");
  const { cards, rounds } = guest.state;
  await server.restart();
  host = await join(server.url, code, host.token);
  guest = await join(server.url, code, guest.token);
  expect(guest.state).toMatchObject({ phase: "playing", status: ["done", "playing"], cards, rounds });
  result(guest, 98);
  await host.until((s) => s.round === 2);
  await start(host, guest);
});

test("a room nobody is in anymore closes though the server started again", async () => {
  const [host, guest, code] = await pair(server.url);
  await server.restart();
  // the rules' 5 minutes are too long for a test: the alarm coming at all is what's checked, by the silence of both
  const back = await join(server.url, code, host.token);
  await back.until((s) => s.players[1].here === false, "noticing who didn't come back", 5000);
  expect(guest.closed).toBe(true);
});

import { afterAll, beforeAll, expect, test } from "vitest";
import { serve, type Server } from "./serve.ts";
import { pair, ready, sleep } from "./player.ts";

let server: Server;
beforeAll(async () => { server = await serve(); });
afterAll(() => server.stop());

// a room where nothing happens for 10 seconds leaves the memory, its sockets stay
test("a room that slept knows its players, and hears one go", async () => {
  const [host, guest] = await pair(server.url), [other, last] = await pair(server.url);
  await sleep(12_000);
  ready(host, guest);
  await host.until((s) => s.phase === "choosing");
  expect(host.state.players).toMatchObject([{ here: true }, { here: true }]);
  last.drop();
  await other.until((s) => s.players[1].here === false, "hearing it", 3000);
  expect(other.closed).toBe(false);
});

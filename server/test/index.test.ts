import { afterAll, beforeAll, expect, test } from "vitest";
import { serve, type Server } from "./serve.ts";

let server: Server;
beforeAll(async () => { server = await serve(); });
afterAll(() => server.stop());

test("the front page answers", async () => {
  const answer = await fetch(server.url + "/");
  expect(answer.status).toBe(200);
  expect(answer.headers.get("content-type")).toContain("text/html");
  expect(await answer.text()).toContain("1v1 server is running");
});

test("an unknown path is a 404", async () => {
  for (const path of ["/x", "/echo", "/rooms/ABCDEF/x"]) expect((await fetch(server.url + path)).status, path).toBe(404);
});

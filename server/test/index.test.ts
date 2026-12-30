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

test("the echo socket answers", async () => {
  const socket = new WebSocket(server.url.replace("http", "ws") + "/echo");
  const said = await new Promise((resolve, reject) => {
    socket.onopen = () => socket.send("hi");
    socket.onmessage = (event) => resolve(event.data);
    socket.onerror = () => reject(new Error("the socket failed"));
  });
  expect(said).toBe("hi");
  socket.close();
});

test("an unknown path is a 404", async () => {
  expect((await fetch(server.url + "/x")).status).toBe(404);
});

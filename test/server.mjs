// the real server for a test file: SPEED makes its time limits shorter
import { afterAll, beforeAll } from "vitest";
import { serve } from "../server/test/serve.ts";

export function withServer(speed = 1) {
  const server = { url: "", host: "", speed };
  let running;
  beforeAll(async () => {
    running = await serve(speed);
    server.url = running.url;
    server.host = new URL(running.url).host;
    server.restart = running.restart;
  });
  afterAll(() => running?.stop());
  return server;
}

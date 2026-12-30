// runs the real worker on this machine, each on a free port with storage of its own
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

export type Server = { url: string; stop(): Promise<void>; restart(): Promise<void> };

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer().once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

/** speed divides every time limit of the server */
export async function serve(speed = 1): Promise<Server> {
  const dir = mkdtempSync(join(tmpdir(), "phigros-1v1-"));
  const port = await freePort();
  const inspector = await freePort();

  async function start() {
    const child = spawn(process.execPath, [
      join(ROOT, "node_modules/wrangler/bin/wrangler.js"), "dev", "--ip", "127.0.0.1", "--port", String(port),
      "--inspector-port", String(inspector), "--persist-to", dir, "--var", `SPEED:${speed}`, "--show-interactive-dev-session=false",
    ], { cwd: ROOT, detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" } });
    let said = "";
    child.stdout.on("data", (data) => (said += data));
    child.stderr.on("data", (data) => (said += data));
    const gone = new Promise<void>((resolve) => child.once("exit", () => resolve()));
    for (let i = 0; ; i++) {
      if (child.exitCode !== null || i > 300) throw new Error(`the worker didn't start:\n${said}`);
      if (/Ready on/.test(said)) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (process.env.SERVER_LOG) child.stdout.pipe(process.stderr);
    return async () => {
      if (child.exitCode === null) process.kill(-child.pid!, "SIGTERM"); // the process group: wrangler and its workerd
      await gone;
    };
  }

  let halt = await start();
  return {
    url: `http://127.0.0.1:${port}`,
    async restart() {
      await halt();
      halt = await start();
    },
    async stop() {
      await halt();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

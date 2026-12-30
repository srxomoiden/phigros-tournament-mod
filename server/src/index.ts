// the server of the 1v1 mod: what goes where. the rooms are Durable Objects

const PAGE = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Phigros 1v1</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-content: center; background: #0b0b0c; color: #fff;
    font: 18px/1.5 system-ui, sans-serif; text-align: center; padding: 24px; box-sizing: border-box }
</style>
<p>The 1v1 server is running.</p>
</html>
`;

export interface Env {
  SPEED: string;
  BOT: string;
}

function html(body: string, status = 200) {
  return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8" } });
}

// says back what it hears: the first test build checks sockets with it
function echo(request: Request) {
  if (request.headers.get("upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
  const { 0: client, 1: server } = new WebSocketPair();
  server.accept();
  server.addEventListener("message", (event) => server.send(event.data));
  return new Response(null, { status: 101, webSocket: client });
}

export default {
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === "/") return html(PAGE);
    if (pathname === "/echo") return echo(request);
    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;

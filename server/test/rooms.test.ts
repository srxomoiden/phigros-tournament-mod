import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { serve, type Server } from "./serve.ts";
import { choose, Fake, join, open, pair, ready, result, RULES, sleep, start, until } from "./player.ts";

const SPEED = 20; // 30 seconds are 1.5
let server: Server;
beforeAll(async () => { server = await serve(SPEED); });
afterAll(() => server.stop());

const rooms = async () => ((await (await fetch(`${server.url}/rooms`)).json()) as { rooms: Record<string, any>[] }).rooms;
const listed = async (code: string) => (await rooms()).find((r) => r.code === code);

describe("a match", () => {
  test.each([3, 5] as const)("of %i songs is played by two through the server", async (songs) => {
    const [host, guest] = await pair(server.url, { songs });
    expect([host.state.you, guest.state.you]).toEqual([1, 2]);
    ready(host, guest);
    await choose(host, guest);
    for (let i = 0; i < songs; i++) {
      expect(host.state).toMatchObject({ phase: "ready", round: i + 1 });
      await start(host, guest);
      host.send({ t: "score", attempt: host.state.attempt, accuracy: 99.5, score: 5000 + i, combo: 3 });
      await until(() => guest.scores.length === i + 1, "the score");
      expect(guest.scores[i]).toEqual({ t: "score", attempt: i + 1, accuracy: 99.5, score: 5000 + i, combo: 3 });
      result(host, 99);
      result(guest, 98.5);
      await Promise.all([host, guest].map((p) => p.until((s) => s.phase === (i + 1 < songs ? "ready" : "over"))));
    }
    expect(host.scores).toEqual([]);
    for (const p of [host, guest]) expect(p.state).toMatchObject({ winner: 1, why: "acc", totals: [99 * songs, 98.5 * songs] });
    host.send({ t: "rematch" });
    guest.send({ t: "rematch" });
    await guest.until((s) => s.phase === "choosing");
  });

  test("counts its times itself: a turn, the start of a song, the choice after leaving one", async () => {
    const [host, guest] = await pair(server.url);
    ready(host, guest);
    await host.until((s) => s.phase === "choosing");
    expect(host.state.left).toBeGreaterThan(20_000); // as the rules say them, whatever SPEED
    expect(host.state.left).toBeLessThanOrEqual(30_000);
    const begun = Date.now();
    await host.until((s) => s.turn === 2);
    expect(Date.now() - begun).toBeGreaterThan(1200);
    expect(host.state.cards.filter((c: any) => c.random)).toHaveLength(1);
    await choose2(host, guest);
    ready(host, guest);
    await host.until((s) => s.phase === "playing");
    host.send({ t: "started", attempt: 1 });
    await host.until((s) => s.status[1] === "left");
    result(host, 99);
    await host.until((s) => s.phase === "settling");
    await host.until((s) => s.phase === "ready" && s.round === 1);
  });

  const choose2 = async (host: Fake, guest: Fake) => {
    for (let turn = 2; turn <= 4; turn++) {
      await host.until((s) => s.turn >= turn);
      const who = host.state.steps[turn - 1].by === 1 ? host : guest;
      who.send({ t: "choose", turn, card: host.state.cards.findIndex((c: any) => c.state === "open") + 1 });
    }
    await host.until((s) => s.phase === "ready");
  };
});

describe("a connection lost", () => {
  test("keeps the seat at every phase, with the token", async () => {
    let [host, guest, code] = await pair(server.url);
    const again = async () => {
      guest.drop();
      await host.until((s) => s.players[1].here === false);
      guest = await join(server.url, code, guest.token, { name: "Bob", number: 7 });
      expect(guest.state).toMatchObject({ you: 2, phase: host.state.phase, code });
      await host.until((s) => s.players[1].here);
    };
    await again();
    expect(guest.state.charts).toBe(12); // its songs were kept
    ready(host, guest);
    await host.until((s) => s.phase === "choosing");
    await again();
    await choose(host, guest);
    await again();
    await start(host, guest);
    await again();
    expect(guest.state.status).toEqual(["playing", "playing"]);
    result(host, 99);
    await host.until((s) => s.status[0] === "done");
    await again();
    result(guest, 99.5);
    await host.until((s) => s.round === 2);
    expect(guest.token).toMatch(/^[0-9a-f]{64}$/);
  });

  test("from another place with the token takes the seat from the first", async () => {
    const [host, guest, code] = await pair(server.url);
    const other = await join(server.url, code, host.token);
    await until(() => host.closed, "closing the first");
    expect(host.error).toBe("elsewhere");
    expect(other.state.you).toBe(1);
    await sleep(100);
    expect(guest.state.players[0].here).toBe(true);
  });

  test("while waiting leaves the room in the list, open to a guest, for its host to come back to", async () => {
    const { code, token } = await open(server.url);
    const host = await join(server.url, code, token);
    await until(() => listed(code), "the list");
    host.drop();
    await sleep(200);
    expect(await listed(code)).toMatchObject({ code, players: 1 });
    const guest = await join(server.url, code, undefined, { name: "Bob" });
    expect(guest.state.players[0]).toMatchObject({ name: "Alice", here: false });
    const back = await join(server.url, code, token);
    expect(back.state).toMatchObject({ you: 1, players: [{ here: true }, { name: "Bob", here: true }] });
  });

  test("is what silence for 25 seconds is, though the socket never closed", async () => {
    const { code, token } = await open(server.url);
    const host = await join(server.url, code, token);
    const guest = new Fake(server.url, code, { name: "Bob" }, true);
    await host.until((s) => s.players[1]?.here);
    const begun = Date.now();
    await host.until((s) => s.players[1].here === false);
    expect(Date.now() - begun).toBeGreaterThan(1000);
    await until(() => guest.closed, "closing the silent one");
    expect(host.me.here).toBe(true); // it only said ping meanwhile
  });
});

describe("the door", () => {
  test("of a room with two is shut", async () => {
    const [host, , code] = await pair(server.url);
    const third = await join(server.url, code, undefined, { name: "Eve" });
    await until(() => third.closed, "closing");
    expect(third.error).toBe("full");
    expect(host.state.players[1].name).toBe("Bob");
    const liar = await join(server.url, code, "0".repeat(64), { name: "Eve" });
    expect(liar.error).toBe("full");
  });

  test.each([["ZZZZZZ"], ["nope"], ["O0O0O0"]])("of %s is nowhere", async (code) => {
    const lost = await join(server.url, code);
    expect(lost.error).toBe("gone");
    await until(() => lost.closed, "closing");
    expect((await fetch(`${server.url}/rooms/${code}`)).status).toBe(404);
  });

  test("is shut to another version", async () => {
    const { code, token } = await open(server.url);
    const old = await join(server.url, code, token, { v: 0 });
    expect(old.error).toBe("version");
  });

  test("opens to a code in any case", async () => {
    const { code, token } = await open(server.url);
    expect(code).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/);
    expect((await join(server.url, code.toLowerCase(), token)).state.code).toBe(code);
  });

  test("shows out who doesn't make sense: at once for too much, after 5 for the rest", async () => {
    const { code, token } = await open(server.url);
    const host = await join(server.url, code, token);
    const loud = await join(server.url, code, undefined, { name: "Eve" });
    loud.raw(JSON.stringify({ t: "pool", range: [140, 170], charts: [], more: "a".repeat(70_000) }));
    await until(() => loud.closed, "closing");
    expect(loud.error).toBe("bad");
    const odd = await join(server.url, code, loud.token, { name: "Eve" });
    for (let i = 0; i < 4; i++) odd.raw("what");
    await sleep(200);
    expect(odd.closed).toBe(false);
    odd.raw("what");
    await until(() => odd.closed, "closing");
    expect(odd.error).toBe("bad");
    expect(host.closed).toBe(false);
    const rude = new Fake(server.url, code, { t: "ready", ready: true });
    await until(() => rude.closed, "closing");
    expect(rude.error).toBe("bad");
  });
});

describe("the rooms", () => {
  test("are listed while open, the waiting ones first and the newest of them first", async () => {
    const older = await open(server.url, { range: [150, 160], songs: 5 });
    await join(server.url, older.code, older.token, { name: "Old <b>" });
    await until(() => listed(older.code), "the older room");
    const newer = await open(server.url);
    const host = await join(server.url, newer.code, newer.token);
    await until(() => listed(newer.code), "the newer room");
    const [a, b, playing] = await pair(server.url);
    ready(a, b);
    await until(async () => (await listed(playing))?.playing, "the match");
    expect(await listed(older.code)).toEqual({ code: older.code, host: { name: "Old b", number: 42, avatar: "a" }, range: [150, 160], songs: 5, players: 1, playing: false });
    const order = (await rooms()).map((r) => r.code).filter((c) => [older.code, newer.code, playing].includes(c));
    expect(order).toEqual([newer.code, older.code, playing]);
    host.send({ t: "leave" });
    await until(() => host.closed, "closing");
    expect(host.state.phase).toBe("closed");
    await until(async () => !(await listed(newer.code)), "leaving the list");
    expect((await fetch(`${server.url}/rooms/${newer.code}`)).status).toBe(404);
    expect((await join(server.url, newer.code, newer.token)).error).toBe("gone");
  });

  test("whose match one player left for good aren't", async () => {
    const [a, b, code] = await pair(server.url);
    ready(a, b);
    await until(async () => (await listed(code))?.playing, "the match");
    a.send({ t: "leave" });
    await b.until((s) => s.phase === "over");
    await until(async () => !(await listed(code)), "leaving the list");
    expect(b.state).toMatchObject({ winner: 2, why: "left" });
    b.send({ t: "leave" });
    await until(() => b.closed, "closing");
    expect((await fetch(`${server.url}/rooms/${code}`)).status).toBe(404);
  });

  test("with a code only and with the bot aren't", async () => {
    const hidden = await open(server.url, { open: false }), bot = await open(server.url, { bot: true });
    for (const { code, token } of [hidden, bot]) await join(server.url, code, token);
    await sleep(200);
    expect([await listed(hidden.code), await listed(bot.code)]).toEqual([undefined, undefined]);
    expect(await (await fetch(`${server.url}/rooms/${hidden.code}`)).json()).toMatchObject({ code: hidden.code, players: 1, host: { name: "Alice" } });
  });

  test("that nobody ever came to aren't", async () => {
    const { code } = await open(server.url);
    await sleep(100);
    expect(await listed(code)).toBeUndefined();
  });

  test.each([[{ range: [170, 140] }], [{ range: [0, 170] }], [{ songs: 4 }], [{ open: "yes" }], [{ bot: 1 }], [{ range: undefined }]])("aren't made of %j", async (rules) => {
    const answer = await fetch(`${server.url}/rooms`, { method: "POST", body: JSON.stringify({ ...RULES, ...rules }) });
    expect(answer.status).toBe(400);
  });

  test("aren't made of what isn't json", async () => {
    for (const body of ["", "{", "null", "[]", " ".repeat(5000)]) expect((await fetch(`${server.url}/rooms`, { method: "POST", body })).status).toBe(400);
  });
});

test("a match with the bot goes to its end alone", async () => {
  const { code, token } = await open(server.url, { bot: true });
  const me = await join(server.url, code, token);
  expect(me.state.players[1]).toMatchObject({ name: "Bot", here: true });
  expect((await join(server.url, code)).error).toBe("full");
  me.tell();
  await me.until((s) => s.players[1].ready);
  ready(me);
  await me.until((s) => s.phase === "choosing");
  for (let i = 0; i < 4 && me.state.phase === "choosing"; i++) {
    const { turn } = me.state;
    if (me.state.steps[turn - 1].by === 1) me.send({ t: "choose", turn, card: me.state.cards.findIndex((c: any) => c.state === "open") + 1 });
    await me.until((s) => s.turn > turn || s.phase === "ready");
  }
  while (me.state.phase !== "over") {
    const { round } = me.state;
    ready(me);
    await me.until((s) => s.phase === "playing");
    me.send({ t: "started", attempt: me.state.attempt });
    me.send({ t: "score", attempt: me.state.attempt, accuracy: 99, score: 500_000, combo: 40 });
    await until(() => me.scores.at(-1)?.attempt === me.state.attempt, "the bot's score");
    expect(me.scores.at(-1)!.accuracy).toBeLessThan(99);
    result(me, 98);
    await me.until((s) => s.round > round || s.phase === "over");
  }
  expect(me.state.rounds.length).toBeGreaterThanOrEqual(3);
  me.send({ t: "leave" });
  await until(() => me.closed, "closing");
});

test("the invite page leads to the room, and says when it's gone", async () => {
  const { code, token } = await open(server.url, { range: [150, 165] });
  await join(server.url, code, token, { name: `A"'&\u{1f3b5}` });
  const answer = await fetch(`${server.url}/r/${code.toLowerCase()}`);
  const page = await answer.text();
  expect(answer.headers.get("content-type")).toBe("text/html; charset=utf-8");
  expect(page).toContain(`href="phigrospp://1v1/${code}"`);
  expect(page).toContain("phigrospp://install/srxomoiden/phigros-tournament-mod");
  expect(page).toContain("15.0");
  expect(page).toContain("16.5");
  expect(page).toContain("A&quot;&#39;&amp;\u{1f3b5}");
  expect(page).not.toContain(`A"'&`);
  const gone = await fetch(`${server.url}/r/ZZZZZZ`);
  expect(gone.status).toBe(404);
  expect(await gone.text()).not.toContain("phigrospp://1v1/");
});

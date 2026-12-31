import { afterEach, describe, expect, test } from "vitest";
import { boot, SONGS } from "./game.mjs";

const games = [];
const play = async (options) => {
  const game = await boot(options);
  games.push(game);
  return game;
};
afterEach(() => games.splice(0).forEach((game) => game.close()));

describe("text", () => {
  test.each([
    ["accuracy(99.1)", "99.10%"], ["accuracy(100)", "100.00%"], ["accuracy(0)", "0.00%"], ["accuracy(297.6712)", "297.67%"],
    ["lead(99.5, 99.1)", "+0.40%"], ["lead(97.5, 98.75)", "-1.25%"], ["lead(98.5, 98.5)", "0.00%"],
    ["lead(298.464, 298.376)", "+0.08%"], ["lead(298.376, 298.464)", "-0.08%"], ["lead(297.671, 297.6715)", "-0.0005%"], // of the two as they read
    ["clock(42000)", "0:42"], ["clock(60000)", "1:00"], ["clock(125400)", "2:06"], ["clock(1)", "0:01"], ["clock(0)", "0:00"], ["clock(-5)", "0:00"],
    ["constant(158)", "15.8"], ["constant(90)", "9.0"], ["range({ 150, 169 })", "15.0 - 16.9"], ["range({ 150, 150 })", "15.0"],
    ["score(688214)", "0688214"], ["score(1000000)", "1000000"],
  ])("%s is %s", async (call, said) => {
    const g = await play();
    expect(g.lua(`return require("text").${call}`)).toBe(said);
  });

  test.each([
    [297.67, 297.76, "297.67%", "297.76%"], [297.670001, 297.670002, "297.670001%", "297.670002%"], [297.671, 297.6715, "297.6710%", "297.6715%"],
    [98.5, 98.5, "98.50%", "98.50%"], [98.5, 98.5000000001, "98.50%", "98.50%"],
  ])("the pair %d and %d is told apart only as far as it takes", async (a, b, one, other) => {
    const g = await play();
    expect(g.lua(`return { require("text").pair(${a}, ${b}) }`)).toEqual([one, other]);
  });
});

describe("the pool", () => {
  test("has the unlocked IN and AT charts of the range, both ends in", async () => {
    const g = await play({ locked: ["Song.ThirtyOne.0 IN"] });
    // INs go 10.0, 10.2...: 31 is 16.0 and 40 is 17.8. ATs go 15.0, 15.1... from 21
    const charts = g.lua(`return require("pool").charts(158, 162)`);
    const key = ({ id, level, constant }) => `${id} ${level} ${constant}`;
    expect(charts.map(key).sort()).toEqual([
      "Song.Thirty.0 IN 158", "Song.ThirtyTwo.0 IN 162",
      "Song.TwentyNine.0 AT 158", "Song.Thirty.0 AT 159", "Song.ThirtyOne.0 AT 160", "Song.ThirtyTwo.0 AT 161", "Song.ThirtyThree.0 AT 162",
    ].sort());
    expect(g.lua(`return { require("pool").count(158, 162) }`)).toEqual([7, 5]);
    expect(g.lua(`return { require("pool").count(180, 190) }`)).toEqual([0, 0]);
  });

  test("takes a constant as the game keeps it, whatever its last digits", async () => {
    const song = (id, constant) => ({ ...SONGS[0], id, charts: { IN: { constant }, Legacy: { constant }, SP: { constant } } });
    const g = await play({ songs: [song("A.0", 15.799999237060547), song("B.0", 15.8), song("C.0", 15.800000190734863)] });
    expect(g.lua(`return require("pool").charts(158, 158)`)).toEqual(["A.0", "B.0", "C.0"].map((id) => ({ id, level: "IN", constant: 158 })));
  });

  test("counts the charts of each whole constant", async () => {
    const g = await play({ songs: SONGS.slice(0, 22), locked: ["Song.One.0 IN"] });
    expect(g.lua(`return require("pool").histogram()`)).toEqual({ 10: 4, 11: 5, 12: 5, 13: 5, 14: 2, 15: 2 });
  });

  test("never draws the two songs chapter 8 swaps", async () => {
    // its story may start another song in the place of these, which no phone would take for the match's
    const song = (id, name) => ({ ...SONGS[0], id, name, charts: { IN: { constant: 15.8 } } });
    const g = await play({ songs: [song("A.0", "microwav"), song("B.0", "Microwav."), song("C.0", "Cereris"), song("Cereris.Someone.0", "?"),
      song("microwav.Someone.0", "?"), song("D.0", "Microwave Dreams"), song("CererisToo.0", "Cereris II")] });
    expect(g.lua(`return require("pool").charts(158, 158)`).map((c) => c.id)).toEqual(["D.0", "CererisToo.0"]);
    expect(g.lua(`return { require("pool").count(150, 160) }`)).toEqual([2, 2]);
    expect(g.lua(`return require("pool").histogram()`)).toEqual({ 15: 2 });
  });

  test("sees what was unlocked since, once back in a menu", async () => {
    const g = await play({ locked: ["Song.One.0 IN"] });
    expect(g.lua(`return (require("pool").count(100, 100))`)).toBe(0);
    g.unlock("Song.One.0 IN");
    g.emit("scene", "SongSelector");
    expect(g.lua(`return (require("pool").count(100, 100))`)).toBe(1);
  });
});

describe("the player", () => {
  const profile = (g) => g.lua(`return require("me").profile()`);

  test("is their profile, its number after the last #", async () => {
    expect(profile(await play({ tag: "Alice#0042", rks: 15.5, avatar: "Avatar.One" }))).toEqual({ name: "Alice", number: 42, avatar: "Avatar.One", rks: 15.5 });
    expect(profile(await play({ tag: "Tên#Có#0007" }))).toMatchObject({ name: "Tên#Có", number: 7 });
  });

  test("without one is asked a name, once", async () => {
    const g = await play({ tag: null, rks: 12 });
    expect(profile(g)).toBeUndefined();
    const ask = () => g.lua(`require("me").ask(function(me) toast(me.name .. " " .. tostring(me.number)) end)`);
    ask();
    g.tick();
    g.tick();
    expect(g.popup).toMatchObject({ title: "What's your name?", input: "Name", yes: "OK" });
    g.answer(false, "Bob");
    expect([g.toasts, profile(g)]).toEqual([[], undefined]);
    ask();
    g.tick();
    g.tick();
    g.answer(true, "  Bùi \n Bob ");
    expect(g.toasts).toEqual(["Bùi Bob nil"]);
    expect(profile(g)).toEqual({ name: "Bùi Bob", avatar: "", rks: 12 });
    const again = await play({ tag: null, files: g.files });
    expect(profile(again).name).toBe("Bùi Bob");
    expect(profile(await play({ tag: "Alice#0042", files: g.files })).name).toBe("Alice");
  });

  test("giving no name is asked again, a long one is cut", async () => {
    const g = await play({ tag: null });
    g.lua(`require("me").ask(function(me) toast(me.name) end)`);
    g.tick();
    g.tick();
    g.answer(true, "   ");
    g.tick();
    g.tick();
    expect(g.popup.title).toBe("What's your name?");
    g.answer(true, "ắ".repeat(30));
    expect(g.toasts).toEqual(["ắ".repeat(16)]);
  });
});

describe("a popup", () => {
  const ask = (g, name, valid = "nil") => g.lua(`require("ask")({ title = "${name}" }, function(yes, text) toast("${name} " .. tostring(yes)) end, ${valid})`);
  const frames = (g, n = 3) => { for (let i = 0; i < n; i++) g.tick(); };

  test("waits for the one before it", async () => {
    const g = await play();
    ask(g, "A");
    ask(g, "B");
    frames(g);
    expect(g.popup).toMatchObject({ title: "A", count: 1 });
    g.answer(true);
    frames(g);
    expect(g.popup).toMatchObject({ title: "B", count: 1 });
    g.answer(false);
    expect(g.toasts).toEqual(["A true", "B false"]);
    frames(g);
    expect(g.popup).toBeNull();
  });

  test("closes by itself once it's no longer of use, answering nothing", async () => {
    const g = await play({ files: { "data/ok": "1" } });
    ask(g, "A", `function() return phigrospp.exists(phigrospp.root .. "/ok") end`);
    ask(g, "B", `function() return phigrospp.exists(phigrospp.root .. "/ok") end`);
    frames(g);
    expect(g.popup.title).toBe("A");
    g.lua(`phigrospp.remove(phigrospp.root .. "/ok")`);
    frames(g);
    expect(g.popup).toBeNull();
    expect(g.toasts).toEqual([]);
    ask(g, "C");
    frames(g);
    expect(g.popup.title).toBe("C");
  });

  test("lost with its scene, and of no use since, doesn't keep the next one waiting", async () => {
    const g = await play({ files: { "data/ok": "1" } });
    ask(g, "A", `function() return phigrospp.exists(phigrospp.root .. "/ok") end`);
    frames(g);
    g.emit("scene", "Level");
    g.lua(`phigrospp.remove(phigrospp.root .. "/ok")`);
    ask(g, "B");
    g.tick(1);
    g.emit("scene", "SongSelector");
    g.tick(10);
    expect(g.popup).toMatchObject({ title: "B", count: 1 });
  });

  test("lost with its scene is asked again", async () => {
    const g = await play();
    ask(g, "A");
    frames(g);
    expect(g.popup.title).toBe("A");
    g.emit("scene", "Level");
    g.tick(10);
    expect(g.popup).toBeNull();
    g.emit("scene", "SongSelector");
    g.tick(10);
    expect(g.popup).toMatchObject({ title: "A", count: 1 });
    g.answer(true);
    g.tick(10);
    expect(g.popup).toBeNull();
    expect(g.toasts).toEqual(["A true"]);
  });
});

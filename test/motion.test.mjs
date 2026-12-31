// what the mod's moves run on: one clock, the moves going on, and the sounds that follow it
import { afterEach, describe, expect, test } from "vitest";
import { boot } from "./game.mjs";

const games = [];
afterEach(() => games.splice(0).forEach((g) => g.close()));

async function game(options = {}) {
  const g = await boot(options);
  games.push(g);
  return g;
}

/** Lua kept between two calls of a test: the mod's own modules are the only thing that lasts */
const KEEP = `local motion = require("motion")
  motion.test = motion.test or { root = phigrospp.ui.screen("test", 1), told = phigrospp.json.list() }
  local test = motion.test
  local function owner(name)
    test[name] = test[name] or phigrospp.ui.group(test.root, name)
    return test[name]
  end
  local function tell(name) return function(k) test.told[#test.told + 1] = ("%s %.2f"):format(name, k // 0.01 / 100) end end `;
const lua = (g, code) => g.lua(KEEP + code);
const told = (g) => lua(g, "local told = test.told test.told = phigrospp.json.list() return told");
const running = (g) => lua(g, "return motion.running()");

describe("a move", () => {
  test("goes from its start to its end, once", async () => {
    const g = await game();
    lua(g, `motion.run(owner("a"), motion.time(), 0.3, tell("a"))`);
    expect(told(g)).toEqual(["a 0.00"]);
    expect(running(g)).toBe(1);
    g.tick(0.15);
    const middle = told(g);
    expect(middle.at(-1)).toMatch(/^a 0\.[45]/);
    g.tick(1);
    const end = told(g);
    expect(end.filter((x) => x === "a 1.00")).toHaveLength(1);
    expect(end.at(-1)).toBe("a 1.00");
    expect(running(g)).toBe(0);
    g.tick(0.5);
    expect(told(g)).toEqual([]);
  });

  test("is told once that it's done, though its ease was at 1 before", async () => {
    const g = await game();
    lua(g, `motion.run(owner("a"), motion.time(), 0.3, function(k, done) test.told[#test.told + 1] = tostring(done) end, function() return 1 end)
      motion.run(owner("a"), motion.time() - 1, 0.3, function(k, done) test.told[#test.told + 1] = "over " .. tostring(done) end)
      motion.run(owner("a"), motion.time(), 0.3, function(k, done) test.told[#test.told + 1] = "failed " .. tostring(done) if k > 0 and not done then error("on purpose") end end)`);
    g.tick(1);
    const all = told(g);
    expect(all.filter((x) => x === "true")).toHaveLength(1);
    expect(all.filter((x) => x === "false").length).toBeGreaterThan(5);
    expect(all.filter((x) => x.startsWith("over"))).toEqual(["over true"]);
    expect(all.filter((x) => x.startsWith("failed"))).toEqual(["failed false", "failed false", "failed true"]);
    g.forgive();
  });

  test("waits for its time, drawn as it starts", async () => {
    const g = await game();
    lua(g, `motion.run(owner("a"), motion.time() + 0.5, 0.2, tell("a"), motion.out3)`);
    g.tick(0.4);
    expect(told(g)).toEqual(["a 0.00"]);
    g.tick(0.5);
    expect(told(g).at(-1)).toBe("a 1.00");
  });

  test("whose time is over is drawn as it ends", async () => {
    const g = await game();
    g.tick(1);
    lua(g, `motion.run(owner("a"), motion.time() - 0.5, 0.2, tell("a"))`);
    expect(told(g)).toEqual(["a 1.00"]);
    expect(running(g)).toBe(0);
  });

  test("ends with the piece it moves", async () => {
    const g = await game();
    lua(g, `motion.run(owner("a"), motion.time(), 1, tell("a")) motion.loop(owner("a"), tell("loop")) motion.at(owner("a"), motion.time() + 0.3, function() tell("at")(0) end)`);
    g.tick(0.1);
    lua(g, `CS.UnityEngine.Object.Destroy(owner("a").gameObject)`);
    told(g);
    g.tick(2);
    expect(told(g)).toEqual([]);
    expect(running(g)).toBe(0);
  });

  test("that fails jumps to its end, tells the log once and leaves the others alone", async () => {
    const g = await game();
    lua(g, `motion.run(owner("a"), motion.time(), 1, function(k) if k > 0.4 and k < 1 then error("a broken move") end tell("a")(k) end)
      motion.run(owner("b"), motion.time(), 1, tell("b"))`);
    g.tick(2);
    const said = told(g);
    expect(said.filter((x) => x === "a 1.00")).toHaveLength(1);
    expect(said.filter((x) => x === "b 1.00")).toHaveLength(1);
    expect(said.filter((x) => x.startsWith("a 0")).length).toBeLessThan(15);
    expect(g.logs.filter((l) => l.includes("a broken move"))).toHaveLength(1);
    expect(running(g)).toBe(0);
    g.forgive();
  });

  test("that can't even end is given up", async () => {
    const g = await game();
    lua(g, `motion.run(owner("a"), motion.time(), 1, function(k) if k > 0.4 then error("broken to the end") end end)
      motion.loop(owner("b"), function() error("a broken loop") end)
      motion.at(owner("c"), motion.time() + 0.2, function() error("a broken moment") end)`);
    g.tick(3);
    expect(running(g)).toBe(0);
    expect(g.logs.filter((l) => l.startsWith("1v1 failed"))).toHaveLength(3);
    expect(g.errors).toEqual([]);
    g.forgive();
  });

  test("may start others", async () => {
    const g = await game();
    lua(g, `motion.at(owner("a"), motion.time() + 0.1, function() motion.run(owner("a"), motion.time(), 0.2, tell("next")) end)`);
    g.tick(1);
    expect(told(g).at(-1)).toBe("next 1.00");
  });
});

describe("the clock", () => {
  test("jumps ahead, and what was to come by then is over", async () => {
    const g = await game();
    lua(g, `local t = motion.time() test.t = t
      motion.run(owner("a"), t, 1, tell("a")) motion.run(owner("b"), t + 1, 1, tell("b")) motion.run(owner("c"), t + 5, 1, tell("c"))
      motion.at(owner("a"), t + 1.5, function() tell("at")(0) end)
      motion.skip(t + 3)`);
    told(g);
    g.tick(0.03);
    expect(told(g)).toEqual(["a 1.00", "b 1.00", "at 0.00"]);
    expect(running(g)).toBe(1);
    const at = lua(g, "return motion.time() - test.t");
    expect(at).toBeGreaterThanOrEqual(3);
    lua(g, "motion.skip(test.t + 1)"); // never back
    expect(lua(g, "return motion.time() - test.t")).toBeCloseTo(at, 5);
  });

  test("goes on for what never ends", async () => {
    const g = await game();
    lua(g, `motion.loop(owner("a"), tell("a"))`);
    g.tick(0.2);
    expect(told(g).length).toBeGreaterThan(3);
    expect(running(g)).toBe(0);
  });
});

test("with less motion everything is where it ends at once, and only moments wait", async () => {
  const g = await game({ settings: { "Reduce motion": true } });
  expect(lua(g, "return motion.still()")).toBe(true);
  lua(g, `motion.run(owner("a"), motion.time() + 1, 1, tell("a")) motion.loop(owner("a"), tell("loop"))
    motion.at(owner("a"), motion.time() + 0.5, function() tell("at")(0) end)`);
  expect(told(g)).toEqual(["a 1.00"]);
  g.tick(0.3);
  expect(told(g)).toEqual([]);
  g.tick(0.4);
  expect(told(g)).toEqual(["at 0.00"]);
});

test("the ways to go from 0 to 1 start and end there", async () => {
  const g = await game();
  for (const name of ["out3", "out5", "both", "back"]) {
    const [from, to, middle] = lua(g, `return { motion.${name}(0), motion.${name}(1), motion.${name}(0.5) }`);
    expect(from).toBeCloseTo(0, 6);
    expect(to).toBeCloseTo(1, 6);
    expect(middle).toBeGreaterThan(0.4);
  }
  expect(lua(g, "return motion.back(0.6)")).toBeGreaterThan(1); // goes a little too far, then back
});

describe("the fake game", () => {
  const scanned = (g, name) => g.scan().find((p) => p.name === name);

  test("fades, turns, stretches and cuts what's in a piece", async () => {
    const g = await game();
    lua(g, `local ui, UE = phigrospp.ui, CS.UnityEngine
      local group = ui.group(owner("a"), "faded") group.anchoredPosition = { 100, 200 } group.localScale = { 2, 0.5, 1 }
      local fade = group.gameObject:AddComponent(UE.CanvasGroup) fade.alpha = 0.5
      local inner = ui.group(group, "inner") inner.gameObject:AddComponent(UE.CanvasGroup).alpha = 0.5
      local r = ui.rect(inner, "r", { 10, 10 }, { 100, 40 }, { 1, 1, 1, 1 }, { 0, 0 })
      r.transform.localEulerAngles = { 0, 0, 45 }
      local cut = ui.rect(owner("a"), "cut", { 0, 0 }, { 50, 50 }, { 1, 1, 1, 1 }, { 0, 0 })
      test.mask = cut.gameObject:AddComponent(UE.UI.RectMask2D)
      ui.rect(cut.transform, "in", { 40, 0 }, { 100, 50 }, { 1, 1, 1, 1 }, { 0, 0 })
      local shape = ui.bar(owner("a"), "shape", { 300, 300 }, { 100, 100 }, { 1, 1, 1, 1 })
      test.shape = shape.gameObject:AddComponent(UE.UI.Mask) test.shape.showMaskGraphic = false
      ui.rect(shape.transform, "under", { 0, 0 }, { 10, 10 }, { 1, 1, 1, 1 }, { 0, 0 })`);
    expect(scanned(g, "r")).toMatchObject({ x: 120, y: 205, w: 200, h: 20, alpha: 0.25, turn: 45 });
    expect(scanned(g, "in").clips).toEqual([{ x: 0, y: 0, w: 50, h: 50, slant: false }]);
    expect(scanned(g, "under").clips).toEqual([{ x: 300, y: 200, w: 100, h: 100, slant: true }]);
    expect(scanned(g, "shape").alpha).toBe(0); // it only cuts
    lua(g, "test.mask.enabled = false test.shape.enabled = false");
    expect(scanned(g, "in").clips).toEqual([]);
    expect(scanned(g, "shape").alpha).toBe(1);
  });

  test("lets a finger through what's cut away, faded or not", async () => {
    const g = await game();
    lua(g, `local ui, UE = phigrospp.ui, CS.UnityEngine
      local cut = ui.rect(owner("a"), "cut", { 0, 0 }, { 50, 50 }, { 0, 0, 0, 0 }, { 0, 0 })
      test.mask = cut.gameObject:AddComponent(UE.UI.RectMask2D)
      local group = ui.group(cut.transform, "g") test.fade = group.gameObject:AddComponent(UE.CanvasGroup) test.fade.alpha = 0
      ui.tappable(ui.rect(group, "b", { 40, 0 }, { 100, 50 }, { 1, 1, 1, 1 }, { 0, 0 }), function() tell("tap")(0) end)`);
    expect(g.touch(45, 20)).toBe(true);
    expect(g.touch(80, 20)).toBe(false);
    lua(g, "test.mask.enabled = false");
    expect(g.touch(80, 20)).toBe(true);
    lua(g, "test.fade.blocksRaycasts = false");
    expect(g.touch(80, 20)).toBe(false);
  });

  test("plays a sound once over the others of its source", async () => {
    const g = await game();
    lua(g, `local UE = CS.UnityEngine
      local source = owner("a").gameObject:AddComponent(UE.AudioSource)
      local clip = UE.AudioClip.Create("beep", 50, 1, 100, false) clip:SetData({ 0, 0 }, 0)
      source:PlayOneShot(clip, 0.4)`);
    expect(g.heard).toEqual([{ name: "beep", loud: 0.4, at: expect.any(Number) }]);
  });
});

describe("the sounds", () => {
  const NAMES = ["tick", "sweep", "ready", "pick", "ban", "last", "rise", "win", "lose"];
  const names = (g) => g.heard.map((s) => s.name);
  const ready = async (options) => {
    const g = await game(options);
    g.lua(`require("sound").prepare() require("sound").prepare()`);
    g.tick(6);
    return g;
  };

  test("are read one after another, once", async () => {
    const g = await game();
    g.lua(`require("sound").prepare()`);
    g.tick(0.05);
    expect(g.decoded).toHaveLength(1);
    g.tick(6);
    g.lua(`require("sound").prepare()`);
    g.tick(1);
    expect(g.decoded.toSorted()).toEqual(NAMES.map((n) => `mod/sounds/${n}.ogg`).toSorted());
  });

  test("are played by name, as loud as the game's music", async () => {
    const g = await ready({ music: 0.5 });
    g.lua(`require("sound").play("pick") require("sound").play("tick", 0.5)`);
    expect(g.heard).toMatchObject([{ name: "pick", loud: 0.5 }, { name: "tick", loud: 0.25 }]);
  });

  test("follow the music's loudness, and never their own", async () => {
    const g = await ready({ music: 0 });
    g.lua(`require("sound").play("win")`);
    expect(names(g)).toEqual([]);
    // another source of the mod is playing, louder than the music
    g.lua(`local UE = CS.UnityEngine
      local source = phigrospp.ui.overlay("phigros-1v1-start", 5):AddComponent(UE.AudioSource)
      local clip = UE.AudioClip.Create("beat", 5000, 1, 100, false) clip:SetData(phigrospp.json.list({ 0, 0 }), 0)
      source.clip, source.volume = clip, 1 source:Play()`);
    g.tick(1.1);
    g.lua(`require("sound").play("win")`);
    expect(names(g)).toEqual([]);
  });

  test("are heard over a menu without music", async () => {
    const g = await ready({ music: false });
    g.lua(`require("sound").play("win")`);
    expect(g.heard).toMatchObject([{ name: "win", loud: 1 }]);
  });

  test("not read yet or not to be read are silent", async () => {
    const g = await game();
    g.lua(`require("sound").play("pick")`);
    const bad = await ready({ sound: "bad" });
    bad.lua(`for _, name in ipairs({ "tick", "win" }) do require("sound").play(name) end`);
    expect([...names(g), ...names(bad)]).toEqual([]);
    expect(bad.decoded).toHaveLength(NAMES.length);
  });

  test("without a sound engine never fail", async () => {
    const g = await game({ gone: "AudioSource" });
    g.lua(`require("sound").prepare()`);
    g.tick(6);
    g.lua(`require("sound").play("pick")`);
    expect(g.errors).toEqual([]);
    g.forgive();
  });

  test("come at their time, but not those jumped over", async () => {
    const g = await ready();
    lua(g, `local sound, t = require("sound"), motion.time()
      sound.at(owner("a"), t + 0.2, "pick") sound.at(owner("a"), t + 0.6, "ban") sound.at(owner("a"), t + 1.6, "win", 0.5) test.t = t`);
    g.tick(0.1);
    expect(names(g)).toEqual([]);
    g.tick(0.2);
    expect(names(g)).toEqual(["pick"]);
    lua(g, "motion.skip(test.t + 1.5)");
    g.tick(0.5);
    expect(names(g)).toEqual(["pick", "win"]);
  });

  test("aren't dropped for what's drawn in their frame, however long it takes", async () => {
    const g = await ready();
    lua(g, `local t, time = motion.time() + 0.2, motion.time
      motion.at(owner("a"), t, function() motion.time = function() return time() + 1 end end)
      require("sound").at(owner("a"), t, "win")`);
    g.tick(0.5);
    expect(names(g)).toEqual(["win"]);
  });

  test("share one source, made again in the next scene", async () => {
    const g = await ready();
    const sources = () => g.sounds.filter((s) => s.name === "phigros-1v1-sound").length;
    g.lua(`for _, name in ipairs({ "${NAMES.join('", "')}" }) do require("sound").play(name) end`);
    expect(names(g).toSorted()).toEqual(NAMES.toSorted());
    expect(sources()).toBe(1);
    g.emit("scene", "SongSelector");
    expect(sources()).toBe(0);
    g.lua(`require("sound").play("pick")`);
    expect(sources()).toBe(1);
    expect(names(g).at(-1)).toBe("pick");
  });
});

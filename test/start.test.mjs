// the countdown to a song by itself, on a clock the tests turn: what it shows, plays and does at each moment
import { afterEach, describe, expect, test } from "vitest";
import { boot } from "./game.mjs";

const FRAME = 1 / 30;
const PLAY = `phigrospp.play("Song.Two.0", "IN", 0)`;
const games = [];
/** a menu where the countdown waits */
async function menu(options = {}) {
  const { prepare = true, ...rest } = options;
  const g = await boot({ main: `start, did = require("start"), { went = 0, again = 0, pressed = 0 }`, ...rest });
  games.push(g);
  if (prepare) g.lua("start.prepare()");
  g.tick(1);
  g.count = (more = "") => g.lua(`start.count(function() did.went = did.went + 1 ${more} end)`);
  Object.defineProperties(g, { went: { get: () => g.lua("return did.went") }, counting: { get: () => g.lua("return start.counting()") } });
  return g;
}
async function counting(options) {
  const g = await menu(options);
  g.count();
  return g;
}
const shade = (g) => g.scan().find((p) => p.name === "phigros-1v1-start-shade");
const dark = (g) => shade(g)?.colour[3] ?? 0;
const number = (g) => g.texts().find((t) => /^\d$/.test(t));
const canvases = (g) => g.scan().filter((p) => p.name === "phigros-1v1-start" && p.kind === "canvas");
const heart = (g) => g.sounds.find((s) => s.name === "phigros-1v1-start");
const music = (g) => g.sounds.find((s) => s.name === "music");
/** frame by frame for these seconds, calling see(seconds since the start) after each */
const run = (g, seconds, see = () => {}) => {
  for (let i = 1; i <= Math.round(seconds / FRAME); i++) {
    g.tick(FRAME);
    see(i * FRAME);
  }
};

afterEach(() => games.splice(0).forEach((g) => g.close()));

describe("the countdown", () => {
  test("counts 3, 2, 1 on the beats and starts the song once, in the dark", async () => {
    const g = await counting();
    const seen = {};
    run(g, 4.5, (t) => (seen[number(g)] ??= t));
    for (const [n, at] of [[3, 0.5], [2, 1.7], [1, 2.9]]) expect(Math.abs(seen[n] - at)).toBeLessThan(0.05);
    expect([g.went, g.counting]).toEqual([0, true]);
    g.tick(0.2);
    expect([dark(g), g.went, g.counting, number(g)]).toEqual([1, 1, false, undefined]);
    run(g, 3);
    expect(g.went).toBe(1);
  });

  test("gets darker at each beat, never lighter", async () => {
    const g = await counting();
    const at = {};
    let last = 0;
    run(g, 4.7, (t) => {
      const now = dark(g);
      expect(now).toBeGreaterThanOrEqual(last);
      last = now;
      at[t.toFixed(1)] = now;
    });
    expect(at["0.4"]).toBe(0);
    for (const [t, d] of [["1.6", 0.42], ["2.8", 0.64], ["4.0", 0.82], ["4.6", 1]]) expect(at[t]).toBeCloseTo(d, 2);
  });

  test("shows a frame of full black before the song is asked for, whose scene stops everything", async () => {
    const g = await menu();
    let black = 0;
    g.count();
    run(g, 5, () => {
      if (g.went === 0 && dark(g) === 1) black++;
    });
    expect([black, g.went]).toEqual([1, 1]);
  });

  test("covers the whole screen, which takes no taps until it goes", async () => {
    for (const width of [1440, 2400]) {
      const g = await menu({ width });
      g.lua(`local ui = phigrospp.ui
        ui.tappable(ui.rect(ui.screen("menu", 32000), "button", { 100, 100 }, { 200, 80 }, { 1, 1, 1, 1 }, { 0, 0 }), function() did.pressed = did.pressed + 1 end)`);
      expect(g.touch(150, 120)).toBe(true);
      g.count();
      g.tick(0.1);
      const s = shade(g);
      expect(s.x).toBeLessThanOrEqual(0);
      expect(s.y).toBeLessThanOrEqual(0);
      expect(s.x + s.w).toBeGreaterThanOrEqual(width);
      expect(s.y + s.h).toBeGreaterThanOrEqual(1080);
      expect(g.touch(150, 120)).toBe(false);
      g.lua("start.cancel()");
      expect(g.touch(150, 120)).toBe(true);
      expect(g.lua("return did.pressed")).toBe(2);
    }
  });

  test("stays over every scene, under what the game says", async () => {
    const g = await counting();
    run(g, 5);
    g.emit("scene", "SongSelector");
    g.tick(FRAME);
    expect(dark(g)).toBe(1);
    expect(canvases(g)).toHaveLength(1);
    expect(canvases(g)[0].order).toBeGreaterThan(32000);
    expect(canvases(g)[0].order).toBeLessThan(32766);
  });

  test("again starts from the beginning, and only the last one's song starts", async () => {
    const g = await counting();
    run(g, 2);
    g.lua(`start.count(function() did.again = did.again + 1 end)`);
    const seen = new Set();
    run(g, 4.4, () => seen.add(number(g)));
    expect([...seen].filter(Boolean)).toEqual(["3", "2", "1"]);
    expect(canvases(g)).toHaveLength(1);
    expect(g.sounds.filter((s) => s.name === "phigros-1v1-start")).toHaveLength(1);
    run(g, 0.5);
    expect([g.went, g.lua("return did.again")]).toEqual([0, 1]);
  });

  test("makes nothing new from one frame to the next", async () => {
    const g = await counting();
    g.tick(FRAME);
    const { made } = g;
    run(g, 5);
    expect(g.made).toBe(made);
  });
});

describe("the black goes", () => {
  test("as the game's loading screen shows, in 0.75 s, and leaves nothing", async () => {
    const g = await menu({ loading: 4 });
    g.count(PLAY);
    run(g, 6.5); // asked for at 4.6 s, its loading screen shows from 6.6 s on
    expect(dark(g)).toBe(1);
    let gone;
    run(g, 1.5, (t) => {
      if (!canvases(g).length) gone ??= t;
    });
    expect(gone).toBeGreaterThan(0.75);
    expect(gone).toBeLessThan(0.95);
    expect(heart(g)).toBeUndefined();
    expect(g.song).toBeUndefined();
    run(g, 1);
    expect(g.song).toBeTruthy();
  });

  test("on the song itself when there's no loading screen", async () => {
    const g = await menu({ loading: 4, reduced: true });
    g.count(PLAY);
    while (!g.song) {
      g.tick(FRAME);
      if (g.went && !g.song) expect(dark(g)).toBe(1);
    }
    run(g, 0.4);
    expect(dark(g)).toBeGreaterThan(0.2);
    expect(dark(g)).toBeLessThan(0.8);
    run(g, 0.5);
    expect(canvases(g)).toEqual([]);
  });

  test("by itself 8 s later when nothing came", async () => {
    const g = await counting();
    run(g, 12.4);
    expect(dark(g)).toBe(1);
    run(g, 1.2);
    expect(canvases(g)).toEqual([]);
    expect(g.lua(`require("log").share()`)).toBeUndefined();
    expect(g.shared[0]).toContain("no loading screen in 8 s");
  });

  test("in 0.3 s when the match doesn't go on, without its song", async () => {
    const g = await counting();
    run(g, 2);
    expect(heart(g).playing).toBe(true);
    g.lua("start.cancel()");
    expect([g.counting, heart(g).playing]).toEqual([false, false]);
    run(g, 0.2);
    expect(dark(g)).toBeGreaterThan(0);
    expect(number(g)).toBeUndefined();
    run(g, 0.15);
    expect(canvases(g)).toEqual([]);
    run(g, 5);
    expect(g.went).toBe(0);
  });

  test("the same when it's while the game loads", async () => {
    const g = await counting();
    run(g, 5);
    g.lua("start.cancel()");
    run(g, 0.35);
    expect(canvases(g)).toEqual([]);
  });

  test("and nothing happens without a countdown", async () => {
    const g = await menu();
    g.lua("start.cancel()");
    g.emit("song", { id: "Song.Two.0", difficulty: "IN", notes: 10 });
    run(g, 0.5);
    expect([g.counting, canvases(g).length]).toEqual([false, 0]);
  });
});

describe("the heartbeat", () => {
  test("plays from the start, as loud as the menu's music", async () => {
    const g = await menu({ music: 0.35 });
    expect(heart(g)).toBeUndefined();
    g.count();
    expect(heart(g)).toMatchObject({ playing: true, volume: 0.35 });
    run(g, 1);
    expect(heart(g).time).toBeCloseTo(1, 1);
  });

  test("is full without music, and silent when the music is", async () => {
    expect(heart(await counting({ music: false })).volume).toBe(1);
    // whatever sound of the mod's is still heard
    const g = await menu({ music: 0.2 });
    g.lua(`require("sound").prepare()`);
    g.tick(6);
    g.lua(`require("sound").play("pick")`);
    g.count();
    expect(g.heard).toHaveLength(1);
    expect(heart(g).volume).toBe(0.2);
    expect(heart(await counting({ music: 0 })).volume).toBe(0);
  });

  test("takes over from the music, which comes back as loud as it was", async () => {
    const g = await counting({ music: 0.5 });
    run(g, 1.6);
    expect(music(g).volume).toBeCloseTo(0.5 * (1 - 0.42), 2);
    g.lua("start.cancel()");
    run(g, 0.1);
    expect(music(g).volume).toBeGreaterThan(0.5 * (1 - 0.42));
    run(g, 0.3);
    expect(music(g).volume).toBe(0.5);
  });

  test("leaves the music to the game once the song is asked for", async () => {
    const g = await menu({ music: 0.5, scene: "SongSelector", listed: true, loading: 6 });
    g.count(PLAY);
    run(g, 4.7);
    let seen = 0;
    while (!g.song) {
      g.tick(FRAME);
      if (!music(g)) continue;
      expect(music(g).volume).toBe(0);
      seen++;
    }
    expect(seen).toBeGreaterThan(80); // the list's own music, with its loading screen in front of it for 3 seconds
  });

  test("gives back the music that outlives its scene, once it's stopped", async () => {
    for (const [stops, volume] of [[true, 0.6], [false, 0]]) {
      const g = await menu({ music: false, loading: 4 });
      g.lua(`local UE = CS.UnityEngine
        local go = phigrospp.ui.screen("theme", 1).gameObject
        UE.Object.DontDestroyOnLoad(go)
        did.theme = go:AddComponent(UE.AudioSource)
        local clip = UE.AudioClip.Create("theme", 1000, 1, 10, false)
        local samples = {}
        for i = 1, 1000 do samples[i] = 0 end
        clip:SetData(samples, 0)
        did.theme.clip, did.theme.volume = clip, 0.6
        did.theme:Play()`);
      g.count(PLAY + (stops ? " did.theme:Stop()" : ""));
      expect(heart(g).volume).toBe(0.6);
      while (!g.song) g.tick(FRAME);
      g.tick(FRAME);
      expect(g.sounds.find((s) => s.name === "theme").volume).toBe(volume);
    }
  });

  test("follows a volume changed since the last one", async () => {
    const g = await counting({ music: 0.5 });
    run(g, 2);
    g.lua("start.cancel()");
    run(g, 0.5);
    g.lua(`CS.UnityEngine.Object.FindObjectsOfType(CS.UnityEngine.AudioSource)[0].volume = 0.2`);
    g.count();
    expect(heart(g).volume).toBe(0.2);
    run(g, 1);
    g.lua("start.cancel()");
    run(g, 0.5);
    expect(music(g).volume).toBe(0.2);
  });

  test("gives the music back when no song came", async () => {
    const g = await counting({ music: 0.5 });
    run(g, 12);
    expect(music(g).volume).toBe(0);
    run(g, 1.5);
    expect(music(g).volume).toBe(0.5);
  });

  test.each([["a file that can't be read", { sound: "bad" }], ["a sound that never moves", { sound: "stuck" }], ["no sound yet", { prepare: false }]])(
    "isn't waited for: %s", async (_, options) => {
      const g = await counting(options);
      const seen = {};
      run(g, 4.8, (t) => (seen[number(g)] ??= t));
      for (const [n, at] of [[3, 0.5], [2, 1.7], [1, 2.9]]) expect(Math.abs(seen[n] - at)).toBeLessThan(0.15);
      expect(g.went).toBe(1);
      expect(g.sounds.filter((s) => s.name !== "music" && s.playing)).toEqual([]);
    });

  test("is read once, however many matches there are", async () => {
    const g = await menu();
    g.lua("start.prepare() start.prepare()");
    g.tick(1);
    expect(g.decoded).toEqual(["mod/sounds/heartbeat.ogg"]);
  });
});

describe("whatever happens, the song starts", () => {
  test("the app was hidden: the time of the phone counts", async () => {
    const g = await counting();
    run(g, 1);
    g.sleep(10);
    g.tick(FRAME);
    expect([dark(g), g.went]).toEqual([1, 0]);
    g.tick(FRAME);
    expect(g.went).toBe(1);
  });

  test("hidden for a moment, it goes on from where the phone's clock is", async () => {
    const g = await counting();
    run(g, 0.6);
    g.sleep(3);
    run(g, 0.2);
    expect([number(g), g.went, heart(g)?.playing ?? false]).toEqual([expect.stringMatching(/[21]/), 0, false]);
  });

  test.each(["menuFont", "text", "bar", "group", "rect", "screen"])("phigrospp.ui.%s fails", async (broken) => {
    const g = await menu({ broken });
    g.count();
    let at;
    run(g, 5, (t) => {
      if (g.went) at ??= t;
    });
    expect(g.went).toBe(1);
    expect(Math.abs(at - 4.6)).toBeLessThan(0.1);
    run(g, 9);
    expect(canvases(g)).toEqual([]);
    g.forgive();
  });

  test("a canvas that's gone with its scene doesn't stop who cancels it", async () => {
    const g = await menu({ gone: "DontDestroyOnLoad", loading: 4, reduced: true });
    g.count(PLAY);
    run(g, 6.8);
    expect(canvases(g)).toEqual([]);
    expect(() => g.lua("start.cancel()")).not.toThrow();
    run(g, 0.5);
    expect(g.counting).toBe(false);
    g.forgive();
  });

  test.each(["AudioSource", "FindObjectsOfType", "DontDestroyOnLoad"])("the game has no %s", async (gone) => {
    const g = await counting({ gone });
    run(g, 5);
    expect(g.went).toBe(1);
    g.forgive();
  });
});

// each of the mod's screens with made-up players and songs, for render.mjs and the tests: the match says what's given
// here instead of what a server would
import { boot, SONGS } from "./game.mjs";

const TITLES = ["Glass Meridian", "Paper Lanterns", "Red Shift Parade", "Tidal Archive", "Violet Engine", "Marble Garden", "Low Orbit"];
const BY = ["Ayane Holt", "mizuki.k", "Orbit Drive", "Nocturne Lab", "KORA-9", "Ines Vale", "Hatsuyuki"];
export const LUMI = { name: "Lumi", number: 2418, avatar: "a", rks: 15.87, ready: false, here: true };
export const KAITO = { name: "Kaito_Mochi", number: 814, avatar: "b", rks: 15.92, ready: true, here: true };

const room = (name, number, range, songs, players, playing = false) =>
  ({ code: "K7Q2MX", host: { name, ...(number && { number }), avatar: name }, range, songs, players, playing });
const ROOMS = [room("Kaito_Mochi", 814, [150, 169], 3, 1), room("hexa", 5560, [160, 169], 5, 1), room("saturn", undefined, [135, 149], 3, 1),
  room("Pomme", 1127, [170, 175], 3, 2, true), room("Noctis", 9021, [155, 164], 5, 2, true)];

const LEVELS = ["IN", "IN", "AT", "IN", "AT", "IN", "IN"], CONSTANTS = [158, 154, 166, 161, 169, 151, 164];
const cards = (...states) => states.map((said, i) => {
  const [state, by] = said.split(" ");
  return { id: SONGS[i].id, level: LEVELS[i], constant: CONSTANTS[i], state, random: false, ...(by && { by: Number(by) }) };
});
const STEPS = { 3: ["1 pick", "2 pick", "2 ban", "1 ban"], 5: ["1 pick", "2 pick", "2 pick", "1 pick", "2 ban", "1 ban"] };
const CHOSEN = { 3: ["ban 1", "pick 1", "decider", "pick 2", "ban 2"], 5: ["pick 1", "pick 1", "ban 2", "ban 1", "pick 2", "pick 2", "decider"] };

/** a state as the server tells it, with what's different */
export function state(phase, over = {}) {
  const songs = over.songs ?? 3;
  return {
    t: "state", code: "K7Q2MX", range: [150, 169], songs, open: true, bot: false, phase, you: 1, players: [LUMI, KAITO],
    ...(phase === "waiting" ? { charts: 96, titles: 81, needs: songs === 3 ? 5 : 7, players: [{ ...LUMI, told: true }, { ...KAITO, told: true }] } : { first: 1 }),
    steps: phase === "waiting" ? [] : STEPS[songs].map((s) => ({ by: Number(s[0]), kind: s.slice(2) })), turn: 1,
    cards: phase === "waiting" ? [] : phase === "choosing" ? cards(...CHOSEN[songs].map(() => "open")) : cards(...CHOSEN[songs]),
    rounds: [], round: 1, attempt: 0, status: ["starting", "starting"], totals: [0, 0], rematch: [false, false], ...over,
  };
}

const played = (accuracy, score = 950_000, zero = false) => ({ accuracy, score, zero });
/** the rounds of a match: which card each plays, and the accuracies there are */
export const rounds = (songs, ...plays) => {
  const order = songs === 3 ? [2, 4, 3] : [1, 5, 6, 2, 7];
  return Array.from({ length: Math.max(order.length, plays.length) }, (_, i) => ({
    card: order[i] ?? (songs === 3 ? [1, 5] : [3, 4])[i - order.length], tiebreak: i >= order.length,
    plays: [0, 1].map((who) => (plays[i]?.[who] === undefined ? false : typeof plays[i][who] === "number" ? played(plays[i][who], undefined, plays[i][who] === 0) : plays[i][who])),
  }));
};

/** a scene: what's tapped to get there, or the match's state, then Lua to run */
export const SCENES = {
  list: { tap: ["swords"] },
  empty: { tap: ["swords"], rooms: [] },
  create: { tap: ["swords", "Create a match"] },
  waiting: { state: state("waiting") },
  alone: { state: state("waiting", { players: [{ ...LUMI, told: true }, false], charts: 0, titles: 0 }) },
  few: { state: state("waiting", { charts: 4, titles: 3, players: [{ ...LUMI, told: true }, { ...KAITO, ready: false, told: true }] }) },
  fewGuest: { state: state("waiting", { you: 2, charts: 4, titles: 3, players: [{ ...LUMI, told: true }, { ...KAITO, ready: false, told: true }] }) },
  away: { state: state("waiting", { players: [{ ...LUMI, ready: true, told: true }, { ...KAITO, ready: false, here: false, told: true }] }) },
  choosing: { state: state("choosing", { left: 24_000, turn: 4, cards: cards("open", "pick 1", "pick 2", "ban 2", "open") }), tap: ["IN 15.8"] },
  theirs: { state: state("choosing", { left: 4_000, turn: 3, cards: cards("open", "pick 1", "pick 2", "open", "open") }) },
  choosing5: { state: state("choosing", { songs: 5, left: 30_000 }) },
  chosen5: { before: state("choosing", { songs: 5, left: 3_000, turn: 6 }), state: state("ready", { songs: 5, left: 60_000, turn: 7, rounds: rounds(5) }) },
  first: { state: state("ready", { left: 60_000, rounds: rounds(3), turn: 5, players: [LUMI, { ...KAITO, ready: false }] }) },
  between: { state: state("ready", { left: 42_000, turn: 5, round: 3, attempt: 2, rounds: rounds(3, [99.1, 99.62], [99.54, 98.85]), totals: [198.64, 198.47] }) },
  between5: { state: state("ready", { songs: 5, turn: 7, round: 5, attempt: 4, rounds: rounds(5, [99.1, 99.62], [99.54, 98.85], [0, 97.2], [100, 100]),
    totals: [298.64, 395.67], players: [LUMI, { ...KAITO, here: false }] }) },
  // the countdown over it: as each number shows, then nearly dark
  ...Object.fromEntries(Object.entries({ count3: 0.75, count2: 1.95, count1: 3.15, dark: 4.35 }).map(([name, seconds]) => {
    const said = { turn: 5, round: 3, rounds: rounds(3, [99.1, 99.62], [99.54, 98.85]), totals: [198.64, 198.47] };
    return [name, { before: state("ready", { ...said, attempt: 2, left: 42_000 }), wait: (seconds - 0.2) / 2,
      state: state("playing", { ...said, attempt: 3, left: 20_000, players: [LUMI, { ...KAITO, ready: false }] }) }];
  })),
  tiebreak: { state: state("ready", { songs: 5, left: 9_000, turn: 7, round: 7, attempt: 6, totals: [495.67, 495.67],
    rounds: rounds(5, [99.1, 99.62], [99.62, 99.1], [98, 98], [100, 100], [98.95, 98.95], [97, 97], []) }) },
  playing: { state: state("playing", { turn: 5, round: 3, attempt: 3, status: ["done", "playing"], totals: [297.76, 198.47],
    rounds: rounds(3, [99.1, 99.62], [99.54, 98.85], [99.12, undefined]) }), lua: `require("match").theirs = { accuracy = 98.7, score = 688214 }` },
  song: { state: state("playing", { turn: 5, round: 3, attempt: 3, totals: [198.64, 198.47], rounds: rounds(3, [99.1, 99.62], [99.54, 98.85]) }), wait: 3,
    lua: `require("match").mine = { accuracy = 99.31, score = 688214 } require("match").theirs = { accuracy = 99.08, score = 684903 }` },
  settling: { state: state("settling", { left: 27_000, turn: 5, round: 3, attempt: 3, status: ["done", "left"], totals: [297.76, 198.47],
    rounds: rounds(3, [99.1, 99.62], [99.54, 98.85], [99.12, undefined]) }) },
  judged: { state: state("settling", { left: 27_000, turn: 5, round: 3, attempt: 3, status: ["left", "done"], totals: [198.64, 297.67],
    rounds: rounds(3, [99.1, 99.62], [99.54, 98.85], [undefined, 99.2]) }) },
  won: { state: state("over", { winner: 1, why: "acc", totals: [297.76, 297.67], round: 3, attempt: 3, rounds: rounds(3, [99.1, 99.62], [99.54, 98.85], [99.12, 99.2]) }) },
  close: { state: state("over", { winner: 2, why: "acc", totals: [297.760012, 297.760031], round: 3, attempt: 3, rounds: rounds(3, [99.1, 99.62], [99.54, 98.85], [99.12, 99.2]) }) },
  left: { state: state("over", { winner: 1, why: "left", totals: [99.1, 99.62], round: 2, attempt: 2, players: [LUMI, { ...KAITO, here: false }], rounds: rounds(3, [99.1, 99.62]) }) },
  draw: { state: state("over", { songs: 5, winner: "draw", totals: [495.67, 495.67], round: 7, attempt: 7, rematch: [true, false],
    rounds: rounds(5, [99.1, 99.62], [99.62, 99.1], [98, 98], [100, 100], [98.95, 98.95], [97, 97], [0, 0]) }) },
};

export const LONG = "WWWWWWWWWWWWWWWWWWWWWWWW", MIXED = "Trần Đại Nghĩa 🎵🎵 dài quá";
/** the same scene with names that hardly fit */
export const stretched = (scene) => ({
  ...scene, songs: SONGS.map((s, i) => ({ ...s, composer: "A composer with friends, feat. some more of them and others",
    name: ["Supercalifragilisticexpialidocious (Extended Ver.)", "長い長い長い長い長い長い長い長い長い曲の名前です", "One two three four five six seven eight nine"][i % 3] })),
  ...(scene.rooms !== undefined || !scene.state ? { rooms: scene.rooms ?? ROOMS.map((r) => ({ ...r, host: { ...r.host, name: LONG } })) } : {}),
  ...Object.fromEntries(["before", "state"].filter((key) => scene[key]).map((key) => [key,
    { ...scene[key], players: scene[key].players.map((p, i) => p && { ...p, name: i ? MIXED : LONG }) }])),
});

/** a match whose server says what's given to tell(), and what the mod says to it. moves: whether its screens move */
export async function stage(options = {}) {
  const { moves = false, settings, songs = SONGS.map((s, i) => ({ ...s, name: TITLES[i] ?? s.name, composer: BY[i] ?? s.composer })), ...others } = options;
  const g = await boot({ tag: "Lumi#2418", rks: 15.87, songs: songs.map((s) => ({ ...s, charts: { ...s.charts, AT: s.charts.AT ?? s.charts.IN } })),
    records: SONGS.slice(0, 5).map((s) => ({ id: s.id, difficulty: "AT", score: 980_000, accuracy: 98.74, fc: false })),
    settings: { "Reduce motion": !moves, ...settings }, ...others });
  g.lua(`local net = require("net")
    net.said = phigrospp.json.list()
    net.open = function(code, on) net.on = on end
    net.close = function(m) net.said[#net.said + 1] = m end
    net.send = function(m) net.said[#net.said + 1] = m return true end
    require("match").enter("K7Q2MX", "secret")
    net.on.message({ t = "welcome", token = "secret" })
    net.said = phigrospp.json.list()`);
  g.tell = (message, seconds = 0.1) => {
    g.lua(`require("net").on.message(phigrospp.json.decode([==[${JSON.stringify(message)}]==]))`);
    g.tick(seconds);
  };
  Object.defineProperty(g, "said", { get: () => g.lua(`return require("net").said`) });
  return g;
}

/** a scene as it is, or as it's drawn first */
export async function scene(name, { long, first, ...options } = {}) {
  const s = long ? stretched(SCENES[name]) : SCENES[name];
  const songs = s.songs && { songs: s.songs };
  if (s.state) {
    const g = await stage({ ...songs, ...options });
    if (s.before) g.tell(s.before);
    if (first) return g.tell(s.state, 0.01), g;
    g.tell(s.state);
    g.tick(s.wait ?? 0);
    if (s.lua) g.lua(s.lua);
    g.tick(s.wait ?? 0);
    if ("moves" in options && s.tap) g.tick(2); // a text is where it stays only once it's there
    for (const label of s.tap ?? []) g.tap(label);
    g.tick(0.1);
    return g;
  }
  const { moves, ...others } = options;
  const g = await boot({ ...songs, ...others, respond: () => ({ rooms: s.rooms ?? ROOMS }) });
  for (const label of s.tap) {
    g.tap(label);
    await new Promise((resolve) => setTimeout(resolve, 5));
    g.tick(0.1);
  }
  return g;
}

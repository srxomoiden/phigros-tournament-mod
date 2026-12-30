// what render.mjs draws: each screen with made-up players and the fake game's songs
export const ALICE = { name: "Lumi", number: 2418, avatar: "a", rks: 15.87, ready: false, here: true };
export const BOB = { name: "Kaito_Mochi", number: 814, avatar: "b", rks: 15.92, ready: true, here: true };
const room = (name, number, range, songs, players, playing = false) =>
  ({ code: "K7Q2MX", host: { name, ...(number && { number }), avatar: name }, range, songs, players, playing });
export const ROOMS = [room("Kaito_Mochi", 814, [150, 169], 3, 1), room("hexa", 5560, [160, 169], 5, 1), room("Trần Đại Nghĩa 🎵 dài quá", undefined, [100, 180], 3, 1),
  room("Pomme", 1127, [170, 175], 3, 2, true), room("WWWWWWWWWWWWWWWWWWWWWWWW", 9021, [155, 164], 5, 2, true)];

/** a scene is what the server answers, what's tapped on the way, and the match's state */
export const SCENES = {
  list: { tap: ["swords"] },
  empty: { tap: ["swords"], rooms: [] },
  create: { tap: ["swords", "Create a match"] },
};

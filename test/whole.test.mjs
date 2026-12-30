// whole matches from the first tap to the last, played again or with the line lost all along
import { describe, expect } from "vitest";
import { until } from "./game.mjs";
import { digits, match, playOf, playOut, press, stateOf, together, wait } from "./phones.mjs";

describe.each([3, 5])("a match of %d songs", (songs) => {
  match("ends the same on both phones, and is played again", async (phone) => {
    const [alice, bob] = await together(phone, songs);
    const plays = [[], []];
    for (let i = 1; i <= songs * 2; i++) {
      plays[0][i] = playOf(10 + i);
      plays[1][i] = playOf(i % 2 ? 9 : 30);
    }
    const total = (who, from) => plays[who].slice(from, from + songs).reduce((sum, p) => sum + p.accuracy, 0);
    for (const from of [1, songs + 1]) {
      await playOut([alice, bob], plays);
      const [a, b] = [total(0, from), total(1, from)];
      for (const g of [alice, bob]) {
        await wait(g, `wins by ${digits(Math.abs(digits(a).slice(0, -1) - digits(b).slice(0, -1)))}`);
        expect(g.texts()).toEqual(expect.arrayContaining([a > b ? "Alice" : "Bob", digits(a), digits(b), "Rematch"]));
        expect(g.toasts).toEqual([]);
      }
      expect(stateOf(alice).rounds.map((r) => [r.card, r.plays])).toEqual(stateOf(bob).rounds.map((r) => [r.card, r.plays]));
      if (from > 1) break;
      alice.turn = bob.turn = undefined;
      await press(alice, "Rematch");
      await wait(bob, "Alice wants a rematch.");
      await press(bob, "Rematch");
      await until(() => [alice, bob].every((g) => stateOf(g).phase !== "over"));
    }
    const chosen = stateOf(alice).rounds.map((r) => stateOf(alice).cards[r.card - 1]);
    expect(alice.played.slice(-songs).map((p) => [p.id, p.level])).toEqual(chosen.map((c) => [c.id, c.level]));
    expect(alice.played).toEqual(bob.played);
    expect(alice.played.every((p) => p.mods === 0)).toBe(true);
    await press(bob, "Back to 1v1");
    await wait(alice, "Bob left.");
    await press(alice, "Back to 1v1");
    await wait(alice, "Create a match");
  });

  match("goes on through lost connections", async (phone) => {
    const [alice, bob] = await together(phone, songs);
    let last = Date.now(), drops = 0;
    await playOut([alice, bob], [[], []], async () => {
      if (Date.now() - last < 250) return;
      last = Date.now();
      [alice, bob][drops++ % 2].drop();
    });
    expect(drops).toBeGreaterThan(5);
    await wait(alice, "Draw"); // equal plays: the tiebreaks were played too
    expect(stateOf(alice).winner).toBe("draw");
    expect(stateOf(bob).rounds).toEqual(stateOf(alice).rounds);
    expect(stateOf(alice).rounds).toHaveLength(songs + 2);
  });
});

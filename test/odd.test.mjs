// whole matches that don't go like most: a song left, a game closed, one player alone
import { expect } from "vitest";
import { sleep, until } from "./game.mjs";
import { digits, match, playOf, playOut, press, shows, stateOf, together, wait } from "./phones.mjs";

match("a song left is judged by the other: played again, then 0%", async (phone) => {
  const [alice, bob] = await together(phone, 3);
  const leaves = { ...playOf(0), leaves: true };
  const answers = [false, true]; // play again, count 0%
  await playOut([alice, bob], [[], [undefined, leaves, playOf(0), leaves]], async () => {
    if (alice.popup?.title !== "Bob left the song") return;
    alice.answer(answers.shift());
    await sleep(60);
  });
  expect(answers).toEqual([]);
  const { rounds, winner } = stateOf(alice);
  expect(rounds.map((r) => r.plays[1].zero)).toEqual([false, true, false]);
  expect(winner).toBe(1);
  await wait(bob, "wins by " + digits(100 - 2 * 0.35 + 0.35 * 0));
});

match("a game closed in a song comes back to the match", async (phone) => {
  const [alice, bob] = await together(phone, 3);
  let closed = false;
  const phones = [alice, bob];
  await playOut(phones, [[], [undefined, playOf(5), { ...playOf(0), hangs: true }]], async () => {
    if (alice.popup?.title === "Bob left the song") alice.answer(false);
    if (closed || bob.count !== 2) return;
    closed = true;
    bob.close();
    phones[1] = await phone("Bob#0007", { files: bob.files });
  });
  expect(closed).toBe(true);
  expect(stateOf(phones[1]).rounds).toEqual(stateOf(alice).rounds);
});

match("one phone alone against the bot", async (phone) => {
  const g = await phone("Alice#0042");
  await press(g, "swords");
  await press(g, "Practice with a bot");
  await until(() => g.popup?.title === "Practice with a bot");
  g.answer(true);
  await wait(g, "RKS 0.00");
  expect(shows(g, "Invite")).toBe(false);
  await playOut([g], [[]]);
  expect(stateOf(g).bot).toBe(true);
  await press(g, "Rematch");
  g.turn = undefined;
  await until(() => stateOf(g).phase !== "over", { what: "the bot's rematch" });
});

/** A grant heard under a reading that changes while the hive still works at something else changes nothing. */
import { expect, test } from "vitest";
import { Hive } from "../src/hive.js";

const hive = (fill: number, swap: () => Promise<void> = async () => {}): Promise<Hive> =>
  Hive.open({ seed: async () => new Uint8Array(32).fill(fill), rest: { read: async () => null, swap } });

test("the check runs at the change itself, after every act that stood before it", async () => {
  let hold: Promise<void> = Promise.resolve(), free = (): void => {};
  const founder = await hive(61), joiner = await hive(62, () => hold);
  await founder.meet(await joiner.card()); await joiner.meet(await founder.card());
  const circle = await founder.circleBorn(founder.id);
  await founder.seat(circle, joiner.id, "edit");
  const events = await founder.eventsFor(joiner.id);
  let stands = true;
  hold = new Promise<void>((r) => { free = r; });
  const before = joiner.meet(await (await hive(63)).card());   // the joiner's own rest still writes
  const heard = joiner.hear(events, () => { if (!stands) throw new Error("overtaken"); });
  stands = false; free(); await before;
  await expect(heard).rejects.toThrow("overtaken");
  expect(await joiner.power(circle, joiner.id)).toBeNull();
  stands = true;
  await joiner.hear(events, () => { if (!stands) throw new Error("overtaken"); });
  expect(await joiner.power(circle, joiner.id)).toBe("edit");
});

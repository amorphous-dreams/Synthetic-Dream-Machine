/** A grant heard under a reading that changes while the hive still works at something else changes nothing. */
import { expect, test } from "vitest";
import { Hive } from "../src/hive.js";
import { hiveOverPort, serveHive, type PortHome } from "../src/hive-port.js";

const hive = (fill: number, swap: () => Promise<void> = async () => {}): Promise<Hive> =>
  Hive.open({ seed: async () => new Uint8Array(32).fill(fill), rest: { read: async () => null, swap } });

/** A joiner whose own rest can be held, and a founder's grant for it. */
async function granted(at: number) {
  let hold: Promise<void> = Promise.resolve();
  const founder = await hive(at), joiner = await hive(at + 1, () => hold);
  await founder.meet(await joiner.card()); await joiner.meet(await founder.card());
  const circle = await founder.circleBorn(founder.id);
  await founder.seat(circle, joiner.id, "edit");
  return { joiner, circle, events: await founder.eventsFor(joiner.id), held: (): (() => void) => { let free = (): void => {}; hold = new Promise<void>((r) => { free = r; }); return free; } };
}

test("the check runs at the change itself, after every act that stood before it", async () => {
  const { joiner, circle, events, held } = await granted(61);
  let stands = true;
  const free = held();
  const before = joiner.meet(await (await hive(63)).card());   // the joiner's own rest still writes
  const heard = joiner.hear(events, () => { if (!stands) throw new Error("overtaken"); });
  stands = false; free(); await before;
  await expect(heard).rejects.toThrow("overtaken");
  expect(await joiner.power(circle, joiner.id)).toBeNull();
  stands = true;
  await joiner.hear(events, () => { if (!stands) throw new Error("overtaken"); });
  expect(await joiner.power(circle, joiner.id)).toBe("edit");
});

/** The same hive as an island reaches it: over the vessel's port, which carries no function. */
async function overPort(joiner: Hive) {
  const { port1, port2 } = new MessageChannel();
  const backend = { locks: async () => [], holds: async () => false, news: async () => {}, handed: async () => {} } as unknown as PortHome["backend"];
  const stop = serveHive({ hive: joiner, backend, acts: null } as unknown as PortHome, port1 as unknown as MessagePort, () => {});
  return { door: await hiveOverPort(port2 as unknown as MessagePort), stop, close: () => { stop(); port1.close(); port2.close(); } };
}

test("the check crosses the vessel's port, runs at the change, and its own error reaches the caller", async () => {
  const { joiner, circle, events, held } = await granted(71), { door, close } = await overPort(joiner);
  class Overtaken extends Error {}
  let stands = true, asked = 0;
  const check = (): void => { asked += 1; if (!stands) throw new Overtaken("overtaken"); };
  const free = held(), before = joiner.meet(await (await hive(73)).card()), heard = door.hear(events, check);
  stands = false; free(); await before;
  await expect(heard).rejects.toBeInstanceOf(Overtaken);
  expect([asked, await door.power(circle, joiner.id)]).toEqual([1, null]);
  stands = true;
  await door.hear(events, check);
  expect(await door.power(circle, joiner.id)).toBe("edit");
  close();
});

test("an island that leaves with a check unanswered holds no hive up", async () => {
  const { joiner, circle, events } = await granted(81), { door, stop, close } = await overPort(joiner);
  let asked = (): void => {};
  const reached = new Promise<void>((r) => { asked = r; });
  void door.hear(events, () => { asked(); return new Promise<void>(() => {}); }).catch(() => {});
  await reached; stop();
  expect(await joiner.power(circle, joiner.id), "nothing was taken in, and the hive answers").toBeNull();
  close();
});

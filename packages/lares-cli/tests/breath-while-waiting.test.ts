/** A terminal that waits on a wiki's opening says which one and at what step, once, and never ends the wait. */
import { expect, test } from "vitest";
import type { IslandBreathRecord } from "@lararium/mesh/island-breath-verdict";
import { sayingWhatOpens } from "../src/breath-while-waiting.js";

const ID = `id-${"k".repeat(26)}`, at = (more: Partial<IslandBreathRecord> = {}): IslandBreathRecord => ({ wikiUri: `74197393b1c2@${ID}`, state: "mounting", phase: `slot joining lar:///ha.ka.ba/wikis/${ID}/working`, progress: 12, cpuUsec: 5, pid: 7, ...more });
/** A call that answers after every look got taken, with the breath each look reads. */
const wait = async (looks: readonly (readonly IslandBreathRecord[] | null)[], alive: (pid: number) => boolean = () => true): Promise<string[]> => {
  const said: string[] = [], left = [...looks];
  let answer!: (value: string) => void;
  const call = new Promise<string>((done) => { answer = done; });
  const ran = sayingWhatOpens(() => call, { look: async () => left.shift() ?? null, alive, say: (line) => said.push(line), rest: async () => { if (left.length === 0) { answer("the house's answer"); await call; } } });
  expect(await ran).toBe("the house's answer");
  return said;
};

test("RED: a wiki that stands at one step across two looks gets named once, with the layer it waits for", async () => {
  expect(await wait([[at()], [at()], [at()], [at()]])).toEqual([`no answer yet: lar://${ID}/ is still opening and waits for its working layer`]);
});
test("a wiki that moves, one that stands ready, and a record a gone process left say nothing", async () => {
  expect(await wait([[at()], [at({ progress: 13 })], [at({ progress: 14 })]])).toEqual([]);
  expect(await wait([[at({ state: "ready" })], [at({ state: "ready" })]])).toEqual([]);
  expect(await wait([[at()], [at()]], () => false)).toEqual([]);
  expect(await wait([null, null])).toEqual([]);
});
test("a step with no layer in it reads as the house names it, and a refusal passes through untouched", async () => {
  expect(await wait([[at({ phase: "seed" })], [at({ phase: "seed" })]])).toEqual([`no answer yet: lar://${ID}/ is still opening and stands at "seed"`]);
  await expect(sayingWhatOpens(() => Promise.reject(new Error("no")), { look: async () => null, alive: () => true, say: () => {}, rest: () => new Promise(() => {}) })).rejects.toThrow("no");
});

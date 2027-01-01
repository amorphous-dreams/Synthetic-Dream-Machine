/**
 * walk-waits — a walk's limit only reports what still waits (`e2e/walk-waits.ts`): a wait that meets it names itself and lists the
 * page's unkept writes and the wait board, and no walk held here caps a wait by a number of its own. The stand-ins take the place
 * of Playwright's page, frame and locator, so no browser runs.
 */
import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "vitest";
import { LIMIT, reportsWaits, until } from "./e2e/walk-waits.js";

const late = (): Error => Object.assign(new Error("Timeout exceeded."), { name: "TimeoutError" });

function stand(reading: () => Promise<unknown>) {
  class Frame { page(): unknown { return page; } async waitForFunction(_predicate: unknown): Promise<never> { throw late(); } mainFrame?: never; }
  class Locator { page(): unknown { return page; } toString(): string { return "locator('.lar-note-badge')"; } async waitFor(): Promise<never> { throw late(); } async click(): Promise<never> { throw new Error("the element left"); } }
  class Page { mainFrame(): Frame { return frame; } locator(): Locator { return new Locator(); } async waitForFunction(predicate: unknown): Promise<never> { return frame.waitForFunction(predicate); } evaluate(): Promise<unknown> { return reading(); } }
  const frame = new Frame(), page = new Page(), limits: number[] = [];
  reportsWaits({ setDefaultTimeout: (ms: number) => { limits.push(ms); }, pages: () => [page], on: () => { /* no page opens here */ } } as never);
  return { page, limits };
}

test("a wait that meets the limit names itself, the unkept writes and the standing waits, once", async () => {
  const { page, limits } = stand(async () => ({ unkept: ["Room 4"], beside: [], waits: [{ wait: "store", waitsOn: "the store another tab holds", blocker: "tab two", ends: "closing that tab" }] }));
  expect(limits).toEqual([LIMIT]);
  const said = await page.locator().waitFor().catch((error: Error) => error.message) as string;
  expect(said).toContain("still waiting on waitFor locator('.lar-note-badge')");
  expect(said).toContain("unkept writes: Room 4");
  expect(said).toContain("store waits on the store another tab holds (held by tab two), ends by closing that tab");
  const through = await page.waitForFunction(() => false).catch((error: Error) => error.message) as string;
  expect(through.match(/still waiting on/g)).toHaveLength(1);
});

test("a hung page reads as answering nothing, and another fault passes as it came", async () => {
  const { page } = stand(() => Promise.reject(new Error("Target closed")));
  expect(await page.locator().waitFor().catch((error: Error) => error.message)).toContain("the page gave no reading: Error: Target closed");
  await expect(page.locator().click()).rejects.toThrow(/^the element left$/);
});

test("a walk reads until its state settles, past a page that loads again, and ends by the page's own words where it asked to", async () => {
  const answers: Array<() => number> = [() => 1, () => { throw new Error("Execution context was destroyed"); }, () => 2];
  expect(await until("two", async () => answers.shift()!(), (it) => it === 2, [])).toBe(2);
  await expect(until("a true fault", async () => { throw new Error("no such panel"); }, () => true, [])).rejects.toThrow("no such panel");
  const lines = ["[log] open", "[log] join did not run: no-such-key"];
  await expect(until("the join", async () => 0, (it) => it === 1, lines, { fells: true })).rejects.toThrow("the join: [log] join did not run: no-such-key");
  // CONTROL: a walk that expects such a line reads past it.
  let looks = 0;
  expect(await until("the join", async () => ++looks, (it) => it === 2, lines)).toBe(2);
});

/** The walks other hands hold. */
const HELD = /^(page-rest|faced-page|approved-plugin|page-stands|joined-face|preview)/;

test("no walk here caps a wait by a number of its own", () => {
  const folder = new URL("./e2e/", import.meta.url), capped: string[] = [];
  for (const file of readdirSync(folder).filter((name) => name.endsWith(".ts") && !HELD.test(name) && name !== "walk-waits.ts")) {
    readFileSync(new URL(file, folder), "utf8").split("\n").forEach((line, at) => {
      if (/\btimeout: (?!LIMIT\b)[\w.]|PAGE_WAIT"\] \?\?|setDefaultTimeout\((?!LIMIT)/.test(line)) capped.push(`${file}:${at + 1}`);
    });
  }
  expect(capped).toEqual([]);
});

/**
 * THE POUR ASKS WHAT ITS OWN CATALOG ALREADY NAMES (`catalogNames`): a wiki the island listed gets looked up in the vessel's copy of
 * the catalog, which hears of it a moment later. The wait follows the catalog's own changes, or the composition's end.
 */
import { describe, expect, test } from "vitest";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { catalogNames } from "../src/founding-pour.js";

const NOTES = "lar:///ha.ka.ba/bags/rnotesnotesnotesnotesnotes6", QUIET = "lar:///ha.ka.ba/bags/rquietquietquietquietquiet7";
function catalog(...titles: string[]) {
  const listeners = new Set<() => void>(), tiddlers: Record<string, unknown> = Object.fromEntries(titles.map((t) => [t, {}]));
  return { listeners, doc: () => ({ tiddlers: tiddlers as LarDoc["tiddlers"] }), on: (_: "change", f: () => void) => listeners.add(f), off: (_: "change", f: () => void) => listeners.delete(f),
    names(title: string) { tiddlers[title] = {}; for (const f of [...listeners]) f(); } };
}
const never = new Promise<void>(() => {});
const state = async (p: Promise<boolean>): Promise<boolean | "waits"> => { await Promise.resolve(); return Promise.race([p, Promise.resolve().then(() => "waits" as const)]); };

describe("a listed wiki reaches the vessel's own catalog", () => {
  test("it waits until every listed title stands, and stops listening", async () => {
    const c = catalog(), said: string[][] = [], named = catalogNames(c, [NOTES, QUIET], never, (w) => said.push([...w]));
    expect(said, "the wait says what it waits for as it begins").toEqual([[NOTES, QUIET]]);
    c.names(NOTES);
    expect(await state(named)).toBe("waits");
    c.names(QUIET);
    expect(await named).toBe(true);
    expect(c.listeners.size).toBe(0);
  });

  test("CONTROL: a catalog that names them all answers at once and hears nothing", async () => {
    const c = catalog(NOTES);
    expect(await state(catalogNames(c, [NOTES], never))).toBe(true);
    expect(c.listeners.size).toBe(0);
  });

  test("a composition that ends first answers no", async () => {
    let end = (): void => {};
    const c = catalog(), named = catalogNames(c, [NOTES], new Promise<void>((r) => { end = r; }));
    end();
    expect(await named).toBe(false);
    expect(c.listeners.size).toBe(0);
  });
});

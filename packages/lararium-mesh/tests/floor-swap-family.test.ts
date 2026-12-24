import { describe, expect, test } from "vitest";
import { floorBagOfTiddlers, floorHold, floorReadFace } from "../src/floor-bag.js";
import type { LarTiddlerChange, LarTiddlerRecord, LarTiddlerStore } from "../src/tiddler-store.js";

/** A base whose reads wait for the test's word, so a second swap can land while the first family's reads stand open. */
function gatedBase(records: Record<string, string>) {
  const gates: Array<() => void> = [];
  const base = {
    async get(title: string): Promise<LarTiddlerRecord | null> {
      await new Promise<void>((resolve) => gates.push(resolve));
      return title in records ? { tiddler: { title, text: records[title]! } } : null;
    },
    subscribe: () => () => {},
    async listVisible() { return Object.keys(records); },
  } as unknown as LarTiddlerStore;
  return { base, open: () => { for (const resolve of gates.splice(0)) resolve(); }, waiting: () => gates.length };
}

const textOf = (change: LarTiddlerChange): string | null => change.record === null ? null : String(change.record.tiddler.text ?? "");

describe("the floor swap speaks ONE family against one published floor generation (nalu F4)", () => {
  test("a swap of N titles lands as one family: floor headers and base reads together, through the projection's changeset door", async () => {
    const titles = Array.from({ length: 6 }, (_, i) => `swap/${i}`);
    const before = floorBagOfTiddlers("lararium", Object.fromEntries(titles.map((t) => [t, { tiddler: { title: t, text: "old" } }])));
    // The new floor carries the first four afresh and drops the last two: those read the base beneath.
    const after = floorBagOfTiddlers("lararium", Object.fromEntries(titles.slice(0, 4).map((t) => [t, { tiddler: { title: t, text: "new" } }])));
    const gated = gatedBase({ "swap/4": "beneath" });
    const hold = floorHold([before]);
    const face = floorReadFace({ bags: hold, base: gated.base });
    const families: LarTiddlerChange[][] = [];
    const singles: LarTiddlerChange[] = [];
    face.addProjection!({ onUriChanged: (change) => singles.push(change), onChangeset: (changes) => families.push([...changes]) });
    hold.swap([after]);
    expect(families, "no family speaks while its base reads stand open").toHaveLength(0);
    expect(gated.waiting(), "the base reads start together").toBe(2);
    gated.open();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(singles, "no title scatters on its own").toHaveLength(0);
    expect(families).toHaveLength(1);
    expect(families[0]!.map((c) => [c.title, textOf(c)])).toEqual([
      ["swap/0", "new"], ["swap/1", "new"], ["swap/2", "new"], ["swap/3", "new"], ["swap/4", "beneath"], ["swap/5", null],
    ]);
  });

  test("a second swap while the first family's reads wait: the family reads afresh against the newer floor, never half of each", async () => {
    const A = "swap/a", B = "swap/b";
    const one = floorBagOfTiddlers("lararium", { [A]: { tiddler: { title: A, text: "one" } }, [B]: { tiddler: { title: B, text: "one" } } });
    const two = floorBagOfTiddlers("lararium", { [A]: { tiddler: { title: A, text: "two" } } });
    const three = floorBagOfTiddlers("lararium", { [A]: { tiddler: { title: A, text: "three" } }, [B]: { tiddler: { title: B, text: "three" } } });
    const gated = gatedBase({ [B]: "beneath" });
    const hold = floorHold([one]);
    const face = floorReadFace({ bags: hold, base: gated.base });
    const families: Array<Array<[string, string | null]>> = [];
    face.addProjection!({ onUriChanged: () => {}, onChangeset: (changes) => families.push(changes.map((c) => [c.title, textOf(c)])) });
    hold.swap([two]);                 // A moves to "two", B withdraws to the base: B's read waits
    expect(gated.waiting()).toBe(1);
    hold.swap([three]);               // the floor moves again before the read answers; the third floor speaks at once
    gated.open();
    await new Promise((resolve) => setTimeout(resolve, 0));
    for (const family of families) for (const [, text] of family) expect(text, "every member reads the floor standing at speech").not.toBe("two");
    expect(families.at(-1), "the last family the projection hears reads the newest floor whole").toEqual([[A, "three"], [B, "three"]]);
    expect(families.flat(), "no member of a family reads 'two' beside 'three'").not.toContainEqual([A, "two"]);
  });

  test("CONTROL: a plain subscriber hears the same family title by title, in one synchronous run", async () => {
    const T = "swap/plain";
    const hold = floorHold([floorBagOfTiddlers("lararium", { [T]: { tiddler: { title: T, text: "old" } } })]);
    const face = floorReadFace({ bags: hold });
    const heard: Array<[string, string | null]> = [];
    face.subscribe((change) => heard.push([change.title, textOf(change)]));
    hold.swap([floorBagOfTiddlers("lararium", { [T]: { tiddler: { title: T, text: "new" } } })]);
    expect(heard, "a floor-held swap speaks synchronously").toEqual([[T, "new"]]);
  });
});

/** ONE HAND FOR A WIKI: two tabs run two engines over one wiki's documents, and the work owed once per wiki happens once. */
import { afterEach, describe, expect, test } from "vitest";
import { KILO_POINTER } from "../src/kilo-place.js";
import { startup as kiloStartup } from "../src/modules/kilo.js";
import { startup as routerStartup } from "../src/modules/reaction-router.js";
import { leaveHand, readStanding, takeHand } from "../src/standing-readers.js";

type Fields = Record<string, unknown>;
const POINTER: Fields = { title: KILO_POINTER, passes: "sweep" };
const summons = (title: string): Fields => ({ title, verb: "MOVE", listenable: "Pressed", "lares-dispatch": "1" });

/** One tab's engine over the wiki's pages, with kilo's one registered pass (`sweep` hears every page) and the router. */
function tab(pages: readonly Fields[], hand: "waits" | "alone") {
  const store = new Map(pages.map((page) => [String(page["title"]), page]));
  const swept: string[][] = [], fired: unknown[] = [], hears: Array<(changes: Fields) => void> = [];
  const wiki = {
    eventListeners: { "tm-verse-event": [() => {}] }, changedTiddlers: {},
    filterTiddlers: (filter: string) => {
      if (filter === "[all[tiddlers]]") return [...store.keys()];
      const prefix = /^\[prefix\[(.*?)\]/.exec(filter)?.[1], has = [...filter.matchAll(/has\[(.*?)\]/g)].map((m) => m[1]!);
      return prefix === undefined ? [] : [...store.keys()].filter((t) => t.startsWith(prefix) && has.every((field) => store.get(t)![field]));
    },
    getTiddler: (title: string) => (store.has(title) ? { fields: store.get(title)! } : undefined),
    getTiddlerText: (title: string) => store.get(title)?.["text"],
    addTiddler: (fields: Fields) => { store.set(String(fields["title"]), { ...fields }); },
    deleteTiddler: (title: string) => { store.delete(title); },
    addEventListener: (type: string, hear: (changes: Fields) => void) => { if (type === "change") hears.push(hear); },
    dispatchEvent: (_type: string, event: Fields) => { fired.push(event["uri"]); },
  };
  const tw = { wiki, lares: { kiloPasses: [{ name: "sweep", hears: () => true, run: (_: unknown, titles: string[]) => { swept.push(titles); } }] } as Fields };
  const here = <T>(act: () => T): T => { (globalThis as { $tw?: unknown }).$tw = tw; return act(); };
  if (hand === "waits") leaveHand(tw);
  here(() => { routerStartup(); kiloStartup(); });
  return {
    swept, fired, reads: () => here(() => { readStanding(tw); }), takes: () => here(() => { takeHand(tw); }), lets: () => { leaveHand(tw); },
    hears: (page: Fields) => here(() => { wiki.addTiddler(page); for (const hear of hears) hear({ [String(page["title"])]: { modified: true } }); }),
  };
}
afterEach(() => { delete (globalThis as { $tw?: unknown }).$tw; });

describe("one hand for a wiki", () => {
  test("a page Ana saves reaches both her tabs, and the pass runs in the one that holds the hand", () => {
    const first = tab([POINTER], "waits"), second = tab([POINTER], "waits");
    first.takes();
    first.swept.length = 0;
    for (const one of [first, second]) one.hears({ title: "Soup", text: "salt" });
    expect([first.swept, second.swept]).toEqual([[["Soup"]], []]);
  });

  test("the tab closes, and the next one reads what stands before it answers changes", () => {
    const first = tab([POINTER], "waits"), second = tab([POINTER], "waits");
    first.takes(); second.hears({ title: "Soup", text: "salt" });
    first.lets(); second.takes();
    first.hears({ title: "Bread", text: "rye" }); second.hears({ title: "Bread", text: "rye" });
    expect(second.swept).toEqual([[KILO_POINTER, "Soup"], ["Bread"]]);
    expect(first.swept).toEqual([[KILO_POINTER]]);
  });

  test("a summons saved as a page fires once; one nobody answered waits for the hand", () => {
    const page = "lar:///ana.presses.once/move";
    const first = tab([], "waits"), second = tab([], "waits");
    for (const one of [first, second]) one.hears(summons(page));
    expect([first.fired, second.fired]).toEqual([[], []]);
    first.takes();
    expect([first.fired, second.fired]).toEqual([[page], []]);
  });

  test("a button acts in the tab where Ana pressed it, hand or no hand", () => {
    const second = tab([], "waits"), button = "lar:///lararium.local.vm/verb/move";
    second.hears(summons(button));
    expect(second.fired).toEqual([button]);
  });

  test("CONTROL: an engine that stands alone works as it boots", () => {
    const alone = tab([POINTER], "alone");
    alone.reads();
    expect(alone.swept).toEqual([[KILO_POINTER]]);
  });
});

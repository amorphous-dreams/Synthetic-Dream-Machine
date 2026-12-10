/**
 * reaction-router — the boot scan reads only text that stands.
 *
 * A skinny record (a floor header, a CAS handle) holds no `text`; asking `getTiddlerText` for it fires TW5's `lazyLoad`. The scan
 * over every `lar:` title once hydrated the whole floor corpus that way (~7800 envelope reads in flight per browser island). A
 * skinny title now raises no lazy ask; its wires register on the `change` its landed body raises.
 */
import { afterEach, describe, expect, test } from "vitest";
import { getReactionGraph, startup } from "../src/modules/reaction-router.js";

const WIRE = "<<~ papalohe from=`lar:///t/from` to=`lar:///t/to` listenable=`Fired` subscribable=`Handle`>>";

function fakeWiki(tiddlers: Map<string, Record<string, unknown>>) {
  const lazyAsked: string[] = [];
  let onChange: ((changed: Record<string, unknown>) => void) | null = null;
  const wiki = {
    filterTiddlers: () => [...tiddlers.keys()].filter((t) => t.startsWith("lar:")),
    getTiddler: (t: string) => (tiddlers.has(t) ? { fields: tiddlers.get(t)! } : undefined),
    getTiddlerText: (t: string) => {
      const fields = tiddlers.get(t);
      if (fields && typeof fields["text"] !== "string" && fields["_is_skinny"] !== undefined) { lazyAsked.push(t); return undefined; }
      return fields?.["text"] as string | undefined;
    },
    addEventListener: (name: string, fn: (changed: Record<string, unknown>) => void) => { if (name === "change") onChange = fn; },
    dispatchEvent: () => {},
  };
  return { wiki, lazyAsked, change: (changed: Record<string, unknown>) => onChange?.(changed) };
}

afterEach(() => { delete (globalThis as { $tw?: unknown }).$tw; });

describe("reaction-router boot scan", () => {
  test("a skinny lar: title raises no lazy ask; its wire registers when its body lands", () => {
    const tiddlers = new Map<string, Record<string, unknown>>([
      ["lar:///t/standing", { title: "lar:///t/standing", text: WIRE }],
      ["lar:///t/skinny", { title: "lar:///t/skinny", _is_skinny: "", "$floor-cid": "c".repeat(64) }],
    ]);
    const { wiki, lazyAsked, change } = fakeWiki(tiddlers);
    (globalThis as { $tw?: unknown }).$tw = { wiki };
    startup();
    expect(lazyAsked).toEqual([]);
    const froms = () => getReactionGraph()!.bindings.map((b) => b.fromUri).sort();
    expect(froms()).toEqual(["lar:///t/from"]);
    tiddlers.set("lar:///t/skinny", { title: "lar:///t/skinny", text: WIRE.replace("lar:///t/from", "lar:///t/landed") });
    change({ "lar:///t/skinny": { modified: true } });
    expect(lazyAsked).toEqual([]);
    expect(froms()).toEqual(["lar:///t/from", "lar:///t/landed"]);
  });
});

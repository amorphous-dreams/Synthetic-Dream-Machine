/**
 * reaction-router — the boot scan reads only text that stands.
 *
 * A skinny record (a floor header, a CAS handle) holds no `text`; asking `getTiddlerText` for it fires TW5's `lazyLoad`. The scan
 * over every `lar:` title once hydrated the whole floor corpus that way (~7800 envelope reads in flight per browser island). A
 * skinny title now raises no lazy ask; its wires register on the `change` its landed body raises. A floor header whose index entry
 * marks a papalohe wire (`$floor-wires`) opens at boot, that title alone, so its wire fires with no render.
 */
import { afterEach, describe, expect, test } from "vitest";
import { getReactionGraph, startup } from "../src/modules/reaction-router.js";

const WIRE = "<<~ papalohe from=`lar:///t/from` to=`lar:///t/to` listenable=`Fired` subscribable=`Handle`>>";

function fakeWiki(tiddlers: Map<string, Record<string, unknown>>) {
  const lazyAsked: string[] = [];
  const fired: Record<string, unknown>[] = [];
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
    dispatchEvent: (_name: string, event: Record<string, unknown>) => { fired.push(event); },
  };
  return { wiki, lazyAsked, fired, change: (changed: Record<string, unknown>) => onChange?.(changed) };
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

  test("RED: a floor carrier whose index entry marks a wire opens at boot, and its wire fires with no render; CONTROL: an unmarked skinny title stays unasked", () => {
    const MARKED = "lar:///t/floor-carrier";
    const tiddlers = new Map<string, Record<string, unknown>>([
      [MARKED, { title: MARKED, _is_skinny: "", "$floor-cid": "c".repeat(64), "$floor-wires": "yes" }],
      ["lar:///t/plain", { title: "lar:///t/plain", _is_skinny: "", "$floor-cid": "d".repeat(64) }],
    ]);
    const { wiki, lazyAsked, fired, change } = fakeWiki(tiddlers);
    (globalThis as { $tw?: unknown }).$tw = { wiki };
    startup();
    expect(lazyAsked, "the marked carrier alone opens at boot").toEqual([MARKED]);
    // The lazy resolver lands the body (no render asked for it): the carrier's own wire registers and fires.
    tiddlers.set(MARKED, { title: MARKED, text: WIRE.replace("lar:///t/from", MARKED) });
    change({ [MARKED]: { modified: true } });
    expect(getReactionGraph()!.bindings.map((b) => b.fromUri)).toEqual([MARKED]);
    expect(fired.map((e) => [e["uri"], e["listenable"]])).toContainEqual([MARKED, "Fired"]);
  });

  test("a change on a wire's source fires the wire its target declares", () => {
    const tiddlers = new Map<string, Record<string, unknown>>([
      ["lar:///t/from", { title: "lar:///t/from", text: "a source with no wires of its own" }],
      ["lar:///t/to", { title: "lar:///t/to", text: WIRE }],
    ]);
    const { wiki, fired, change } = fakeWiki(tiddlers);
    (globalThis as { $tw?: unknown }).$tw = { wiki };
    startup();
    change({ "lar:///t/from": { modified: true } });
    expect(fired).toContainEqual(expect.objectContaining({ uri: "lar:///t/from", listenable: "Fired" }));
    change({ "lar:///t/from": { modified: true } });
    expect(fired.filter((e) => e["uri"] === "lar:///t/from")).toHaveLength(2);
    expect(getReactionGraph()!.bindings.map((b) => b.toUri)).toEqual(["lar:///t/to"]);
  });
});

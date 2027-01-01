/**
 * reaction-router — the boot scan reads only text that stands.
 *
 * A pointer (a CAS handle naming its body by `textCid`) holds no `text`, so the scan never reads it. A page whose words land later
 * registers its wires on that `change`. Canon stands whole at the
 * mount, so a floor carrier's wire binds at the scan and fires with no render.
 */
import { afterEach, describe, expect, test } from "vitest";
import { getReactionGraph, startup } from "../src/modules/reaction-router.js";

const WIRE = "<<~ papalohe from=`lar:///t/from` to=`lar:///t/to` listenable=`Fired` subscribable=`Handle`>>";

function fakeWiki(tiddlers: Map<string, Record<string, unknown>>) {
  const unheld: string[] = [];
  const fired: Record<string, unknown>[] = [];
  let onChange: ((changed: Record<string, unknown>) => void) | null = null;
  const wiki = {
    filterTiddlers: () => [...tiddlers.keys()].filter((t) => t.startsWith("lar:")),
    getTiddler: (t: string) => (tiddlers.has(t) ? { fields: tiddlers.get(t)! } : undefined),
    getTiddlerText: (t: string) => {
      const fields = tiddlers.get(t);
      if (fields && typeof fields["text"] !== "string" && fields["textCid"] !== undefined) { unheld.push(t); return undefined; }
      return fields?.["text"] as string | undefined;
    },
    addTiddler: (fields: Record<string, unknown>) => { tiddlers.set(fields["title"] as string, { ...fields }); },
    addEventListener: (name: string, fn: (changed: Record<string, unknown>) => void) => { if (name === "change") onChange = fn; },
    dispatchEvent: (_name: string, event: Record<string, unknown>) => { fired.push(event); },
  };
  return { wiki, unheld, fired, change: (changed: Record<string, unknown>) => onChange?.(changed) };
}

afterEach(() => { delete (globalThis as { $tw?: unknown }).$tw; });

describe("reaction-router boot scan", () => {
  test("a pointer stays unread; the page's wire registers when words land on it", () => {
    const tiddlers = new Map<string, Record<string, unknown>>([
      ["lar:///t/standing", { title: "lar:///t/standing", text: WIRE }],
      ["lar:///t/skinny", { title: "lar:///t/skinny", textCid: "c".repeat(64) }],
    ]);
    const { wiki, unheld, change } = fakeWiki(tiddlers);
    (globalThis as { $tw?: unknown }).$tw = { wiki };
    startup();
    expect(unheld).toEqual([]);
    const froms = () => getReactionGraph()!.bindings.map((b) => b.fromUri).sort();
    expect(froms()).toEqual(["lar:///t/from"]);
    tiddlers.set("lar:///t/skinny", { title: "lar:///t/skinny", text: WIRE.replace("lar:///t/from", "lar:///t/landed") });
    change({ "lar:///t/skinny": { modified: true } });
    expect(unheld).toEqual([]);
    expect(froms()).toEqual(["lar:///t/from", "lar:///t/landed"]);
  });

  test("a floor carrier binds at the boot scan, and its wire fires with no render; CONTROL: a pointer stays unasked", () => {
    const CARRIER = "lar:///t/floor-carrier";
    const tiddlers = new Map<string, Record<string, unknown>>([
      [CARRIER, { title: CARRIER, text: WIRE.replace("lar:///t/from", CARRIER) }],
      ["lar:///t/plain", { title: "lar:///t/plain", textCid: "d".repeat(64) }],
    ]);
    const { wiki, unheld, fired, change } = fakeWiki(tiddlers);
    (globalThis as { $tw?: unknown }).$tw = { wiki };
    startup();
    expect(unheld, "the scan reads no pointer").toEqual([]);
    expect(getReactionGraph()!.bindings.map((b) => b.fromUri)).toEqual([CARRIER]);
    change({ [CARRIER]: { modified: true } });
    expect(fired.map((e) => [e["uri"], e["listenable"]])).toContainEqual([CARRIER, "Fired"]);
  });

  test("a changed page that summons nothing gets no head; CONTROL: a summons gets one, and its answer", () => {
    let read = 0;
    const counted = (fields: Record<string, unknown>) => new Proxy(fields, { ownKeys: (own) => { read++; return Reflect.ownKeys(own); } });
    const tiddlers = new Map<string, Record<string, unknown>>();
    const { wiki, change } = fakeWiki(tiddlers);
    (globalThis as { $tw?: unknown }).$tw = { wiki: Object.assign(wiki, { eventListeners: { "tm-verse-event": [{}] } }) };
    startup();
    tiddlers.set("lar:///t/plain", counted({ title: "lar:///t/plain", text: "words alone" }));
    change({ "lar:///t/plain": { modified: true } });
    expect(read).toBe(0);
    tiddlers.set("lar:///t/summons", counted({ title: "lar:///t/summons", text: "", verb: "GREET", "lares-dispatch": "yes" }));
    change({ "lar:///t/summons": { modified: true } });
    expect(read).toBeGreaterThan(0);
    expect([...tiddlers.values()].filter((t) => t["msg-from"] === "lar:///t/summons" && t["caused-by"])).toHaveLength(1);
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

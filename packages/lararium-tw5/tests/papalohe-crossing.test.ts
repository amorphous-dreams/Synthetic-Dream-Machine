/**
 * papalohe crossing — a wire whose target rests in another realm's wiki reaches it through one hand on Path M.
 *
 * The source wiki stands the router, kilo (its pointer naming `wire`) and the crossing hand. The carrier declares the house's
 * first live wire: a shrine stream (forge wiki) wired to its shrine (`lar://default/…`, the home wiki), `listenable` `moved`,
 * `subscribable` `fold`. A write to the stream lands ONE msg in the SOURCE wiki under the shrine's local address, carrying
 * `place` `default`; the hand fires ONE verse event carrying `tiddler-put` (recipe `default`), which the island kernel's flat wire
 * and the vessel's `islandEventAsk` read back as the dispatcher's ask; the far wiki takes the put, and the same msg stands there.
 * The hand lays its receipt (`crossed`), so the same head never crosses twice; the next head crosses once more.
 * CONTROL: a wire inside one wiki lands its msg with no `place` and the hand fires nothing.
 */
import { afterEach, describe, expect, test } from "vitest";
import { islandEventAsk, LARES_VERB_ARGS_WIRE_FIELD } from "@lararium/mesh/lar-uris";
import { getReactionGraph, papaloheMsgTitle, sourceHead, startup as routerStartup } from "../src/modules/reaction-router.js";
import { standKilo, type KiloTw5Wiki } from "../src/modules/kilo.js";
import { KILO_POINTER } from "../src/kilo-place.js";
import { crossingOf, type WireGraph } from "../src/wire-pass.js";
import { armCrossingHand, crossingAsk, CROSS_LISTENABLE, type CrossWiki } from "../src/papalohe-cross.js";
import { parseMemeEdges } from "../src/meme-ast/index.js";

const STREAM = "lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/papalohe.flows.live";
const SHRINE_REALM = "lar://default/ha.ka.ba/shrine/spirit/iris-sprite-awakens";
const SHRINE = "lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens";
const CARRIER = "lar:///ha.ka.ba/lararium/wires/stream-moves-its-shrine";
const WIRE = `<<~ papalohe from=\`${STREAM}\` to=\`${SHRINE_REALM}\` listenable=\`moved\` subscribable=\`fold\`>>`;

function fakeWiki(tiddlers: Map<string, Record<string, unknown>>) {
  const fired: Record<string, unknown>[] = [];
  const writes: string[] = [];
  const listeners: Array<(changed: Record<string, unknown>) => void> = [];
  const change = (changed: Record<string, unknown>) => { for (const l of listeners) l(changed); };
  const wiki = {
    filterTiddlers: (filter: string) => {
      const prefix = /^\[prefix\[(.*?)\]/.exec(filter)?.[1] ?? "lar:";
      return [...tiddlers.keys()].filter((t) => t.startsWith(prefix) && !(prefix === "lar:" && t === KILO_POINTER));
    },
    getTiddler: (t: string) => (tiddlers.has(t) ? { fields: tiddlers.get(t)! } : undefined),
    getTiddlerText: (t: string) => tiddlers.get(t)?.["text"] as string | undefined,
    addTiddler: (fields: Record<string, unknown>) => { tiddlers.set(fields["title"] as string, { ...fields }); writes.push(fields["title"] as string); change({ [fields["title"] as string]: { modified: true } }); },
    addEventListener: (name: string, fn: (changed: Record<string, unknown>) => void) => { if (name === "change") listeners.push(fn); },
    dispatchEvent: (_name: string, event: Record<string, unknown>) => { fired.push(event); },
  };
  return { wiki, fired, writes, change };
}

/** The router, kilo and the crossing hand, as TW5 orders their startups. */
function stand(wiki: unknown): void {
  const tw = { wiki, lares: {} as Record<string, unknown> };
  (globalThis as { $tw?: unknown }).$tw = tw;
  routerStartup();
  standKilo(wiki as KiloTw5Wiki, { wires: () => tw.lares["reactionGraph"] as WireGraph | undefined });
  armCrossingHand(wiki as CrossWiki);
}

/** Path M's far end, as the island kernel and the vessel carry it: the verse event rides the flat wire (`verb-args` one JSON
 *  string), `islandEventAsk` reads the dispatcher's ask back, and `tiddler-put` lands the fields in the wiki its recipe names. */
function pathM(event: Record<string, unknown>, wikis: Record<string, Map<string, Record<string, unknown>>>): { verb: string; args: Record<string, unknown> } {
  const payload = { uri: event["uri"], origin: event["origin"], verb: event["verb"], fromUri: event["fromUri"], [LARES_VERB_ARGS_WIRE_FIELD]: JSON.stringify(event["args"]) };
  const ask = islandEventAsk(String(event["listenable"]), payload as Record<string, unknown>)!;
  const { recipe, title, fields } = ask.args as { recipe: string; title: string; fields: Record<string, string> };
  wikis[recipe]!.set(title, { ...fields, title });
  return { verb: ask.verb, args: ask.args };
}

afterEach(() => { delete (globalThis as { $tw?: unknown }).$tw; });

describe("papalohe crossing", () => {
  test("a realm-named end parses as its own address, never home", () => {
    const edges = parseMemeEdges(CARRIER, WIRE);
    expect(edges.map((e) => [e.fromUri, e.toUri])).toEqual([[STREAM, SHRINE_REALM]]);
    expect(crossingOf(SHRINE_REALM)).toEqual({ place: "default", local: SHRINE });
    expect(crossingOf(SHRINE), "a local address crosses nothing").toBeNull();
    expect(crossingOf("lar://mara:operator@crossroads/operator.weighs.deps"), "a session form crosses nothing").toBeNull();
  });

  test("the stream's write lands one msg carrying place; the hand carries it whole to the far wiki once per head", () => {
    const forge = new Map<string, Record<string, unknown>>([
      [KILO_POINTER, { title: KILO_POINTER, kumu: "kilo", passes: "placement talos vulcan wire" }],
      [CARRIER, { title: CARRIER, text: WIRE }],
      [STREAM, { title: STREAM, breath: "om" }],
    ]);
    const home = new Map<string, Record<string, unknown>>([[SHRINE, { title: SHRINE }]]);
    const { wiki, fired, change } = fakeWiki(forge);
    stand(wiki);
    expect(getReactionGraph()!.bindings).toEqual([expect.objectContaining({ fromUri: STREAM, toUri: SHRINE_REALM, listenable: "moved", subscribable: "fold" })]);

    const msg = papaloheMsgTitle({ fromUri: STREAM, toUri: SHRINE, listenable: "moved", subscribable: "fold" });
    expect(msg.startsWith(`${SHRINE}/msg/fold/`), "the msg stands under the target's LOCAL address").toBe(true);

    forge.set(STREAM, { title: STREAM, breath: "hum" });
    change({ [STREAM]: { modified: true } });
    const head = sourceHead({ title: STREAM, breath: "hum" });
    const carried = { "msg-from": STREAM, "msg-to": SHRINE, listenable: "moved", subscribable: "fold", "caused-by": head, place: "default" };
    expect(forge.get(msg)).toEqual({ title: msg, ...carried, crossed: head });

    const crossings = fired.filter((e) => e["listenable"] === CROSS_LISTENABLE);
    expect(crossings).toHaveLength(1);
    expect(pathM(crossings[0]!, { default: home })).toEqual({ verb: "tiddler-put", args: { recipe: "default", title: msg, fields: carried } });
    expect(home.get(msg), "the same msg stands in the far wiki").toEqual({ title: msg, ...carried });

    // The same head again (a clock stamp alone): nothing crosses.
    forge.set(STREAM, { title: STREAM, breath: "hum", modified: "20261216000000000" });
    change({ [STREAM]: { modified: true } });
    expect(fired.filter((e) => e["listenable"] === CROSS_LISTENABLE)).toHaveLength(1);

    // The next head crosses once more.
    forge.set(STREAM, { title: STREAM, breath: "om" });
    change({ [STREAM]: { modified: true } });
    expect(fired.filter((e) => e["listenable"] === CROSS_LISTENABLE)).toHaveLength(2);
  });

  test("CONTROL: a wire inside one wiki lands no place, and the hand fires nothing", () => {
    const A = "lar:///t/carrier#a", B = "lar:///t/carrier#b";
    const tiddlers = new Map<string, Record<string, unknown>>([
      [KILO_POINTER, { title: KILO_POINTER, kumu: "kilo", passes: "wire" }],
      ["lar:///t/carrier", { title: "lar:///t/carrier", text: `<<~ papalohe from=\`${A}\` to=\`${B}\` listenable=\`Lit\` subscribable=\`Ring\`>>` }],
      [A, { title: A }], [B, { title: B }],
    ]);
    const { wiki, fired, change } = fakeWiki(tiddlers);
    stand(wiki);
    tiddlers.set(A, { title: A, state: "lit" });
    change({ [A]: { modified: true } });
    const msg = papaloheMsgTitle({ fromUri: A, toUri: B, listenable: "Lit", subscribable: "Ring" });
    expect(tiddlers.get(msg)?.["place"]).toBeUndefined();
    expect(fired.filter((e) => e["listenable"] === CROSS_LISTENABLE)).toEqual([]);
  });

  test("the hand reads only a papalohe msg naming place, head and target", () => {
    expect(crossingAsk("lar:///x/msg/fold/1", { place: "default", "caused-by": "h", "msg-to": "lar:///x" })).not.toBeNull();
    expect(crossingAsk("lar:///x/msg/fold/1", { place: "default", "caused-by": "h", "msg-to": "lar:///x", crossed: "h" })).toBeNull();
    expect(crossingAsk("lar:///x/other", { place: "default", "caused-by": "h", "msg-to": "lar:///x" })).toBeNull();
    expect(crossingAsk("lar:///x/msg/fold/1", { "caused-by": "h", "msg-to": "lar:///x" })).toBeNull();
  });
});

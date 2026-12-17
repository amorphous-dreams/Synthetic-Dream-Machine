// vm-grammar-boundary: exempt — a parser test: it proves the edge parser reads a space-named end as its own address, so it drives parseMemeEdges directly.
/**
 * papalohe crossing — a wire whose target rests on another island reaches it through the triad on Path M: papalohe names the
 * island, kilo's `wire` pass hears the source's wave and fires the one verb, the far space hears its own wave. NO CROSSING HAND
 * (the operator, 2026-12-16; rulings/addressing-reads-as-one #triad).
 *
 * The source wiki stands the router and kilo (its pointer naming `wire`, its `cross` port the island book's read and the wiki's
 * `dispatchEvent`). A write to the stream lands ONE msg in the SOURCE wiki under the target's local address, carrying `place`;
 * where the book reaches a space for that island word, the SAME PASS fires ONE verse event carrying `tiddler-put` (recipe that
 * space), which the island kernel's flat wire and the vessel's `islandEventAsk` read back as the dispatcher's ask; the far wiki
 * takes the put, and the same msg stands there, ARRIVED (no `place`). The pass lays its receipt (`crossed`) in the same write, so
 * the same head never crosses twice; the next head crosses once more.
 * THE BOOK DECIDES, NEVER THE NAME (crossing.reads.one-book): the authority names a SPACE by its recipe name, and the one island
 * book binds `default` (the worn face's memory-stage wiki) and `forge`, so the live wire's `lar://default/…` crosses there; a word
 * the book binds no space to lays `unreached` aloud and fires nothing.
 * CONTROL: a wire inside one wiki lands its msg with no `place` and the pass fires nothing.
 */
import { afterEach, describe, expect, test } from "vitest";
import { islandEventAsk, LARES_VERB_ARGS_WIRE_FIELD } from "@lararium/mesh/lar-uris";
import { getReactionGraph, papaloheMsgTitle, sourceHead, startup as routerStartup } from "../src/modules/reaction-router.js";
import { standKilo, type KiloTw5Wiki } from "../src/modules/kilo.js";
import { KILO_POINTER } from "../src/kilo-place.js";
import { crossingOf, type WireGraph } from "../src/wire-pass.js";
import { crossingAsk, unreachedMark, CROSS_LISTENABLE, type SpaceOf } from "../src/papalohe-cross.js";
import { HOME_SPACE, LOCAL_ISLANDS, spaceOfIsland } from "@lararium/mesh/spirit-summons";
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

/** The router and kilo, as TW5 orders their startups; kilo's `wire` pass carries the crossing (no crossing hand). */
function stand(wiki: unknown, spaceOf: SpaceOf): void {
  const tw = { wiki, lares: {} as Record<string, unknown> };
  (globalThis as { $tw?: unknown }).$tw = tw;
  routerStartup();
  const fire = (type: string, event: unknown): void => { (wiki as { dispatchEvent(t: string, e: unknown): void }).dispatchEvent(type, event); };
  standKilo(wiki as KiloTw5Wiki, { wires: () => tw.lares["reactionGraph"] as WireGraph | undefined, cross: { spaceOf, fire } });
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
  test("an island-named end parses as its own address, never home", () => {
    const edges = parseMemeEdges(CARRIER, WIRE);
    expect(edges.map((e) => [e.fromUri, e.toUri])).toEqual([[STREAM, SHRINE_REALM]]);
    expect(crossingOf(SHRINE_REALM)).toEqual({ place: "default", local: SHRINE });
    expect(crossingOf(SHRINE), "a local address crosses nothing").toBeNull();
    expect(crossingOf("lar://mara:operator@crossroads/operator.weighs.deps"), "a session form crosses nothing").toBeNull();
  });

  test("a realm prefix rides beside the authority: the wiki's own realm strips, any other owner stays in place", () => {
    expect(crossingOf(`forge:${SHRINE_REALM}`, "forge"), "the reader's own realm strips").toEqual({ place: "default", local: SHRINE });
    expect(crossingOf(`kahu:${SHRINE_REALM}`, "forge"), "another realm keeps its prefix for the book").toEqual({ place: "kahu:default", local: SHRINE });
    expect(crossingOf(`https:${SHRINE_REALM}`), "a shore owner keeps its prefix").toEqual({ place: "https:default", local: SHRINE });
    expect(crossingOf("lar://default.kahu/ha.ka.ba/x"), "a dotted slug never stands").toBeNull();
    expect(crossingOf(`kahu:forge:${SHRINE_REALM}`), "a stacked prefix never stands").toBeNull();
    expect(crossingOf(`lar:${SHRINE_REALM}`), "lar never names an owner").toBeNull();
  });

  test("a wire leaving its realm reads the source record's namespace: its own realm crosses, another lays unreached aloud", () => {
    const run = (to: string) => {
      const wire = `<<~ papalohe from=\`${STREAM}\` to=\`${to}\` listenable=\`moved\` subscribable=\`fold\`>>`;
      const forge = new Map<string, Record<string, unknown>>([
        [KILO_POINTER, { title: KILO_POINTER, kumu: "kilo", passes: "wire" }],
        [CARRIER, { title: CARRIER, text: wire }],
        [STREAM, { title: STREAM, breath: "om", namespace: "forge" }],
      ]);
      const { wiki, fired, change } = fakeWiki(forge);
      stand(wiki, (island) => LOCAL_ISLANDS.spaceOf(island));
      forge.set(STREAM, { title: STREAM, breath: "hum", namespace: "forge" });
      change({ [STREAM]: { modified: true } });
      const msg = papaloheMsgTitle({ fromUri: STREAM, toUri: SHRINE, listenable: "moved", subscribable: "fold" });
      return { msg: forge.get(msg)!, crossings: fired.filter((e) => e["listenable"] === CROSS_LISTENABLE), head: sourceHead({ title: STREAM, breath: "hum", namespace: "forge" }) };
    };
    const own = run(`forge:${SHRINE_REALM}`);
    expect(own.msg).toMatchObject({ place: "default", "msg-to": SHRINE, crossed: own.head });
    expect(own.crossings).toHaveLength(1);
    const far = run(`kahu:${SHRINE_REALM}`);
    expect(far.msg).toMatchObject({ place: "kahu:default", unreached: unreachedMark("kahu:default", far.head) });
    expect(far.crossings).toEqual([]);
  });

  test("the stream's write lands one msg carrying place; the same pass carries it whole to the far wiki once per head", () => {
    const forge = new Map<string, Record<string, unknown>>([
      [KILO_POINTER, { title: KILO_POINTER, kumu: "kilo", passes: "placement talos vulcan wire" }],
      [CARRIER, { title: CARRIER, text: WIRE }],
      [STREAM, { title: STREAM, breath: "om" }],
    ]);
    const home = new Map<string, Record<string, unknown>>([[SHRINE, { title: SHRINE }]]);
    const { wiki, fired, change } = fakeWiki(forge);
    stand(wiki, (island) => (island === "default" ? "default" : null));
    expect(getReactionGraph()!.bindings).toEqual([expect.objectContaining({ fromUri: STREAM, toUri: SHRINE_REALM, listenable: "moved", subscribable: "fold" })]);

    const msg = papaloheMsgTitle({ fromUri: STREAM, toUri: SHRINE, listenable: "moved", subscribable: "fold" });
    expect(msg.startsWith(`${SHRINE}/msg/fold/`), "the msg stands under the target's LOCAL address").toBe(true);

    forge.set(STREAM, { title: STREAM, breath: "hum" });
    change({ [STREAM]: { modified: true } });
    const head = sourceHead({ title: STREAM, breath: "hum" });
    const carried = { "msg-from": STREAM, "msg-to": SHRINE, listenable: "moved", subscribable: "fold", "caused-by": head };
    expect(forge.get(msg)).toEqual({ title: msg, ...carried, place: "default", crossed: head });

    const crossings = fired.filter((e) => e["listenable"] === CROSS_LISTENABLE);
    expect(crossings).toHaveLength(1);
    expect(pathM(crossings[0]!, { default: home })).toEqual({ verb: "tiddler-put", args: { recipe: "default", title: msg, fields: carried } });
    expect(home.get(msg), "the same msg stands in the far wiki, ARRIVED: no `place` rides, so it asks no second crossing").toEqual({ title: msg, ...carried });
    expect(crossingAsk(msg, home.get(msg), (i) => (i === "default" ? "default" : null)), "the far wiki's own wire pass never re-crosses it").toBeNull();

    // The same head again (a clock stamp alone): nothing crosses.
    forge.set(STREAM, { title: STREAM, breath: "hum", modified: "20261216000000000" });
    change({ [STREAM]: { modified: true } });
    expect(fired.filter((e) => e["listenable"] === CROSS_LISTENABLE)).toHaveLength(1);

    // The next head crosses once more.
    forge.set(STREAM, { title: STREAM, breath: "om" });
    change({ [STREAM]: { modified: true } });
    expect(fired.filter((e) => e["listenable"] === CROSS_LISTENABLE)).toHaveLength(2);
  });

  test("CONTROL: a wire inside one wiki lands no place, and the pass fires nothing", () => {
    const A = "lar:///t/carrier#a", B = "lar:///t/carrier#b";
    const tiddlers = new Map<string, Record<string, unknown>>([
      [KILO_POINTER, { title: KILO_POINTER, kumu: "kilo", passes: "wire" }],
      ["lar:///t/carrier", { title: "lar:///t/carrier", text: `<<~ papalohe from=\`${A}\` to=\`${B}\` listenable=\`Lit\` subscribable=\`Ring\`>>` }],
      [A, { title: A }], [B, { title: B }],
    ]);
    const { wiki, fired, change } = fakeWiki(tiddlers);
    stand(wiki, (island) => LOCAL_ISLANDS.spaceOf(island));
    tiddlers.set(A, { title: A, state: "lit" });
    change({ [A]: { modified: true } });
    const msg = papaloheMsgTitle({ fromUri: A, toUri: B, listenable: "Lit", subscribable: "Ring" });
    expect(tiddlers.get(msg)?.["place"]).toBeUndefined();
    expect(fired.filter((e) => e["listenable"] === CROSS_LISTENABLE)).toEqual([]);
  });

  test("NO CROSSING HAND: kilo standing without its cross port lands the msg with `place` and fires nothing", () => {
    const forge = new Map<string, Record<string, unknown>>([
      [KILO_POINTER, { title: KILO_POINTER, kumu: "kilo", passes: "wire" }],
      [CARRIER, { title: CARRIER, text: WIRE }],
      [STREAM, { title: STREAM, breath: "om" }],
    ]);
    const { wiki, fired, change } = fakeWiki(forge);
    const tw = { wiki, lares: {} as Record<string, unknown> };
    (globalThis as { $tw?: unknown }).$tw = tw;
    routerStartup();
    standKilo(wiki as unknown as KiloTw5Wiki, { wires: () => tw.lares["reactionGraph"] as WireGraph | undefined });
    forge.set(STREAM, { title: STREAM, breath: "hum" });
    change({ [STREAM]: { modified: true } });
    const msg = papaloheMsgTitle({ fromUri: STREAM, toUri: SHRINE, listenable: "moved", subscribable: "fold" });
    expect(forge.get(msg)?.["place"]).toBe("default");
    expect(forge.get(msg)?.["crossed"]).toBeUndefined();
    expect(fired.filter((e) => e["listenable"] === CROSS_LISTENABLE)).toEqual([]);
  });

  test("THE ONE BOOK (crossing.reads.one-book): the live wire's `default` names the worn face's wiki by its recipe name, so it crosses there", () => {
    const forge = new Map<string, Record<string, unknown>>([
      [KILO_POINTER, { title: KILO_POINTER, kumu: "kilo", passes: "placement talos vulcan wire" }],
      [CARRIER, { title: CARRIER, text: WIRE }],
      [STREAM, { title: STREAM, breath: "om" }],
    ]);
    const { wiki, fired, change } = fakeWiki(forge);
    stand(wiki, (island) => spaceOfIsland(island));
    forge.set(STREAM, { title: STREAM, breath: "hum" });
    change({ [STREAM]: { modified: true } });
    const head = sourceHead({ title: STREAM, breath: "hum" });
    const msg = papaloheMsgTitle({ fromUri: STREAM, toUri: SHRINE, listenable: "moved", subscribable: "fold" });
    expect(forge.get(msg)?.["unreached"], "the book reaches the worn face's space").toBeUndefined();
    expect(forge.get(msg)?.["crossed"]).toBe(head);
    const crossings = fired.filter((e) => e["listenable"] === CROSS_LISTENABLE);
    expect(crossings).toHaveLength(1);
    expect(crossings[0]).toMatchObject({ verb: "tiddler-put", args: { recipe: HOME_SPACE, title: msg } });
  });

  test("a word the book binds no space to lays unreached aloud and fires nothing", () => {
    const far = "lar://elsewhere/ha.ka.ba/shrine/spirit/iris-sprite-awakens";
    const wire = `<<~ papalohe from=\`${STREAM}\` to=\`${far}\` listenable=\`moved\` subscribable=\`fold\`>>`;
    const forge = new Map<string, Record<string, unknown>>([
      [KILO_POINTER, { title: KILO_POINTER, kumu: "kilo", passes: "wire" }],
      [CARRIER, { title: CARRIER, text: wire }],
      [STREAM, { title: STREAM, breath: "om" }],
    ]);
    const { wiki, fired, change } = fakeWiki(forge);
    stand(wiki, (island) => spaceOfIsland(island));
    forge.set(STREAM, { title: STREAM, breath: "hum" });
    change({ [STREAM]: { modified: true } });
    const head = sourceHead({ title: STREAM, breath: "hum" });
    const msg = papaloheMsgTitle({ fromUri: STREAM, toUri: SHRINE, listenable: "moved", subscribable: "fold" });
    expect(forge.get(msg)?.["unreached"]).toBe(unreachedMark("elsewhere", head));
    expect(fired.filter((e) => e["listenable"] === CROSS_LISTENABLE)).toEqual([]);
  });

  test("the crossing asks only of a papalohe msg naming place, head and target", () => {
    const book: SpaceOf = (i) => (i === "default" ? "default" : null);
    expect(crossingAsk("lar:///x/msg/fold/1", { place: "default", "caused-by": "h", "msg-to": "lar:///x" }, book)).toMatchObject({ args: { recipe: "default" } });
    expect(crossingAsk("lar:///x/msg/fold/1", { place: "default", "caused-by": "h", "msg-to": "lar:///x", crossed: "h" }, book)).toBeNull();
    expect(crossingAsk("lar:///x/other", { place: "default", "caused-by": "h", "msg-to": "lar:///x" }, book)).toBeNull();
    expect(crossingAsk("lar:///x/msg/fold/1", { "caused-by": "h", "msg-to": "lar:///x" }, book)).toBeNull();
    expect(crossingAsk("lar:///x/msg/fold/1", { place: "elsewhere", "caused-by": "h", "msg-to": "lar:///x" }, book)).toEqual({ unreached: "elsewhere @ h" });
  });
});

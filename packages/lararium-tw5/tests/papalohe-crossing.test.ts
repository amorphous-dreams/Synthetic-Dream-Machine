// vm-grammar-boundary: exempt — a parser test: it proves the edge parser reads a space-named end as its own address, so it drives parseMemeEdges directly.
/**
 * papalohe crossing — a wire whose target rests on another island reaches it through the triad as a noi ask: papalohe names the
 * island, kilo's `wire` pass (granted in every wiki, no pointer naming it) hears the source's wave and fires the one verb, the far
 * space hears its own wave (rulings/addressing-reads-as-one #triad).
 *
 * THE CARRYING HAND READS THE WORD: a wiki sends each word on as written, and the vessel reads it by the caller's own names.
 * THE RECEIPT READS ARRIVAL: the fire lays `fired`; the far wiki's own pass hears the arrived msg (carrying `from-space`) and
 * answers home over the same road, laying `crossed` on the origin's msg. A fire whose arrival never answers reads `fired` alone.
 * A word that leads nowhere answers home too, and the origin lays `unreached`. CONTROL: a wire inside one wiki fires nothing.
 */
import { afterEach, describe, expect, test } from "vitest";
import { islandEventAsk, LARES_VERB_ARGS_WIRE_FIELD } from "@lararium/mesh/lar-uris";
import { bookReader, placeAt } from "@lararium/mesh/book-reader";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { bookOf, idOf } from "../../lararium-mesh/tests/support/names.js";
import { carriesCrossings } from "../src/tiddler-verbs.js";
import { getReactionGraph, papaloheMsgTitle, sourceHead, startup as routerStartup } from "../src/modules/reaction-router.js";
import { standKilo, type KiloTw5Wiki } from "../src/modules/kilo.js";
import { crossingOf, deliverWires, landReceipts, type WireGraph } from "@lararium/mesh/crossing/papalohe-wires";
import { arrivalAnswer, crossingAsk, crossingRead, unreachedAnswer, msgOfReceipt, receiptTitleOf, unreachedMark, ARRIVAL_LISTENABLE, CROSS_LISTENABLE, type CrossingEvent } from "@lararium/mesh/crossing/papalohe";
import { parseMemeEdges } from "../src/meme-ast/index.js";
import { isAddress } from "../src/breath-grammar.js";

const STREAM = "lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/papalohe.flows.live";
const SHRINE_FAR = "lar://default/ha.ka.ba/shrine/spirit/iris-sprite-awakens";
const SHRINE = "lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens";
const CARRIER = "lar:///ha.ka.ba/lararium/wires/stream-moves-its-shrine";
const WIRE = `<<~ papalohe from=\`${STREAM}\` to=\`${SHRINE_FAR}\` listenable=\`moved\` subscribable=\`fold\`>>`;
const MSG = papaloheMsgTitle({ fromUri: STREAM, toUri: SHRINE, listenable: "moved", subscribable: "fold" });

type Store = Map<string, Record<string, unknown>>;

function fakeWiki(tiddlers: Store) {
  const fired: Record<string, unknown>[] = [];
  const listeners: Array<(changed: Record<string, unknown>) => void> = [];
  const change = (changed: Record<string, unknown>) => { for (const l of listeners) l(changed); };
  const wiki = {
    filterTiddlers: (filter: string) => {
      const prefix = /prefix\[(.*?)\]/.exec(filter)?.[1] ?? "lar:";
      return [...tiddlers.keys()].filter((t) => t.startsWith(prefix)).sort();
    },
    getTiddler: (t: string) => (tiddlers.has(t) ? { fields: tiddlers.get(t)! } : undefined),
    getTiddlerText: (t: string) => tiddlers.get(t)?.["text"] as string | undefined,
    addTiddler: (fields: Record<string, unknown>) => { tiddlers.set(fields["title"] as string, { ...fields }); change({ [fields["title"] as string]: { modified: true } }); },
    deleteTiddler: (t: string) => { tiddlers.delete(t); change({ [t]: { deleted: true } }); },
    addEventListener: (name: string, fn: (changed: Record<string, unknown>) => void) => { if (name === "change") listeners.push(fn); },
    dispatchEvent: (_name: string, event: Record<string, unknown>) => { fired.push(event); },
  };
  return { wiki, fired, change };
}

/** One wiki as the vessel boots it: the router and kilo, the triad granted, its own word lent. */
function stand(store: Store, here: string, opts: { triad?: boolean; cross?: boolean } = {}) {
  const f = fakeWiki(store);
  const tw = { wiki: f.wiki, lares: {} as Record<string, unknown> };
  (globalThis as { $tw?: unknown }).$tw = tw;
  routerStartup();
  const graph = tw.lares["reactionGraph"] as WireGraph;
  standKilo(f.wiki as unknown as KiloTw5Wiki, {
    triad: () => opts.triad !== false,
    wires: () => graph,
    ...(opts.cross === false ? {} : { cross: { here: () => here, fire: (type: string, event: unknown) => f.wiki.dispatchEvent(type, event as Record<string, unknown>) } }),
  });
  return f;
}

/** Noi's far end, as the island kernel and the vessel carry it: the verse event rides the flat wire (`verb-args` one JSON
 *  string), `islandEventAsk` reads the dispatcher's ask back, and `tiddler-put` patches the fields in the wiki its recipe names. */
function noiCarries(event: Record<string, unknown>, wikis: Record<string, { store: Store; change: (c: Record<string, unknown>) => void }>): { verb: string; args: Record<string, unknown> } {
  const payload = { uri: event["uri"], origin: event["origin"], verb: event["verb"], fromUri: event["fromUri"], [LARES_VERB_ARGS_WIRE_FIELD]: JSON.stringify(event["args"]) };
  const ask = islandEventAsk(String(event["listenable"]), payload as Record<string, unknown>)!;
  const { recipe, title, fields } = ask.args as { recipe: string; title: string; fields: Record<string, string> };
  const far = wikis[recipe]!;
  far.store.set(title, { ...(far.store.get(title) ?? {}), ...fields, title });
  far.change({ [title]: { modified: true } });
  return { verb: ask.verb, args: ask.args };
}

afterEach(() => { delete (globalThis as { $tw?: unknown }).$tw; });

describe("papalohe crossing: the triad in every wiki, the book as records, the receipt on arrival", () => {
  test("an island-named end parses as its own address, never home", () => {
    const edges = parseMemeEdges(CARRIER, WIRE);
    expect(edges.map((e) => [e.fromUri, e.toUri])).toEqual([[STREAM, SHRINE_FAR]]);
    expect(crossingOf(SHRINE_FAR)).toEqual({ place: "default", local: SHRINE });
    expect(crossingOf(SHRINE), "a local address crosses nothing").toBeNull();
    expect(crossingOf("lar://forge/notes/x"), "RED: a wire's end on a looser root crosses to its wiki").toEqual({ place: "forge", local: "lar:///notes/x" });
    expect(crossingOf("lar://mara:operator@crossroads/operator.weighs.deps"), "a session form crosses nothing").toBeNull();
  });

  test("RED: a wire's end keeps every place the reader reads: a seat ahead of the wiki, a realm with its wiki blank; CONTROL: a session form, a seat with no wiki and a malformed place fall home", () => {
    const end = (to: string) => parseMemeEdges(CARRIER, `<<~ papalohe from=\`${STREAM}\` to=\`${to}\` listenable=\`moved\` subscribable=\`fold\`>>`).find((e) => e.fromUri === STREAM)?.toUri;
    for (const to of ["lar://iris@forge/notes/x", "forge:lar:///notes/x", "forge:lar://iris@herm/a.b.c", SHRINE_FAR]) expect(end(to), to).toBe(to);
    for (const to of ["lar://mara:operator@crossroads/a.b.c/x", "lar://iris@/a.b.c/x", "lar://my.wiki/a.b.c/x", "lar://forge/"]) expect(end(to), to).toBe(CARRIER);
    expect(crossingOf("forge:lar:///notes/x"), "a blank wiki under a realm names the realm's own").toEqual({ place: "forge:forge", local: "lar:///notes/x" });
    expect(crossingOf("forge:lar:///notes/x", "forge")).toEqual({ place: "forge", local: "lar:///notes/x" });
    expect(crossingOf("lar://iris@forge/notes/x")).toEqual({ place: "iris@forge", local: "lar:///notes/x" });
  });

  test("a realm prefix rides beside the authority: the wiki's own realm strips, any other owner stays in place", () => {
    expect(crossingOf(`forge:${SHRINE_FAR}`, "forge"), "the reader's own realm strips").toEqual({ place: "default", local: SHRINE });
    expect(crossingOf(`kahu:${SHRINE_FAR}`, "forge"), "another realm keeps its prefix for the book").toEqual({ place: "kahu:default", local: SHRINE });
    expect(crossingOf(`https:${SHRINE_FAR}`), "a shore owner keeps its prefix").toEqual({ place: "https:default", local: SHRINE });
    expect(crossingOf("lar://default.kahu/ha.ka.ba/x"), "a dotted slug never stands").toBeNull();
    expect(crossingOf(`kahu:forge:${SHRINE_FAR}`), "a stacked prefix never stands").toBeNull();
    expect(crossingOf(`lar:${SHRINE_FAR}`), "lar never names an owner").toBeNull();
  });

  test("a wire leaving its realm reads the source record's namespace: its own realm strips, another rides on as written", () => {
    const run = (to: string) => {
      const wire = `<<~ papalohe from=\`${STREAM}\` to=\`${to}\` listenable=\`moved\` subscribable=\`fold\`>>`;
      const forge: Store = new Map([[CARRIER, { title: CARRIER, text: wire }], [STREAM, { title: STREAM, breath: "om", namespace: "forge" }]]);
      const f = stand(forge, "forge");
      forge.set(STREAM, { title: STREAM, breath: "hum", namespace: "forge" });
      f.change({ [STREAM]: { modified: true } });
      return { msg: forge.get(MSG)!, crossings: f.fired.filter((e) => e["listenable"] === CROSS_LISTENABLE), head: sourceHead({ title: STREAM, breath: "hum", namespace: "forge" }) };
    };
    for (const [to, place] of [[`forge:${SHRINE_FAR}`, "default"], [`kahu:${SHRINE_FAR}`, "kahu:default"]] as const) {
      const sent = run(to);
      expect(sent.msg).toMatchObject({ place, "msg-to": SHRINE, fired: sent.head });
      expect(sent.crossings.map((one) => (one["args"] as { recipe: string }).recipe)).toEqual([place]);
    }
  });

  test("NO POINTER NAMES `wire`: the grant alone delivers and crosses; the fire lays `fired`, the far wiki's answer lays `crossed`", () => {
    const forge: Store = new Map([[CARRIER, { title: CARRIER, text: WIRE }], [STREAM, { title: STREAM, breath: "om" }]]);
    const home: Store = new Map([[SHRINE, { title: SHRINE }]]);
    const h = stand(home, "default");
    const f = stand(forge, "forge");
    expect(getReactionGraph()!.bindings).toEqual([expect.objectContaining({ fromUri: STREAM, toUri: SHRINE_FAR })]);
    const wikis = { forge: { store: forge, change: f.change }, default: { store: home, change: h.change } };

    forge.set(STREAM, { title: STREAM, breath: "hum" });
    f.change({ [STREAM]: { modified: true } });
    const head = sourceHead({ title: STREAM, breath: "hum" });
    const carried = { "msg-from": STREAM, "msg-to": SHRINE, listenable: "moved", subscribable: "fold", "caused-by": head };
    expect(forge.get(MSG), "the fire claims no arrival").toEqual({ title: MSG, ...carried, place: "default", fired: head });

    const crossings = f.fired.filter((e) => e["listenable"] === CROSS_LISTENABLE);
    expect(crossings).toHaveLength(1);
    expect(noiCarries(crossings[0]!, wikis)).toEqual({ verb: "tiddler-put", args: { recipe: "default", title: MSG, fields: { ...carried, "from-space": "forge" } } });
    expect(home.get(MSG), "ARRIVED: no `place` rides, and the far wiki answered home").toEqual({ title: MSG, ...carried, "from-space": "forge", answered: head });

    const answers = h.fired.filter((e) => e["listenable"] === ARRIVAL_LISTENABLE);
    expect(answers).toHaveLength(1);
    noiCarries(answers[0]!, wikis);
    expect(forge.get(MSG)?.["crossed"], "the receipt reads the far record standing").toBe(head);
    expect(f.fired.filter((e) => e["listenable"] === CROSS_LISTENABLE), "the answer home crosses nothing again").toHaveLength(1);
    expect(h.fired.filter((e) => e["listenable"] === ARRIVAL_LISTENABLE), "one answer per head").toHaveLength(1);

    // The next head crosses once more, and answers once more.
    forge.set(STREAM, { title: STREAM, breath: "om" });
    f.change({ [STREAM]: { modified: true } });
    const next = f.fired.filter((e) => e["listenable"] === CROSS_LISTENABLE);
    expect(next).toHaveLength(2);
    noiCarries(next[1]!, wikis);
    noiCarries(h.fired.filter((e) => e["listenable"] === ARRIVAL_LISTENABLE)[1]!, wikis);
    expect(forge.get(MSG)?.["crossed"]).toBe(sourceHead({ title: STREAM, breath: "om" }));
  });

  test("THE RECEIPT CROSSES AS ITS OWN RECORD: the answer home never writes the msg's title, and the origin lays `crossed` in its own engine", () => {
    // noi.lands.the-far-record: live, the answer's put ran against a replica the origin's msg had not reached, CREATED the msg's
    // title as `{title, crossed}` beside the origin's own creation, and one object won whole (`fired` or `crossed` lost).
    const forge: Store = new Map([[CARRIER, { title: CARRIER, text: WIRE }], [STREAM, { title: STREAM, breath: "om" }]]);
    const home: Store = new Map([[SHRINE, { title: SHRINE }]]);
    const h = stand(home, "default");
    const f = stand(forge, "forge");
    const wikis = { forge: { store: forge, change: f.change }, default: { store: home, change: h.change } };
    forge.set(STREAM, { title: STREAM, breath: "hum" });
    f.change({ [STREAM]: { modified: true } });
    const head = sourceHead({ title: STREAM, breath: "hum" });
    noiCarries(f.fired.filter((e) => e["listenable"] === CROSS_LISTENABLE)[0]!, wikis);
    const answer = h.fired.filter((e) => e["listenable"] === ARRIVAL_LISTENABLE)[0]!;
    expect((answer["args"] as { title: string }).title, "the answer lands beside the msg, never on it").toBe(receiptTitleOf(MSG));
    const before = { ...forge.get(MSG)! };
    noiCarries(answer, wikis);
    expect(forge.get(receiptTitleOf(MSG)), "the receipt: one field, one creator").toEqual({ title: receiptTitleOf(MSG), crossed: head });
    expect(forge.get(MSG), "the origin's own pass laid `crossed` over its msg whole").toEqual({ ...before, crossed: head });
    expect(msgOfReceipt(receiptTitleOf(MSG))).toBe(MSG);
    expect(msgOfReceipt(MSG), "a msg names no receipt").toBeNull();
    expect(arrivalAnswer(receiptTitleOf(MSG), { "from-space": "default", "caused-by": head }), "a receipt never answers").toBeNull();
  });

  test("a receipt lays only the head the msg fired, once; a receipt with no msg standing lays nothing", () => {
    const store = new Map<string, Record<string, unknown>>([[MSG, { title: MSG, fired: "h2" }], [receiptTitleOf(MSG), { title: receiptTitleOf(MSG), crossed: "h1" }]]);
    const wiki = { fields: (t: string) => store.get(t), put: (f: Record<string, unknown>) => { store.set(String(f["title"]), f); } };
    expect(landReceipts(wiki, [receiptTitleOf(MSG)]), "an older head's receipt lays nothing").toEqual([]);
    store.set(receiptTitleOf(MSG), { title: receiptTitleOf(MSG), crossed: "h2" });
    expect(landReceipts(wiki, [receiptTitleOf(MSG)])).toEqual([MSG]);
    expect(store.get(MSG)).toEqual({ title: MSG, fired: "h2", crossed: "h2" });
    expect(landReceipts(wiki, [MSG, receiptTitleOf(MSG)]), "once").toEqual([]);
    store.delete(MSG);
    expect(landReceipts(wiki, [receiptTitleOf(MSG)]), "no msg, nothing laid").toEqual([]);
  });

  test("A FIRE WITH NO ARRIVAL READS AS SUCH: the msg names `fired` and never `crossed`", () => {
    const forge: Store = new Map([[CARRIER, { title: CARRIER, text: WIRE }], [STREAM, { title: STREAM, breath: "om" }]]);
    const f = stand(forge, "forge");
    forge.set(STREAM, { title: STREAM, breath: "hum" });
    f.change({ [STREAM]: { modified: true } });
    expect(forge.get(MSG)?.["fired"]).toBe(sourceHead({ title: STREAM, breath: "hum" }));
    expect(forge.get(MSG)?.["crossed"]).toBeUndefined();
  });

  test("RED WITHOUT THE GRANT: no triad, no delivery (the pointer names no wire, and none needs to)", () => {
    const forge: Store = new Map([[CARRIER, { title: CARRIER, text: WIRE }], [STREAM, { title: STREAM, breath: "om" }]]);
    const f = stand(forge, "forge", { triad: false });
    forge.set(STREAM, { title: STREAM, breath: "hum" });
    f.change({ [STREAM]: { modified: true } });
    expect(forge.has(MSG)).toBe(false);
  });

  test("RED: A WORD THAT LEADS NOWHERE ANSWERS HOME: the origin reads `unreached`, and the next head crosses once the word leads somewhere", async () => {
    const wire = `<<~ papalohe from=\`${STREAM}\` to=\`lar://garden/ha.ka.ba/shrine/spirit/iris-sprite-awakens\` listenable=\`moved\` subscribable=\`fold\`>>`;
    const forge: Store = new Map([[CARRIER, { title: CARRIER, text: wire }], [STREAM, { title: STREAM, breath: "om" }]]), garden: Store = new Map();
    const f = stand(forge, "forge");
    let mine = bookOf();
    const stores: Record<string, Store> = { forge, [idOf("garden")]: garden };
    const put = carriesCrossings({ wikisOf: async () => ({ slugs: ["forge"], handed: [], mine }) } as never, async (args) => {
      const { recipe, title, fields } = args as CrossingEvent["args"], far = stores[recipe];
      if (far === undefined) throw new VerbRefusal("no-such-wiki", recipe);
      far.set(title, { ...fields, title });
      if (far === forge) f.change({ [title]: { modified: true } });
      return {};
    });
    const turn = async (breath: string): Promise<string> => {
      forge.set(STREAM, { title: STREAM, breath });
      f.change({ [STREAM]: { modified: true } });
      const event = f.fired.filter((e) => e["listenable"] === CROSS_LISTENABLE).at(-1)!;
      await put(event["args"] as never, { invocation: { listenable: CROSS_LISTENABLE } } as never).catch((fault: Error) => { expect(fault).toBeInstanceOf(VerbRefusal); });
      return sourceHead({ title: STREAM, breath });
    };
    const first = await turn("hum");
    expect(forge.get(MSG)).toMatchObject({ place: "garden", fired: first, unreached: unreachedMark("garden", first) });
    mine = bookOf("garden");
    const next = await turn("om");
    expect(garden.get(MSG)).toMatchObject({ "caused-by": next, "from-space": "forge" });
    expect(forge.get(MSG)).toMatchObject({ fired: next });
    expect(forge.get(MSG)).not.toHaveProperty("unreached");
  });

  test("NO CROSSING HAND: kilo standing without its cross port lands the msg with `place` and fires nothing", () => {
    const forge: Store = new Map([[CARRIER, { title: CARRIER, text: WIRE }], [STREAM, { title: STREAM, breath: "om" }]]);
    const f = stand(forge, "forge", { cross: false });
    forge.set(STREAM, { title: STREAM, breath: "hum" });
    f.change({ [STREAM]: { modified: true } });
    expect(forge.get(MSG)?.["place"]).toBe("default");
    expect(forge.get(MSG)?.["fired"]).toBeUndefined();
    expect(f.fired.filter((e) => e["listenable"] === CROSS_LISTENABLE)).toEqual([]);
  });

  test("CONTROL: a wire inside one wiki lands no place, and the pass fires nothing", () => {
    const A = "lar:///t/carrier#a", B = "lar:///t/carrier#b";
    const store: Store = new Map([["lar:///t/carrier", { title: "lar:///t/carrier", text: `<<~ papalohe from=\`${A}\` to=\`${B}\` listenable=\`Lit\` subscribable=\`Ring\`>>` }],
      [A, { title: A }], [B, { title: B }]]);
    const f = stand(store, "forge");
    store.set(A, { title: A, state: "lit" });
    f.change({ [A]: { modified: true } });
    const msg = papaloheMsgTitle({ fromUri: A, toUri: B, listenable: "Lit", subscribable: "Ring" });
    expect(store.get(msg)?.["place"]).toBeUndefined();
    expect(f.fired.filter((e) => e["listenable"] === CROSS_LISTENABLE || e["listenable"] === ARRIVAL_LISTENABLE)).toEqual([]);
  });

  test("the crossing carries every carried field and leaves home what stays home", () => {
    const msg = { title: "lar:///x/msg/hear/1", place: "default", "caused-by": "h", "msg-to": "lar:///x", note: "n", about: "a", text: "t", created: "c", modified: "m", answered: "x", "from-space": "spoofed" };
    const ask = crossingAsk("lar:///x/msg/hear/1", msg, "forge");
    expect(ask).toMatchObject({ args: { fields: { note: "n", about: "a", "from-space": "forge" } } });
    const fields = (ask as { args: { fields: Record<string, string> } }).args.fields;
    for (const k of ["title", "place", "text", "created", "modified", "answered"]) expect(fields, k).not.toHaveProperty(k);
  });

  test("the crossing and the arrival ask only of a papalohe msg, once per head", () => {
    const names = bookReader({ mine: null, house: ["default", "forge"] }), spaceOf = (word: string) => placeAt(word, names);
    const msg = { place: "default", "caused-by": "h", "msg-to": "lar:///x" };
    expect(crossingAsk("lar:///x/msg/fold/1", msg, "forge")).toMatchObject({ args: { recipe: "default", fields: { "from-space": "forge" } } });
    expect(crossingAsk("lar:///x/msg/fold/1", { ...msg, fired: "h" })).toBeNull();
    expect(crossingAsk("lar:///x/msg/fold/1", { ...msg, crossed: "h" })).toBeNull();
    expect(crossingAsk("lar:///x/other", msg)).toBeNull();
    const { args } = crossingAsk("lar:///x/msg/fold/1", { ...msg, place: "elsewhere" }, "forge")!;
    expect(crossingRead(args, spaceOf)).toBeNull();
    expect(unreachedAnswer(args)).toEqual({ recipe: "forge", title: "lar:///x/msg/fold/1/crossed", fields: { unreached: "elsewhere @ h" } });
    const arrived = { "from-space": "forge", "caused-by": "h", "msg-to": "lar:///x" };
    expect(arrivalAnswer("lar:///x/msg/fold/1", arrived)).toMatchObject({ listenable: ARRIVAL_LISTENABLE, args: { recipe: "forge", fields: { crossed: "h" } } });
    expect(arrivalAnswer("lar:///x/msg/fold/1", { ...arrived, answered: "h" })).toBeNull();
    expect(arrivalAnswer("lar:///x/msg/fold/1", { ...arrived, place: "default" }), "a msg still at its origin answers nothing").toBeNull();
  });
});

test("a changed page no wire leaves asks the graph alone: its words never read, so a wave of plain pages hashes nothing", () => {
  const wiki = { fields: () => { throw new Error("the pass read a page no wire leaves"); }, put: () => { throw new Error("the pass wrote"); } };
  expect(deliverWires(wiki, { bindingsFrom: () => [] }, "lar:///ha.ka.ba/notes/plain")).toEqual([]);
});

test("a msg's end keeps three terms, and a speaker's session names no wiki", () => {
  for (const loose of ["lar:///notes/x", "lar://forge/ha.ka/x", "kahu:lar://forge/a.b.c.d/x"]) expect(isAddress(loose), loose).toBe(false);
  expect(isAddress(SHRINE_FAR) && isAddress(`kahu:${SHRINE_FAR}`) && isAddress(SHRINE)).toBe(true);
  expect(isAddress("lar://mara:operator@crossroads/operator.weighs.deps")).toBe(false);
});

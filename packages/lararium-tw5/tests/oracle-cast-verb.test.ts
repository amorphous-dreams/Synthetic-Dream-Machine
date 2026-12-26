/**
 * oracle-cast-verb — the `oracle-cast` verb every vessel answers: a cast stands as an ACT that lands once as the record of one consultation
 * under `casts/`, through the meme door's own gate, its slots read from canon (the carrier's `#/record` calls
 * api/pono/oracle-record#/record; the rig stands both slots from the canon files themselves), and answers the cast with the
 * readings the wiki holds for it. The coins draw through the platform's entropy door, or a person types six. The caller
 * names the time; the verb reads no clock. The record's shape reads from the carrier the target's stack seats (a bare-root
 * carrier above the seat answers in canon's place), then the baked pack as the floor, and the answer names the carrier slot
 * that shaped it; `by` names the library shelf whose index declares the method, read through the library wiki
 * (`recipe: library`), a wiki of its own beside the one the cast lands in. Each reading's BODY serves by cid: the shelf's
 * index (`lar:///ha.ka.ba/lares/library/<kind>`, read through the library wiki) names the cid, the island's `resolveByCid`
 * answers the bytes (the vessel serves them from the library realm's git head), and the verb re-hashes them before a word reads.
 */
import { readFileSync } from "node:fs";
import { describe, test, expect } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { type Verb } from "@lararium/mesh/verb-tiddler";
import { ORACLE_THROW_STANDS, askingCastTitle, askingId, dieReadingTitle, readingTitle } from "@lararium/mesh/oracle-cast";
import { RECORD_SLOT, ORACLE_AFFORDANCE, ORACLE_CARRIER, kaheaTarget, recordSlots, parseHasLines } from "@lararium/mesh/oracle-record";
import { libraryIndexTitle, renderIndexPage, renderShelfCatalogue, type LibraryEntryMeta } from "@lararium/mesh/library-tier";
import { niUriSha256FromHex, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeTiddlerGetReactor } from "../src/tiddler-verbs.js";
import { bookedAsker, makeDieDraw, makeOracleCastReactor, type PackedConsult } from "../src/oracle-cast-verb.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const DAEMON = bagUri("daemon");
const LIBRARY_BAG = bagUri("library");
const WORKING_POINTER = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";
const AT = "2026-11-20T23:15:02.123Z";
/** Every cast ROOT standing (a cast meme's slot records carry `#/` in their titles and stay out). */
const CAST_ROOTS = "[prefix[lar:///ha.ka.ba/lares/oracle/casts/]!regexp[#/]]";

/** One ahu slot of a canon carrier, read off the checkout's own file: the rig stands canon's words, never a copy. */
function canonSlot(rel: string, slot: string): string {
  // `afford/<bearing>.mem` names a carrier, which rests at its bearing at the bag's top.
  const text = readFileSync(new URL(rel.startsWith("afford/") ? `../../../bags/lararium/${rel.slice("afford/".length)}` : `../../../bags/lararium/ha.ka.ba/lares/${rel}`, import.meta.url), "utf8");
  const open = text.indexOf(`<<~ ahu slot=\`${slot}\`>>`);
  if (open < 0) throw new Error(`canon ${rel} carries no ${slot}`);
  const body = text.indexOf("\n", open) + 1;
  return text.slice(body, text.indexOf("<<~/ahu>>", body)).trim();
}
const CARRIER_RECORD = canonSlot("afford/library.oracle.speaks.mem", RECORD_SLOT);
const LOOP_CALL = kaheaTarget(CARRIER_RECORD)!;
const RECORD_ENTRIES = canonSlot("api/pono/oracle-record.mem", RECORD_SLOT);
const SLOT_NAMES = recordSlots(parseHasLines(RECORD_ENTRIES)).map((s) => s.name);
/** The record entries as the bake resolves them into the pack: the law slot's `has` lines. */
const PACKED_RECORD = RECORD_ENTRIES.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("<<has "));
const SHELVES = {
  "e-jing": { title: "lar:///ha.ka.ba/lares/library/oracles/e-jing/index", method: "three-coins" },
  doa: { title: "lar:///ha.ka.ba/lares/library/oracles/doa/index", method: "three-coins" },
};
/** A pack seated for the rig: the shelves alone by default, so the record shape reads from the wiki the rig stands. */
const seated = (pack: Partial<PackedConsult> | null): (() => Promise<PackedConsult | null>) =>
  async () => (pack === null ? null : { record: [], shelves: SHELVES, ...pack });

const ctxOf = (composite: CompositeStore): VerbContext => ({
  daemon: composite,
  invocation: { requestId: "r", title: "t", action: "oracle-cast", args: {}, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "" } as unknown as Verb,
  cap: async () => ({ ok: true }),
} as VerbContext);

/** One reading's body as the shelf rests it: a carrier whose root names its credit and whose `#/reading` slot holds its words. */
function readingBody(title: string, words: string): Uint8Array {
  return new TextEncoder().encode([
    "<<!DOCTYPE type=`memetic-wikitext+tiddlywiki` spec=`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`>>", "",
    `<<^ code=\`&#x0001;\` from=\`?\` to=\`${title}\`>>`, "<<^ code=`&#x0002;`>>", "",
    "```toml meta", 'attribution = "DOA"', 'caption = "15. Turn Me On Dead Man"', 'license = "Kopyleft 2022"', 'source = "DOA.html"',
    `title = "${title}"`, 'type = "text/memetic-wikitext+tiddlywiki"', "```", "",
    `<<~ ahu slot=\`#/reading\`>>\n\n${words}\n\n<<~/ahu>>`, "", "<<^ code=`&#x0003;`>>", "", "<<^ code=`&#x0004;` to=`?`>>", "",
  ].join("\n"));
}

/** One shelf's index record as the library wiki holds it, naming the catalogue its house serves by cid. */
const CATALOGUES = new Map<string, Uint8Array>();
function shelfPage(kind: string, entries: readonly LibraryEntryMeta[]): string {
  const bytes = new TextEncoder().encode(renderShelfCatalogue(kind, entries)), cid = sha256HexBytesSync(bytes);
  CATALOGUES.set(cid, bytes);
  return renderIndexPage(kind, niUriSha256FromHex(cid));
}

/** The doa shelf's index record: its catalogue's one line names the body's cid. */
function doaIndex(body: Uint8Array): Record<string, string> {
  const cid = sha256HexBytesSync(body);
  const text = shelfPage("oracles/doa", [{ cid, name: "hexagram-15.mem", kind: "oracles/doa", size: body.byteLength, mediaType: "text/plain", integrity: niUriSha256FromHex(cid), rests: { realm: "library", commit: "a".repeat(40), path: "shelves/oracles/doa/hexagram-15.mem" } }]);
  return { title: libraryIndexTitle("oracles/doa"), text };
}

describe.skipIf(wikiSkip)(`oracle-cast — a cast writes its result as a tiddler${skipNote}`, () => {
  async function rig(opts: { canon?: boolean; herm?: Array<Record<string, string>>; hermBag?: string; packed?: () => Promise<PackedConsult | null>; extra?: Array<Record<string, string>>; library?: Array<Record<string, string>>; bodies?: Uint8Array[] } = {}) {
    const doa15 = readingTitle("doa", 15);
    const record = opts.canon === false ? [] : [
      { title: ORACLE_CARRIER, text: "" },
      { title: `${ORACLE_CARRIER}${RECORD_SLOT}`, text: CARRIER_RECORD },
      { title: LOOP_CALL.uri, text: "" },
      { title: `${LOOP_CALL.uri}${LOOP_CALL.slot ?? RECORD_SLOT}`, text: RECORD_ENTRIES },
    ];
    const engine = await bootTestWiki({ tiddlers: [
      ...record,
      { title: WORKING_POINTER, text: DAEMON },
      ...(opts.extra ?? []),
    ] });
    // THE LIBRARY WIKI: each shelf's index rests in the library realm's bag, a wiki of its own the consult reads; the BODIES serve
    // by cid through `resolveByCid`, as the vessel serves them from the realm's git head. The wiki's own reading record carries
    // other words, so a reading that answers them would read off the wrong road.
    const bodies = new Map<string, Uint8Array>();
    const body = readingBody(doa15, "! 15\n\nA reading.");
    bodies.set(sha256HexBytesSync(body), body);
    for (const extra of opts.bodies ?? []) bodies.set(sha256HexBytesSync(extra), extra);
    const library = await bootTestWiki({ tiddlers: [
      { title: WORKING_POINTER, text: LIBRARY_BAG },
      doaIndex(body),
      { title: doa15, caption: "a stale wiki record" },
      { title: `${doa15}#/reading`, text: "words the wiki holds, never the body" },
      ...(opts.library ?? []),
    ] });
    /** A new body for doa 15: its bytes serve by their own cid, and the index line moves to name it. */
    const reseat = (words: string): void => {
      const next = readingBody(doa15, words);
      bodies.set(sha256HexBytesSync(next), next);
      library.wiki.addTiddler(doaIndex(next));
    };
    const resolveByCid = async (cid: string): Promise<Uint8Array | null> => bodies.get(cid) ?? CATALOGUES.get(cid) ?? null;
    const libraryComposite = new CompositeStore();
    libraryComposite.addLayer({ bagId: LIBRARY_BAG, store: new MemoryTiddlerStore(LIBRARY_BAG), writable: false });
    const composite = new CompositeStore();
    composite.addLayer({ bagId: DAEMON, store: new MemoryTiddlerStore(DAEMON), writable: true });
    for (const tiddler of [...record, ...(opts.extra ?? [])]) await composite.storeForBag(DAEMON)!.put({ tiddler: tiddler as never, meta: {} }, { kind: "canon-hydrate", receipt: "test" } as never);
    const consult = { packed: opts.packed ?? seated({}) };
    // THE LIBRARY ANSWERS AT HOME: its own island's get serves every shelf, and this island stands no engine of it.
    const herm = opts.herm === undefined ? null : await bootTestWiki({ tiddlers: [{ title: WORKING_POINTER, text: DAEMON }, ...opts.herm] });
    const hermComposite = new CompositeStore(), hermBag = opts.hermBag ?? DAEMON;
    for (const tiddler of opts.herm ?? []) {
      if (hermComposite.storeForBag(hermBag) === null) hermComposite.addLayer({ bagId: hermBag, store: new MemoryTiddlerStore(hermBag), writable: false });
      await hermComposite.storeForBag(hermBag)!.put({ tiddler: tiddler as never, meta: {} }, { kind: "canon-hydrate", receipt: "test" } as never);
    }
    const atHome = makeTiddlerGetReactor({ composite, tw5: engine, wikis: { of: async (slug: string) => (slug === "library" ? { tw5: library, composite: libraryComposite } : slug === "herm" && herm !== null ? { tw5: herm, composite: hermComposite } : null) } });
    const wikis = { of: async (slug: string) => { if (slug === "library") throw new Error("a second library engine composed here"); return null; }, get: atHome };
    return { engine, library, bodies, reseat, draw: makeDieDraw({ composite, tw5: engine, wikis, resolveByCid }, consult), cast: makeOracleCastReactor({ composite, tw5: engine, wikis, resolveByCid }, consult), ctx: ctxOf(composite) };
  }

  const refusalOf = async (r: Awaited<ReturnType<typeof rig>>, args: Record<string, unknown>): Promise<{ reason: string; message: string }> => {
    try { await r.cast(args, r.ctx); return { reason: "ran", message: "" }; }
    catch (e) { return isVerbRefusal(e) ? { reason: e.reason, message: e.message } : { reason: String(e), message: String(e) }; }
  };

  test("RED: an operator's typed throw writes one cast tiddler naming method, entropy, lines, both hexagrams, caster and time", async () => {
    const r = await rig();
    const out = await r.cast({ recipe: "default", coins: [8, 8, 9, 6, 8, 8], caster: "operator", at: AT, nonce: "n1" }, r.ctx);
    const intent = askingId({ asker: bookedAsker(r.ctx), nonce: "n1", coins: [8, 8, 9, 6, 8, 8] });
    expect(out).toMatchObject({ band: "answered", intent, decision: "put", created: true, title: askingCastTitle(intent) });
    const fields = r.engine.wiki.getTiddler(String(out["title"]))!.fields as Record<string, unknown>;
    expect(fields).toMatchObject({
      method: "three-coins", entropy: "operator:three-coins", lines: "8 8 9 6 8 8", changing: "3 4",
      primary: "15", relating: "16", caster: "operator", "cast-at": AT,
    });
    expect(fields["tags"]).toEqual(["oracle/cast", ORACLE_AFFORDANCE]);
    expect(String(fields["text"])).toContain(ORACLE_THROW_STANDS);
    expect(out["note"]).toBe(ORACLE_THROW_STANDS);
  });

  test("the answer carries the readings the wiki holds, and names the ones it holds none of", async () => {
    const r = await rig();
    const out = await r.cast({ recipe: "default", coins: "889688", caster: "operator", at: AT }, r.ctx);
    const readings = out["readings"] as Array<Record<string, unknown>>;
    expect(readings.map((x) => x["title"])).toEqual([
      readingTitle("doa", 15), readingTitle("e-jing", 15), readingTitle("doa", 16), readingTitle("e-jing", 16),
    ]);
    expect(readings[0]).toMatchObject({ caption: "15. Turn Me On Dead Man", license: "Kopyleft 2022", text: "! 15\n\nA reading." });
    expect(readings[1]).toMatchObject({ absent: true });
    expect(String(out["text"])).toContain("Hexagram 15");
  });

  test("RED: a reading's body serves by cid and re-hashes: bytes that miss their cid read absent, never the wiki's record", async () => {
    const r = await rig();
    const [cid] = [...r.bodies.keys()];
    r.bodies.set(cid!, new TextEncoder().encode("bytes that miss their cid"));
    const out = await r.cast({ recipe: "default", coins: "889688", caster: "operator", at: AT }, r.ctx);
    const readings = out["readings"] as Array<Record<string, unknown>>;
    expect(readings[0]).toMatchObject({ absent: true });
    expect(JSON.stringify(readings)).not.toContain("words the wiki holds");
  });

  test("a house cast draws through the platform's entropy door and says so", async () => {
    const r = await rig();
    const out = await r.cast({ recipe: "default", caster: "agent", at: AT }, r.ctx);
    const cast = out["cast"] as Record<string, unknown>;
    expect(cast["entropy"]).toBe("platform:crypto.getRandomValues");
    expect((cast["lines"] as number[]).length).toBe(6);
    expect(r.engine.wiki.getTiddler(String(out["title"]))!.fields["entropy"]).toBe("platform:crypto.getRandomValues");
  });

  test("one asking, one throw: the same asking again answers the standing cast, at any later time, and draws nothing", async () => {
    const r = await rig();
    const first = await r.cast({ recipe: "default", caster: "operator", asking: "which road first?", at: AT }, r.ctx);
    const again = await r.cast({ recipe: "default", caster: "operator", asking: "which road first?", at: "2031-01-01T00:00:00.000Z" }, r.ctx);
    expect(first).toMatchObject({ band: "answered", replayed: false, created: true });
    expect(again).toMatchObject({ band: "answered", replayed: true, created: false, title: first["title"], intent: first["intent"] });
    expect((again["cast"] as Record<string, unknown>)["lines"]).toEqual((first["cast"] as Record<string, unknown>)["lines"]);
    expect((again["cast"] as Record<string, unknown>)["at"]).toBe(AT);
    expect(r.engine.wiki.filterTiddlers(CAST_ROOTS)).toEqual([first["title"]]);
  });

  test("another booked asker, other words, or a fresh nonce stands as another asking and throws its own cast", async () => {
    const r = await rig();
    const base = { recipe: "default", caster: "operator", asking: "which road first?", at: AT };
    const other = { ...r.ctx, presenter: "0x" + "cd".repeat(32) } as VerbContext;
    const titles = new Set<unknown>();
    titles.add((await r.cast(base, r.ctx))["title"]);
    titles.add((await r.cast(base, other))["title"]);
    titles.add((await r.cast({ ...base, asking: "which road last?" }, r.ctx))["title"]);
    titles.add((await r.cast({ ...base, nonce: "fresh-1", fresh: true }, r.ctx))["title"]);
    expect(titles.size).toBe(4);
  });

  test("the throw stands against the asker's own words: a caller-named caster or a trivial edit replays it", async () => {
    const r = await rig();
    const first = await r.cast({ recipe: "default", caster: "operator", asking: "which road first?", at: AT }, r.ctx);
    for (const edit of [{ caster: "someone else" }, { asking: "Which  road FIRST" }, { asking: "which road first?!." }]) {
      const again = await r.cast({ recipe: "default", caster: "operator", asking: "which road first?", at: AT, ...edit }, r.ctx);
      expect(again).toMatchObject({ band: "answered", replayed: true, title: first["title"] });
    }
  });

  test("a seat's own nonce re-rolls nothing: it answers asks with the person's line, and nothing moves", async () => {
    const r = await rig();
    const seat = { ...r.ctx, asker: "seat" } as VerbContext;
    for (const extra of [{ nonce: "n1" }, { nonce: "n2", asking: "which road first?" }]) {
      const out = await r.cast({ recipe: "default", caster: "agent", at: AT, ...extra }, seat);
      expect(out).toMatchObject({ band: "asks", decision: "asks" });
      expect(String((out["asks"] as Record<string, unknown>)["answer"])).toContain("fresh=true");
    }
    expect(r.engine.wiki.filterTiddlers("[prefix[lar:///ha.ka.ba/lares/oracle/casts/]]")).toEqual([]);
  });

  test("two worn faces key apart: the same words from each throw their own cast", async () => {
    const r = await rig();
    const face = (ordinal: number, presenter: string): VerbContext => ({ ...r.ctx, asker: "seat", worn: { ordinal, presenter } } as VerbContext);
    const one = await r.cast({ recipe: "default", asking: "which road first?", at: AT }, face(0, "0x" + "01".repeat(32)));
    const two = await r.cast({ recipe: "default", asking: "which road first?", at: AT }, face(1, "0x" + "02".repeat(32)));
    expect(one["title"]).not.toBe(two["title"]);
    expect(bookedAsker(face(0, "a"))).not.toBe(bookedAsker(face(1, "b")));
  });

  test("a seat's bare cast asks for its query first: nothing moves, and the cure names asking=", async () => {
    const r = await rig();
    const seat = { ...r.ctx, asker: "seat" } as VerbContext;
    const out = await r.cast({ recipe: "default", caster: "agent", at: AT }, seat);
    expect(out).toMatchObject({ band: "asks", decision: "asks" });
    expect(String((out["asks"] as Record<string, unknown>)["answer"])).toContain("asking=");
    expect(r.engine.wiki.filterTiddlers("[prefix[lar:///ha.ka.ba/lares/oracle/casts/]]")).toEqual([]);
  });

  test("a bare cast (no asking, nonce or seed) mints its own nonce: two bare casts stand as two", async () => {
    const r = await rig();
    const one = await r.cast({ recipe: "default", caster: "operator", at: AT }, r.ctx);
    const two = await r.cast({ recipe: "default", caster: "operator", at: AT }, r.ctx);
    expect(one["title"]).not.toBe(two["title"]);
  });

  test("a seed throws the same coins for the same seed, and the record names the seed's digest", async () => {
    const r = await rig();
    const a = await r.cast({ recipe: "default", caster: "operator", asking: "q1", seed: "kahiko", at: AT }, r.ctx);
    const b = await r.cast({ recipe: "default", caster: "operator", asking: "q2", seed: "kahiko", at: AT }, r.ctx);
    expect((a["cast"] as Record<string, unknown>)["lines"]).toEqual((b["cast"] as Record<string, unknown>)["lines"]);
    expect(String((a["cast"] as Record<string, unknown>)["entropy"])).toMatch(/^seed:sha256:[0-9a-f]{16}$/);
  });

  test("a seat's fresh throw or seed answers `asks`: a person's hand gives it, and nothing moves", async () => {
    const r = await rig();
    const seat = { ...r.ctx, asker: "seat" } as VerbContext;
    for (const extra of [{ fresh: true, nonce: "n" }, { seed: "kahiko" }]) {
      const out = await r.cast({ recipe: "default", caster: "agent", asking: "which road first?", at: AT, ...extra }, seat);
      expect(out).toMatchObject({ band: "asks", decision: "asks" });
      expect(String((out["asks"] as Record<string, unknown>)["answer"])).toContain("lares oracle cast");
    }
    expect(r.engine.wiki.filterTiddlers("[prefix[lar:///ha.ka.ba/lares/oracle/casts/]]")).toEqual([]);
    const plain = await r.cast({ recipe: "default", caster: "agent", asking: "which road first?", at: AT }, seat);
    expect(plain["band"]).toBe("answered");
  });

  test("the readings read labelled as-of the bytes they reflect, and the label moves only when they do", async () => {
    const r = await rig();
    const one = await r.cast({ recipe: "default", coins: "889688", caster: "operator", asking: "a", at: AT }, r.ctx);
    const two = await r.cast({ recipe: "default", coins: "889688", caster: "operator", asking: "b", at: AT }, r.ctx);
    expect(String(one["asOf"])).toMatch(/^[0-9a-f]{16}$/);
    expect(two["asOf"]).toBe(one["asOf"]);
    r.reseat("! 15\n\nAnother reading.");
    const three = await r.cast({ recipe: "default", coins: "889688", caster: "operator", asking: "c", at: AT }, r.ctx);
    expect(three["asOf"]).not.toBe(one["asOf"]);
  });

  test("the verb reads no clock: a call naming no time refuses, and bad coins refuse by name", async () => {
    const r = await rig();
    const why = async (args: Record<string, unknown>): Promise<string> => {
      try { await r.cast(args, r.ctx); return "ran"; } catch (e) { return isVerbRefusal(e) ? e.reason : String(e); }
    };
    expect(await why({ recipe: "default", caster: "operator" })).toBe("oracle-cast-untimed");
    expect(await why({ recipe: "default", caster: "operator", at: AT, coins: "7,7,7" })).toBe("oracle-cast-coins");
    expect(await why({ recipe: "default", caster: "operator", at: AT, coins: [7, 7, 7, 7, 7, 5] })).toBe("oracle-cast-coins");
  });

  test("RED: a seat's typed coins answer asks: a seat never picks the figure, and nothing moves", async () => {
    const r = await rig();
    const seat = { ...r.ctx, asker: "seat" } as VerbContext;
    const out = await r.cast({ recipe: "default", caster: "agent", asking: "which road first?", coins: [9, 9, 9, 9, 9, 9], at: AT }, seat);
    expect(out).toMatchObject({ band: "asks", decision: "asks" });
    expect(String((out["asks"] as Record<string, unknown>)["answer"])).toContain("coins=");
    expect(r.engine.wiki.filterTiddlers("[prefix[lar:///ha.ka.ba/lares/oracle/casts/]]")).toEqual([]);
  });

  test("RED: the cast lands as the record of one consultation whose slots read from canon: ground, question, figure, readings; the seat owes nothing", async () => {
    const r = await rig();
    const out = await r.cast({
      recipe: "default", caster: "operator", coins: "889688", asking: "which lane first?", at: AT,
      uncertain: "two leans, neither grounded", ground: ["lar:///ha.ka.ba/memory/plan/x", "spirit/lane"],
    }, r.ctx);
    expect(out).toMatchObject({ band: "answered", created: true, replayed: false, uncertain: "two leans, neither grounded" });
    const title = String(out["title"]);
    const slots = out["slots"] as Array<{ slot: string }>;
    expect(slots.map((s) => s.slot)).toEqual(SLOT_NAMES);
    const slotText = (name: string): string => String(r.engine.wiki.getTiddler(`${title}${name}`)?.fields["text"] ?? "");
    expect(slotText(SLOT_NAMES[0]!)).toContain("lar:///ha.ka.ba/memory/plan/x");
    expect(slotText(SLOT_NAMES[1]!)).toContain("two leans, neither grounded");
    // The cast points at the library (2a1945b3b): the reading and its credit ride transclusions, never copies.
    const doa15 = "lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-15";
    expect(slotText(SLOT_NAMES[3]!)).toContain(`{{${doa15}#/reading}}`);
    expect(slotText(SLOT_NAMES[3]!)).toContain(`{{${doa15}!!license}}`);
    expect(slotText(SLOT_NAMES[3]!)).not.toContain("A reading.");
    expect(SLOT_NAMES.some((s) => slotText(s).includes("owed"))).toBe(false);
    expect((out["next"] as Record<string, unknown>)["append"]).toBeUndefined();
  });

  test("RED: a replay names the uncertainty the record kept, and the replay's own words never rewrite it", async () => {
    const r = await rig();
    const first = await r.cast({ recipe: "default", caster: "operator", asking: "which lane first?", uncertain: "the first words", ground: "a b", at: AT }, r.ctx);
    const again = await r.cast({ recipe: "default", caster: "operator", asking: "which lane first?", uncertain: "other words", at: AT }, r.ctx);
    expect(again).toMatchObject({ replayed: true, title: first["title"], uncertain: "the first words", ground: ["a", "b"] });
    expect(String(r.engine.wiki.getTiddler(`${String(first["title"])}${SLOT_NAMES[1]}`)?.fields["text"])).not.toContain("other words");
  });

  test("RED: a target wiki with no record entries still casts: the shape reads from the baked pack, and the cast lands in the target", async () => {
    const r = await rig({ canon: false, packed: seated({ record: PACKED_RECORD }) });
    const out = await r.cast({ recipe: "default", caster: "operator", coins: "889688", asking: "which lane first?", uncertain: "two leans", ground: ["lar:///x/y"], at: AT }, r.ctx);
    expect(out).toMatchObject({ band: "answered", created: true, by: "e-jing", method: "three-coins" });
    expect((out["slots"] as Array<{ slot: string }>).map((s) => s.slot)).toEqual(SLOT_NAMES);
    expect(String(r.engine.wiki.getTiddler(`${String(out["title"])}${SLOT_NAMES[1]}`)?.fields["text"])).toContain("two leans");
    expect(r.engine.wiki.filterTiddlers(CAST_ROOTS)).toEqual([out["title"]]);
  });

  test("RED: by names the shelf: doa casts under its own asking, and the default shelf keys the id every earlier cast kept", async () => {
    const r = await rig();
    const ejing = await r.cast({ recipe: "default", caster: "operator", asking: "which road first?", at: AT }, r.ctx);
    const doa = await r.cast({ recipe: "default", caster: "operator", asking: "which road first?", jing: "oracle/doa/hexagram", at: AT }, r.ctx);
    expect(ejing).toMatchObject({ band: "answered", by: "e-jing", method: "three-coins", intent: askingId({ asker: bookedAsker(r.ctx), asking: "which road first?" }) });
    expect(doa).toMatchObject({ band: "answered", created: true, by: "doa", method: "three-coins" });
    expect(doa["intent"]).toBe(askingId({ asker: bookedAsker(r.ctx), asking: "which road first?", by: "doa" }));
    expect(doa["title"]).not.toBe(ejing["title"]);
    expect(r.engine.wiki.getTiddler(String(doa["title"]))!.fields["by"]).toBe("doa");
  });

  test("RED: a kind no shelf declares refuses oracle-shelf-unknown, naming the shelves that stand, and nothing moves", async () => {
    const r = await rig();
    const unknown = await refusalOf(r, { recipe: "default", caster: "operator", asking: "q", jing: "oracle/tarot/celtic-cross", at: AT });
    expect(unknown.reason).toBe("oracle-shelf-unknown");
    expect(unknown.message).toContain("doa (three-coins) · e-jing (three-coins)");
    expect(unknown.message).toContain("jing=oracle/e-jing/hexagram");
    expect((await refusalOf(r, { recipe: "default", caster: "operator", asking: "q", jing: "oracle/../e-jing", at: AT })).reason).toBe("oracle-jing-malformed");
    expect(r.engine.wiki.filterTiddlers("[prefix[lar:///ha.ka.ba/lares/oracle/casts/]]")).toEqual([]);
  });

  test("RED: a malformed jing refuses oracle-jing-malformed, naming the shelves that stand; a layout the method cannot lay refuses oracle-jing-layout; by has gone", async () => {
    const r = await rig();
    const bad = await refusalOf(r, { recipe: "default", caster: "operator", asking: "q", jing: "e-jing", at: AT });
    expect(bad.reason).toBe("oracle-jing-malformed");
    expect(bad.message).toContain("doa (three-coins) · e-jing (three-coins)");
    expect((await refusalOf(r, { recipe: "default", caster: "operator", asking: "q", jing: "oracle/e-jing/celtic-cross", at: AT })).reason).toBe("oracle-jing-layout");
    expect((await refusalOf(r, { recipe: "default", caster: "operator", asking: "q", by: "doa", at: AT })).reason).toBe("oracle-by-retired");
    expect(r.engine.wiki.filterTiddlers("[prefix[lar:///ha.ka.ba/lares/oracle/casts/]]")).toEqual([]);
  });

  test("RED: a shelf whose method the verb runs not yet refuses oracle-method-unrun; the library wiki's own shelf record answers first", async () => {
    const dice = "lar:///ha.ka.ba/lares/library/oracles/sdm-dice/index";
    const r = await rig({ library: [{ title: dice, method: "roll", text: "" }] });
    const unrun = await refusalOf(r, { recipe: "default", caster: "operator", asking: "q", jing: "oracle/sdm-dice/hexagram", at: AT });
    expect(unrun.reason).toBe("oracle-method-unrun");
    expect(unrun.message).toContain("`roll`");
    const r2 = await rig({ packed: seated({ shelves: { ...SHELVES, tarot: { title: "lar:///ha.ka.ba/lares/library/oracles/tarot/index", method: "draw" } } }) });
    expect((await refusalOf(r2, { recipe: "default", caster: "operator", asking: "q", jing: "oracle/tarot/celtic-cross", at: AT })).reason).toBe("oracle-method-unrun");
    expect(r.engine.wiki.filterTiddlers("[prefix[lar:///ha.ka.ba/lares/oracle/casts/]]")).toEqual([]);
  });

  test("RED: a carrier seated at the bare root with one more record slot shapes the act record in canon's place, and the answer's has line names it", async () => {
    const witness = "<<has entity=`slot` name=`#/witness` params=`fills/uncertain ~ the uncertainty a working layer re-reads`>>";
    const r = await rig({ extra: [
      { title: ORACLE_AFFORDANCE, text: "" },
      { title: `${ORACLE_AFFORDANCE}${RECORD_SLOT}`, text: `${RECORD_ENTRIES}\n${witness}` },
    ] });
    const out = await r.cast({ recipe: "default", caster: "operator", coins: "889688", asking: "which lane first?", ground: ["lar:///x/y"], at: AT }, r.ctx);
    expect((out["slots"] as Array<{ slot: string }>).map((s) => s.slot)).toEqual([...SLOT_NAMES, "#/witness"]);
    expect(String(r.engine.wiki.getTiddler(`${String(out["title"])}#/witness`)?.fields["text"])).toContain("which lane first?");
    expect(out["carrier"]).toMatchObject({ carrier: `${ORACLE_AFFORDANCE}${RECORD_SLOT}`, bag: DAEMON });
    expect(String(out["has"])).toContain(`carrier/${ORACLE_AFFORDANCE}${RECORD_SLOT}`);
    expect(String(out["has"])).toContain(`carrier-bag/${DAEMON}`);
    // CONTROL: the canon seat answers where no bare root stands; the floor names the pack where the stack answers nothing.
    const canon = await rig();
    const seat = await canon.cast({ recipe: "default", caster: "operator", coins: "889688", asking: "which lane first?", at: AT }, canon.ctx);
    expect(seat["carrier"]).toMatchObject({ carrier: `${ORACLE_CARRIER}${RECORD_SLOT}`, bag: DAEMON });
    const floor = await rig({ canon: false, packed: seated({ record: PACKED_RECORD, carrier: ORACLE_CARRIER, hash: "sha256-floor" }) });
    const fell = await floor.cast({ recipe: "default", caster: "operator", coins: "889688", asking: "which lane first?", at: AT }, floor.ctx);
    expect(fell["carrier"]).toEqual({ carrier: `${ORACLE_CARRIER}${RECORD_SLOT}`, base: "sha256-floor" });
    expect(String(fell["has"])).not.toContain("bag/");
  });

  test.each(["lar:///ha.ka.ba/bags/floor", "lar:///ha.ka.ba/bags/lararium"])("RED: a wiki that holds no canon casts by the shape the herm holds, stamped %s", async (CANON) => {
    const r = await rig({ canon: false, hermBag: CANON, herm: [
      { title: ORACLE_CARRIER, text: "" },
      { title: `${ORACLE_CARRIER}${RECORD_SLOT}`, text: CARRIER_RECORD },
      { title: LOOP_CALL.uri, text: "" },
      { title: `${LOOP_CALL.uri}${LOOP_CALL.slot ?? RECORD_SLOT}`, text: RECORD_ENTRIES },
    ] });
    const out = await r.cast({ recipe: "default", caster: "operator", coins: "889688", asking: "whose shape?", at: AT }, r.ctx);
    expect(out).toMatchObject({ decision: "put", created: true, carrier: { carrier: `${ORACLE_CARRIER}${RECORD_SLOT}`, bag: CANON } });
  });

  test("RED: where the stack and the pack both answer no record entries, the cast refuses before any coin draws, and nothing moves", async () => {
    const r = await rig({ canon: false, packed: seated({ record: [] }) });
    let reason = "ran";
    try { await r.cast({ recipe: "default", caster: "operator", asking: "q", at: AT }, r.ctx); }
    catch (e) { reason = isVerbRefusal(e) ? e.reason : String(e); }
    expect(reason).toBe("oracle-record-unread");
    expect(r.engine.wiki.filterTiddlers("[prefix[lar:///ha.ka.ba/lares/oracle/casts/]]")).toEqual([]);
  });

  /** A die shelf as the library wiki holds it: the index record declares `die` and its sides, each face rests as a body the index names by cid. */
  function dieShelf(sides: number | null): { library: Array<Record<string, string>>; bodies: Uint8Array[] } {
    const bodies = [1, 2, 3, 4, 5, 6].map((n) => readingBody(dieReadingTitle("d6", n), `face ${n}: the die's own words`));
    const lines = bodies.map((body, i) => {
      const cid = sha256HexBytesSync(body);
      return { cid, name: `face-${i + 1}.mem`, kind: "oracles/d6", size: body.byteLength, mediaType: "text/plain", integrity: niUriSha256FromHex(cid), rests: { realm: "library", commit: "a".repeat(40), path: `shelves/oracles/d6/face-${i + 1}.mem` } };
    });
    return {
      bodies,
      library: [
        { title: "lar:///ha.ka.ba/lares/library/oracles/d6/index", method: "die", ...(sides === null ? {} : { sides: String(sides) }), text: "" },
        { title: libraryIndexTitle("oracles/d6"), text: shelfPage("oracles/d6", lines) },
      ],
    };
  }

  test("RED: a die shelf throws one face through the platform door, lands it as a record, answers the face's reading, and replays it for the same asking", async () => {
    const r = await rig(dieShelf(6));
    const out = await r.cast({ recipe: "default", caster: "agent", jing: "oracle/die/d6", asking: "turn s1:abc", at: AT }, r.ctx);
    const cast = out["cast"] as Record<string, unknown>;
    expect(out).toMatchObject({ band: "answered", by: "d6", method: "die", created: true, replayed: false });
    expect(cast).toMatchObject({ method: "die", entropy: "platform:crypto.getRandomValues", sides: 6 });
    const face = cast["face"] as number;
    expect(face).toBeGreaterThanOrEqual(1);
    expect(face).toBeLessThanOrEqual(6);
    expect(out["readings"]).toEqual([expect.objectContaining({ title: dieReadingTitle("d6", face), text: `face ${face}: the die's own words` })]);
    expect(r.engine.wiki.getTiddler(String(out["title"]))!.fields).toMatchObject({ method: "die", face: String(face), sides: "6", entropy: "platform:crypto.getRandomValues", by: "d6" });
    const again = await r.cast({ recipe: "default", caster: "agent", jing: "oracle/die/d6", asking: "Turn s1:abc.", at: "2031-01-01T00:00:00.000Z" }, r.ctx);
    expect(again).toMatchObject({ band: "answered", replayed: true, created: false, title: out["title"] });
    expect((again["cast"] as Record<string, unknown>)["face"]).toBe(face);
    expect(again["readings"]).toEqual(out["readings"]);
  });

  test("RED: a seeded die names its seed's digest and throws the same face for the same seed; typed coins never throw a die", async () => {
    const r = await rig(dieShelf(6));
    const a = await r.cast({ recipe: "default", caster: "operator", jing: "oracle/die/d6", asking: "q1", seed: "kahiko", at: AT }, r.ctx);
    const b = await r.cast({ recipe: "default", caster: "operator", jing: "oracle/die/d6", asking: "q2", seed: "kahiko", at: AT }, r.ctx);
    expect((a["cast"] as Record<string, unknown>)["face"]).toBe((b["cast"] as Record<string, unknown>)["face"]);
    expect(String((a["cast"] as Record<string, unknown>)["entropy"])).toMatch(/^seed:sha256:[0-9a-f]{16}$/);
    expect((await refusalOf(r, { recipe: "default", caster: "operator", jing: "oracle/die/d6", asking: "q3", coins: "889688", at: AT })).reason).toBe("oracle-cast-coins");
  });

  test("RED: a die shelf that names no sides refuses oracle-shelf-sides, and nothing moves", async () => {
    const r = await rig(dieShelf(null));
    expect((await refusalOf(r, { recipe: "default", caster: "operator", jing: "oracle/die/d6", asking: "q", at: AT })).reason).toBe("oracle-shelf-sides");
    expect(r.engine.wiki.filterTiddlers("[prefix[lar:///ha.ka.ba/lares/oracle/casts/]]")).toEqual([]);
  });

  test("RED: a pure draw answers the shelf's face and its door's source, and writes nothing: no cast record, no asking", async () => {
    const r = await rig(dieShelf(6));
    const seen = new Set<number>();
    for (let i = 0; i < 40; i += 1) {
      const drawn = await r.draw("oracle/die/d6", r.ctx);
      expect(drawn).toMatchObject({ by: "d6", sides: 6, entropy: "platform:crypto.getRandomValues" });
      expect(drawn.face).toBeGreaterThanOrEqual(1);
      expect(drawn.face).toBeLessThanOrEqual(6);
      seen.add(drawn.face);
    }
    expect(seen.size).toBeGreaterThan(1);
    expect(r.engine.wiki.filterTiddlers("[prefix[lar:///ha.ka.ba/lares/oracle/casts/]]")).toEqual([]);
    const refused = await r.draw("oracle/e-jing/hexagram", r.ctx).then(() => "ran", (e) => (isVerbRefusal(e) ? e.reason : String(e)));
    expect(refused).toBe("oracle-method-unrun");
  });
});

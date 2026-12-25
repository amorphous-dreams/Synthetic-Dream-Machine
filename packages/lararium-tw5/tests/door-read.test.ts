/** A READ answers what stands: a record, a card or a page of it, a meme whole or by its slot, a filter paged to its end, a render. */
import { beforeEach, describe, expect, test } from "vitest";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { FLOOR_CID_FIELD, SKINNY_FIELD, floorBagOfTiddlers } from "@lararium/mesh/floor-bag";
import { floorEnvelopeBytes } from "@lararium/mesh/floor-envelope";
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";
import { placeMeme, readMeme, wikiMemeSink } from "../src/place-meme.js";
import { AUDIT_ARRAY_CAP, boundOutcomeOutput } from "../src/verb-vm.js";
import { pageFilterAnswer, WIKI_FILTER_ENTRIES } from "../src/tiddler-verbs.js";
import { CANON, DAEMON, MEME, doorOver, memeText, only, reader, rig, writer, type Answer, type Rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

let r: Rig;
const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text);
const LONG = (s: string): string => `body of ${s} ${"lorem ".repeat(5_000)}`;

describe.skipIf(wikiSkip)(`a get${skipNote}`, () => {
  beforeEach(async () => { r = await rig(); });

  test("answers the record with its fields and its measure; a card leaves the text home and says so", async () => {
    r.wiki.addTiddler({ title: "Card", tags: "road/kind [[two words]]", description: "One read door", text: "small" });
    const whole = await r.get({ title: "Card" });
    expect(whole).toMatchObject({ lens: "record", aperture: { applied: "arc" }, next: null, tiddler: { position: "plain", fields: { text: "small", tags: "road/kind [[two words]]" } } });
    expect(Object.keys(whole)[0]).toBe("has");
    expect(whole["has"]).toBe("<<~ has name=`Card` params=`recipe/default road/kind [[two words]] position/plain bytes/5 ~ One read door`>>");
    const card = await r.get({ title: "Card", aperture: "measure" });
    expect(card["tiddler"]).toMatchObject({ omitted: ["text"], hash: whole["tiddler"].hash });
    expect(card["tiddler"].fields).not.toHaveProperty("text");
    expect((await r.get({ title: "Card", fields: ["description"] }))["tiddler"].fields).toEqual({ title: "Card", description: "One read door" });
  });

  test("a record past one page answers its card and the range that carries it; arc carries any size whole", async () => {
    r.wiki.addTiddler({ title: "Big", text: "x".repeat(400_000) });
    expect(await r.get({ title: "Big" })).toMatchObject({ aperture: { applied: "measure" }, next: { aperture: "arc" }, tiddler: { omitted: ["text"] } });
    expect((await r.get({ title: "Big", aperture: "arc" }))["tiddler"].fields.text).toHaveLength(400_000);
    expect(await r.get({ title: "Big", aperture: "arc", maxBytes: 4096 })).toMatchObject({ aperture: { applied: "measure" } });
  });

  test("a word it does not read refuses before anything reads", async () => {
    await r.family("a");
    for (const [ask, reason] of [
      [{ title: "Note 02", after: "1.0123456789abcdef" }, "read-word-unread"], [{ title: MEME, meme: true, fields: ["title"] }, "read-word-unread"], [{ title: "Note 02", aperture: "thin" }, "aperture-malformed"],
      [{ title: MEME, meme: true, slot: "#/none" }, "slot-missing"], [{ title: "Note 02", bag: "elsewhere" }, "wiki-layer-unstacked"], [{ title: "Note 02", recipe: "elsewhere" }, "wiki-unreached"],
    ] as const) await expect(r.get(ask), JSON.stringify(ask)).rejects.toMatchObject({ reason });
  });

  test("a read after a write walks no more than a quiet read, and weighs the layer that write brought", async () => {
    await r.get({ title: "Card" });
    const wiki = r.wiki as unknown as { each(...a: unknown[]): void; allTitles(): string[] }, { each, allTitles } = wiki;
    let walks = 0;
    wiki.each = function (...a) { walks++; each.apply(this, a); };
    wiki.allTitles = function () { walks++; return allTitles.call(this); };
    try {
      await r.get({ title: "Card" }, only);
      const quiet = walks;
      walks = 0;
      r.wiki.addTiddler({ title: "Fresh", text: "x" });
      await r.get({ title: "Card" });
      expect(walks).toBe(quiet);
    } finally { wiki.each = each; wiki.allTitles = allTitles; }
    r.wiki.addTiddler({ title: "Shut", tags: "new-here", text: "x", "$origin-bag": "lar:///ha.ka.ba/bags/nobody-reads" });
    r.wiki.addTiddler({ title: "Open", tags: "new-here", text: "x" });
    expect((await r.filter({ filter: "[tag[new-here]sort[title]]" }, only))["titles"]).toEqual(["Open"]);
  });

  test("a layer the daemon wiki lacks refuses naming the layers it stacks", async () => {
    await expect(r.get({ title: "Card", bag: "elsewhere" })).rejects.toMatchObject({ message: expect.stringContaining(`This wiki stacks: ${r.opts.composite.layerIds.join(" · ")}.`) });
  });

  test("a miss says nothing stands and names the full title a short one meant, on every door", async () => {
    const full = "lar:///ha.ka.ba/memory/road/crest", short = "todo:road/crest";
    r.wiki.addTiddler({ title: full, text: "full" });
    for (const answer of [await r.get({ title: short }), await r.del({ title: short }), await r.rename({ title: short, to: "x" })]) expect(answer).toMatchObject({ title: short, miss: { kind: "nothing-here", near: [full] } });
    expect(await r.get({ title: "lar:///missing.record.title/x" })).toMatchObject({ tiddler: null, miss: { kind: "nothing-here" } });
  });

  test("a pinned title answers only the words it pins", async () => {
    const title = "lar:///ha.ka.ba/memory/forge/pin-note";
    await r.put({ title, text: "the pinned words" });
    const hash = (await r.get({ title }))["tiddler"].hash.replace(/^sha256-/, "");
    expect(await r.get({ title: `${title}@${hash}` })).toMatchObject({ title, tiddler: { fields: { text: "the pinned words" } } });
    await expect(r.get({ title: `${title}@${"0".repeat(64)}` })).rejects.toMatchObject({ reason: "pin-mismatch", message: expect.stringContaining(hash) });
  });

  test("a pointer answers its handle until the read asks for the body, which the store hands over by its digest; a web address stays named", async () => {
    const body = utf8("the body the handle names"), cid = sha256HexBytesSync(body), fetched: string[] = [];
    // The house's own shore carries the put to its layer and back, and the pointer still holds no text of its own.
    const house = await rig({ shore: true });
    const { get, put } = doorOver({ ...house.opts, resolveByCid: async (c) => { fetched.push(c); return body; } });
    await put({ title: "Pointer", fields: { type: "text/plain", textCid: `sha256:${cid.toUpperCase()}` }, create: true });
    house.wiki.addTiddler({ title: "Web", _canonical_uri: "https://example.org/a.png", type: "image/png" });
    await house.landed();
    fetched.length = 0;
    expect(await get({ title: "Pointer" })).toMatchObject({ aperture: { applied: "measure" }, next: { aperture: "arc" } });
    expect(fetched).toEqual([]);
    expect(await get({ title: "Pointer", aperture: "arc" })).toMatchObject({ pointer: { body: "verified" }, tiddler: { fields: { text: "the body the handle names" } } });
    fetched.length = 0;
    expect(await get({ title: "Web", aperture: "arc" })).toMatchObject({ aperture: { applied: "measure", why: expect.stringMatching(/never fetch/) } });
    expect(fetched).toEqual([]);
  });

  test("canon held as headers reads whole through its verified envelopes, alone or as a meme; a missing envelope refuses", async () => {
    const family = Object.fromEntries([
      { title: MEME, type: CARRIER_TYPE, text: "<<~ kahea ahu slot=`#/head`>>" },
      { title: `${MEME}#/head`, type: CARRIER_TYPE, text: "the head's own words", $slot: "#/head", "$fragment-parent": MEME },
    ].map((tiddler) => [tiddler.title, { tiddler }]));
    const bag = floorBagOfTiddlers("lararium", family), bytes = new Map<string, Uint8Array>();
    for (const [title, entry] of Object.entries(family)) {
      const { text: _text, ...header } = entry.tiddler, cid = bag.cidOf(title)!;
      bytes.set(cid, floorEnvelopeBytes(entry));
      r.wiki.addTiddler({ ...header, [FLOOR_CID_FIELD]: cid, [SKINNY_FIELD]: "" });
    }
    const held = doorOver({ ...r.opts, resolveByCid: async (cid) => bytes.get(cid) ?? null }), bare = doorOver({ ...r.opts, resolveByCid: async () => null });
    const slot = (await held.get({ title: `${MEME}#/head` }))["tiddler"];
    expect(slot.fields.text).toBe("the head's own words");
    expect(slot.fields).not.toHaveProperty(FLOOR_CID_FIELD);
    expect((await held.get({ title: MEME, meme: true, aperture: "arc" }))["meme"].text).toContain("the head's own words");
    for (const meme of [false, true]) await expect(bare.get({ title: MEME, ...(meme ? { meme } : {}), aperture: "arc" })).rejects.toMatchObject({ reason: "floor-envelope-pending" });
  });

  test("a family's own words decide where a record stands", async () => {
    const add = (title: string, more: Record<string, unknown>): void => { r.wiki.addTiddler({ title, type: CARRIER_TYPE, text: "words", ...more }); };
    add("lar:///t/fam", { text: "<<~ kahea ahu slot=`#/called`>>" });
    add("lar:///t/fam#/called", {});
    add("lar:///t/fam#/stray", {});
    add("lar:///t/gone#/a/b", { "$fragment-parent": "lar:///t/gone#/a" });
    add("Plain Parent#/part", { "$fragment-parent": "Plain Parent" });
    r.wiki.addTiddler({ title: "Plain Parent", text: "a note that holds a part" });
    for (const [title, position, family, orphan] of [["lar:///t/fam", "root", "lar:///t/fam"], ["lar:///t/fam#/called", "slot", "lar:///t/fam"], ["lar:///t/fam#/stray", "plain"], ["lar:///t/gone#/a/b", "slot", "lar:///t/gone", true], ["Plain Parent", "root", "Plain Parent"]] as const) {
      const { tiddler } = await r.get({ title });
      expect([tiddler.position, tiddler.family, tiddler.orphan], title).toEqual([position, family, orphan]);
    }
  });

  test("the topmost layer answers a title and names itself; `bag=` reads one layer alone", async () => {
    await r.seat(CANON, { title: "Law", text: "canon", tags: "[[two words]]" });
    expect(await r.get({ title: "Law" })).toMatchObject({ tiddler: { bag: CANON, fields: { text: "canon" } }, has: expect.stringContaining(`layer/${CANON}`) });
    await r.seat(DAEMON, { title: "Law", text: "working" });
    expect(await r.get({ title: "Law" })).toMatchObject({ tiddler: { bag: DAEMON, fields: { text: "working" } } });
    expect(await r.get({ bag: "lararium", title: "Law" })).toMatchObject({ tiddler: { bag: CANON, fields: { text: "canon", tags: "[[two words]]" } } });
    expect(await r.get({ bag: "lararium", title: "Nowhere" })).toMatchObject({ tiddler: null });
    for (const ask of [r.filter({ bag: "lararium", filter: "[all[]]" }), r.render({ bag: "lararium", title: "Law" }), r.status({ bag: "lararium" })]) await expect(ask).rejects.toMatchObject({ reason: "wiki-not-anchored" });
  });
});

describe.skipIf(wikiSkip)(`a get of a meme${skipNote}`, () => {
  beforeEach(async () => { r = await rig(); });

  test("hands the whole carrier byte for byte, or the one slot asked, whichever title names it", async () => {
    await r.family("a", "b");
    const whole = (await readMeme(MEME, wikiMemeSink(r.wiki)))!;
    expect(await r.get({ title: MEME, meme: true })).toMatchObject({ lens: "meme", next: null, meme: { text: whole.text, canonicalHash: whole.canonicalHash }, has: expect.stringContaining(`base/${whole.canonicalHash}`) });
    for (const ask of [{ title: `${MEME}#/b` }, { title: MEME, slot: "#/b" }]) {
      const { meme } = await r.get({ ...ask, meme: true });
      expect(meme.slotText).toMatch(/^<<~ ahu slot=`#\/b`>>[\s\S]*body of b[\s\S]*<<~\/ahu>>\n$/);
      expect([meme.slotText.includes("body of a"), meme.text]).toEqual([false, undefined]);
    }
    expect(await r.get({ title: MEME, slot: "#/b" })).toMatchObject({ title: `${MEME}#/b`, tiddler: { position: "slot", family: MEME } });
  });

  test("past one page it answers a line per slot; the pages join to the carrier, and only the last hands its whole base", async () => {
    await placeMeme({ uri: MEME, text: memeText(["a", "b", "c"], LONG) }, wikiMemeSink(r.wiki));
    const stack = await r.get({ title: MEME, meme: true });
    expect(stack).toMatchObject({ aperture: { applied: "measure" }, next: { aperture: "arc" } });
    expect(stack["has"].split("\n").slice(1).map((line: string) => /name=`([^`]+)`/.exec(line)![1])).toEqual(["#/a", "#/b", "#/c"]);
    const pages: Answer[] = [];
    for (let after: string | undefined, first = true; first || after; first = false) {
      const page = await r.get({ title: MEME, meme: true, aperture: "arc", ...(after ? { after } : {}) });
      pages.push(page["meme"]);
      after = page["next"]?.after;
    }
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.map((page) => page["text"]).join("")).toBe((await readMeme(MEME, wikiMemeSink(r.wiki)))!.text);
    expect(pages.map((page) => page["canonicalHash"].startsWith("partial:"))).toEqual(pages.map((_, i) => i < pages.length - 1));
  });

  test("where no meme stands the title answers itself", async () => {
    r.wiki.addTiddler({ title: "lar:///t.u.v/stream", text: "the parent" });
    r.wiki.addTiddler({ title: "lar:///t.u.v/stream#/bench/node", text: "the bench" });
    for (const [ask, text] of [[{ title: "lar:///t.u.v/stream#/bench/node" }, "the bench"], [{ title: "lar:///t.u.v/stream", slot: "#/bench/node" }, "the bench"], [{ title: "lar:///t.u.v/stream" }, "the parent"]] as const) {
      expect(await r.get({ ...ask, meme: true, aperture: "arc" })).toMatchObject({ lens: "record", note: expect.stringMatching(/holds no meme/), tiddler: { fields: { text } } });
    }
  });
});

describe.skipIf(wikiSkip)(`a filter${skipNote}`, () => {
  const MEMORY = "[tag[memory]sort[title]]", TWELVE = Array.from({ length: 12 }, (_, i) => `Note ${String(i + 1).padStart(2, "0")}`);
  /** Every page of an ask, from its first cursor to its end. */
  const walk = async (ask: Record<string, unknown>): Promise<Answer[]> => {
    const pages: Answer[] = [];
    for (let after: string | undefined, first = true; first || after; first = false) { const page = await r.filter({ ...ask, ...(after ? { after } : {}) }); pages.push(page); after = page["next"] ?? undefined; }
    return pages;
  };
  beforeEach(async () => { r = await rig(); });

  test("pages reach every title once, by count or by bytes; a wiki that moved between pages refuses the cursor", async () => {
    const byCount = await walk({ filter: MEMORY, limit: 5 });
    expect(byCount.map((page) => page["titles"].length)).toEqual([5, 5, 2]);
    expect(byCount.flatMap((page) => page["titles"])).toEqual(TWELVE);
    const byBytes = await walk({ filter: MEMORY, fields: ["text", "priority"], maxBytes: 300 });
    expect(byBytes.flatMap((page) => page["entries"]).map((entry) => entry.title)).toEqual(TWELVE);
    for (const page of byBytes) expect(utf8(JSON.stringify(page["entries"])).length).toBeLessThanOrEqual(300);
    const wide = await r.filter({ filter: MEMORY, limit: 500 });
    expect(WIKI_FILTER_ENTRIES).toBeLessThanOrEqual(AUDIT_ARRAY_CAP);
    expect(boundOutcomeOutput(wide)["titles"]).toEqual(wide["titles"]);
    r.wiki.addTiddler({ title: "Note 00", tags: "memory", text: "arrived" });
    await expect(r.filter({ filter: MEMORY, limit: 5, after: byCount[0]!["next"] })).rejects.toMatchObject({ reason: "filter-cursor-stale" });
    expect(() => pageFilterAnswer(TWELVE, { after: "not-a-cursor" })).toThrow(/filter-cursor-malformed/);
  });

  test("one that does not parse, or names an operator this wiki lacks, refuses rather than reading empty", async () => {
    for (const filter of ["[tag[memory", ":nosuchprefix[tag[memory]]"]) await expect(r.filter({ filter })).rejects.toMatchObject({ reason: "filter-malformed" });
    await expect(r.filter({ filter: "[lares.nope[]]" })).rejects.toThrow(/house-filter-unknown/);
    expect(await r.filter({ filter: "[tag[nobody]]" })).toMatchObject({ titles: [], total: 0 });
  });

  test("`collapse` carries each meme's slots as its card reads them, and sheds them by name before it overruns a page", async () => {
    const slots = Array.from({ length: 24 }, (_, i) => `slot${i}`);
    await r.family(...slots);
    const card = (await r.get({ title: MEME, meme: true, aperture: "measure" }))["meme"], filter = `[[${MEME}]] ${MEMORY}`;
    expect((await r.filter({ filter, collapse: true, limit: 2 }))["entries"]).toEqual([{ title: MEME, fields: {}, bytes: card.bytes, slots: card.slots }, expect.objectContaining({ title: "Note 01", bytes: 14 })]);
    const [first, ...rest] = await walk({ filter, collapse: true, maxBytes: 160 });
    expect(first!["entries"][0]).toMatchObject({ title: MEME, bytes: card.bytes, omitted: ["slots"] });
    expect([first!, ...rest].flatMap((page) => page["entries"]).map((entry) => entry.title)).toEqual([MEME, ...TWELVE]);
  });

  test("`match` carries each record's matching lines and their neighbours, bounded, still counting them all", async () => {
    r.wiki.addTiddler({ title: "Prose", text: "line one\nthe floor is green\nline three\nline four\nline five\nthe sky is wide\r\nline seven" });
    r.wiki.addTiddler({ title: "Many", text: Array.from({ length: 100 }, (_, i) => `line ${i} is here`).join("\n") });
    r.wiki.addTiddler({ title: "Long", text: "é is ".repeat(400) });
    r.wiki.addTiddler({ title: "Web", _canonical_uri: "https://example.org/a.png" });
    const read = async (ask: Record<string, unknown>): Promise<Answer[]> => (await r.filter(ask))["entries"];
    expect(await read({ filter: "[[Prose]] [[Other]] [[Web]]", match: " is " })).toEqual([
      { title: "Prose", fields: {}, lines: [{ n: 2, text: "the floor is green" }, { n: 6, text: "the sky is wide" }], matches: 2 }, { title: "Other", fields: {}, lines: [], matches: 0 }, { title: "Web", fields: {} },
    ]);
    const numbers = async (ask: Record<string, unknown>): Promise<number[]> => (await read({ filter: "[[Prose]]", ...ask }))[0]!["lines"].map((line: Answer) => line["n"]);
    expect([await numbers({ match: "/\\b(FLOOR|sky)\\b/i", context: 1 }), await numbers({ match: " is ", context: "2" })]).toEqual([[1, 2, 3, 5, 6, 7], [1, 2, 3, 4, 5, 6, 7]]);
    const [many, long] = await read({ filter: "[[Many]] [[Long]]", match: " is " });
    expect([many!["lines"].length, many!["matches"], long!["lines"][0].cut, utf8(long!["lines"][0].text).length <= 512]).toEqual([64, 100, true, true]);
    const [page, next] = await walk({ filter: "[[Many]] [[Prose]]", match: " is ", maxBytes: 400 });
    expect(page!["entries"]).toEqual([expect.objectContaining({ title: "Many", matches: 100, omitted: ["lines"] })]);
    expect(next!["entries"][0].title).toBe("Prose");
    for (const [ask, reason] of [[{ context: 1 }, "filter-context-alone"], [{ match: "is", context: 9 }, "filter-context-range"], [{ match: "/(/" }, "filter-match-malformed"], [{ match: "" }, "filter-match-empty"]] as const) await expect(r.filter({ filter: "[[Prose]]", ...ask })).rejects.toMatchObject({ reason });
  });
});

describe.skipIf(wikiSkip)(`a render and a status${skipNote}`, () => {
  beforeEach(async () => { r = await rig(); });

  test("a render answers the engine's own output, a page at a time; nothing to render refuses", async () => {
    expect(await r.render({ title: "Handover" })).toMatchObject({ form: "text", text: "Tonight: the first note", next: null });
    expect((await r.render({ text: "''bold'' {{Note 01}}", form: "html" }))["text"]).toMatch(/<strong>bold<\/strong> the first note/);
    const cut = await r.render({ text: "abcdefghij".repeat(10), maxBytes: 30 });
    expect([cut["text"].length, cut["truncated"], cut["bytes"]]).toEqual([30, true, 100]);
    expect(cut["text"] + (await r.render({ text: "abcdefghij".repeat(10), after: cut["next"] }))["text"]).toBe("abcdefghij".repeat(10));
    await expect(r.render({})).rejects.toThrow(/title.*text/);
    await expect(r.render({ title: "Nowhere" })).rejects.toMatchObject({ reason: "tiddler-absent" });
  });

  test("a status names each layer and whether this face writes it", async () => {
    for (const [by, write] of [[writer, true], [reader, false]] as const) {
      expect((await r.status({}, by))["layers"]).toEqual([{ bag: CANON, mounted: "read-only", read: true, write: false }, { bag: DAEMON, mounted: "writable", read: true, write, working: true, ...(write ? {} : { why: "read-only-seat" }) }]);
    }
    const named = doorOver({ ...r.opts, wiki: { slug: "lararium", gate: DAEMON } });
    expect((await named.status({ recipe: "lararium" }))["layers"][1]).toMatchObject({ bag: DAEMON, mounted: "promotion-only", write: false });
  });
});

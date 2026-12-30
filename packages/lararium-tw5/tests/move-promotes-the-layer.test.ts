/**
 * move-promotes-the-layer — A TITLE-LESS MOVE PROMOTES THE WHOLE WORKING LAYER INTO CANON (walk W3, ruled by Lares
 * 2026-10-29 from W27: "a write lands on a working layer, and canon takes it by promotion", and the `load-into-canon`
 * refusal, which names exactly `MOVE from=wikis/<slug>/working to=bags/<slug>` with no title).
 *
 * A titled MOVE carries one family (the root and its component slots, by the one family law). A seed that LOADs a holding onto a wiki's working
 * layer cannot name what landed: the island's answer rides bounded past the outcome cap, and a memetic carrier's
 * record takes its name from its head, never its path (measured on the fresh-root walk). So the promotion is ONE act:
 * a MOVE naming the two bags and no title moves every live title the working layer holds, lands each in canon first,
 * then retracts each from the layer (the same land-then-remove order a titled MOVE keeps), and answers how many moved.
 *
 *   L1  RED: a MOVE with `from-bag`, `to-bag` and no `title` moves every live title (four, across three families)
 *       into canon and leaves the layer holding none; the answer names the layer and the count.
 *   L2  a dry run of the layer MOVE projects every title and commits nothing.
 *   L3  a layer MOVE onto its own bag refuses by name; an empty layer answers zero and moves nothing.
 *   L4  CONTROL: a titled MOVE moves one family alone and the other families stay on the layer.
 *   L5  a write that lands on the layer after its record's landing stays there (the next promotion carries it), however
 *       the writes interleave: the layer's record leaves only while it still holds the fields that landed. One meme's move keeps the same law.
 *   L6  a delete that lands after the landing stands on the layer; the MOVE removes no tombstone.
 */
import { describe, expect, test } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { valuesEverHeld } from "@lararium/mesh/history-census";
import { type Verb } from "@lararium/mesh/verb-tiddler";
import { makeActionReactorFor } from "../src/action-handler.js";
import { readMeme } from "../src/place-meme.js";
import { tw5 } from "./test-tw5.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const canonBag = "lar:///ha.ka.ba/bags/probe";
const workingBag = "lar:///ha.ka.ba/wikis/probe/working";
// A slot record names its root by its parent edge, as the split mints it: the family law reads that edge.
const live = (title: string) => ({
  tiddler: { title, text: `text of ${title}` },
  meta: { changeId: `change:${title}` },
});
const hand = { kind: "tw-local", instanceId: "test" } as const;
const TWO = "lar:///ha.ka.ba/other/two";
const FAMILIES = ["lar:///ha.ka.ba/bags/probe", "lar:///ha.ka.ba/bags/probe#/$postamble", "lar:///ha.ka.ba/probe/docs/one", "lar:///ha.ka.ba/other/two"];

async function rig(titles: readonly string[] = FAMILIES, sourceBag = workingBag, more: { readonly namesOwnFace?: (word: string) => boolean } = {}) {
  const repo = openRepo({ backend: new MemoryBackend() });
  const stores = new Map<string, AutomergeDocStore>();
  const composite = new CompositeStore();
  for (const bag of [canonBag, sourceBag]) {
    const store = new AutomergeDocStore(await repo.create(emptyLarDoc()), bag);
    stores.set(bag, store);
    composite.addLayer({ bagId: bag, store, writable: true, defaultWritable: bag === sourceBag });
  }
  for (const t of titles) await stores.get(sourceBag)!.put(live(t), hand);
  const run = async (args: Record<string, unknown>, verb: "MOVE" | "COPY" | "ADD" = "MOVE") => {
    const reactor = makeActionReactorFor(verb, { tw5, composite, ...more });
    const invocation = { requestId: "move-request", title: "move", action: verb, args: {}, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "2026-10-29" } as unknown as Verb;
    const ctx = { daemon: composite, invocation, cap: async () => ({ ok: true }) } as unknown as VerbContext;
    return reactor({ "from-bag": sourceBag, "to-bag": canonBag, "change-id": "promote", ...args }, ctx);
  };
  const holds = async (bag: string): Promise<string[]> => {
    const out: string[] = [];
    for (const t of titles) if ((await stores.get(bag)!.get(t)) !== null) out.push(t);
    return out;
  };
  return { stores, composite, run, holds };
}

describe("a title-less MOVE promotes the whole working layer", () => {
  test.each([["MOVE", "daemon"], ["COPY", "daemon"], ["ADD", "daemon"], ["COPY", "camp"]] as const)("%s out of the %s wiki into another leaves the names of its hands behind", async (verb, wiki) => {
    const source = `lar:///ha.ka.ba/wikis/${wiki}/working`;
    const shared = "lar:///ha.ka.ba/wikis/probe/working";
    const r = await rig([TWO], source);
    const target = new AutomergeDocStore(await openRepo({ backend: new MemoryBackend() }).create(emptyLarDoc()), shared);
    r.composite.addLayer({ bagId: shared, store: target, writable: true });
    await r.stores.get(source)!.put({ tiddler: { title: TWO, text: "words", creator: "mara", modifier: "steward" } }, hand);
    await r.run({ title: TWO, "to-bag": shared }, verb);
    const fields = (await target.get(TWO))!.tiddler;
    expect(fields).not.toHaveProperty("creator");
    expect(fields).not.toHaveProperty("modifier");
  });

  test("a promoted meme says the same words under a new canonicalHash: the lines that named its hands stay behind, and the seal follows", async () => {
    const r = await rig([TWO]);
    await r.stores.get(workingBag)!.put({ tiddler: { title: TWO, type: "text/memetic-wikitext+tiddlywiki", text: "words", creator: "mara", modifier: "steward" } }, hand);
    const read = async (bag: string) => { const store = r.stores.get(bag)!; return (await readMeme(TWO, { titles: async () => (await store.get(TWO)) ? [TWO] : [], read: async (title: string) => (await store.get(title))?.tiddler ?? null } as never))!; };
    const before = await read(workingBag);
    await r.run({ title: TWO });
    const after = await read(canonBag);
    expect(after.canonicalHash).not.toBe(before.canonicalHash);
    const plain = (text: string): string[] => text.split("\n").filter((line) => !/^(creator|modifier)\s*=| bcc=/.test(line)).map((line) => line.replace(/\s+=/, " ="));
    expect(before.text).toContain("mara");
    expect(after.text).not.toMatch(/mara|steward/);
    expect(plain(after.text)).toEqual(plain(before.text));
  });

  // `fennel` stands for a pet name of the person's own, "Camden Benares" for an author's credit.
  const own = (word: string): boolean => word === "fennel";
  test.each([
    ["COPY", "the vessel that knows its faces", own, "Camden Benares", "fennel", { creator: "Camden Benares" }],
    ["MOVE", "the vessel that knows its faces", own, "Camden Benares", "fennel", { creator: "Camden Benares" }],
    ["COPY", "a worker that knows none", undefined, "Camden Benares", "81b0e2c8ae58", {}],
    ["MOVE", "a worker that knows none", undefined, "Camden Benares", "81b0e2c8ae58", { creator: "Camden Benares" }],
  ] as const)("%s from one shared bag to another, in %s: no id crosses, and a credit goes only where it stays readable or reads as one", async (verb, _where, namesOwnFace, creator, modifier, kept) => {
    const source = "lar:///ha.ka.ba/bags/old-book", targetBag = "lar:///ha.ka.ba/bags/fresh-book";
    const r = await rig([TWO], source, namesOwnFace ? { namesOwnFace } : {});
    const target = new AutomergeDocStore(await openRepo({ backend: new MemoryBackend() }).create(emptyLarDoc()), targetBag);
    r.composite.addLayer({ bagId: targetBag, store: target, writable: true });
    await r.stores.get(source)!.put({ tiddler: { title: TWO, text: "words", creator, modifier } }, hand);
    await r.run({ title: TWO, "to-bag": targetBag }, verb);
    const { creator: crossed, modifier: signed, text } = (await target.get(TWO))!.tiddler as Record<string, unknown>;
    expect([text, { ...(crossed === undefined ? {} : { creator: crossed }), ...(signed === undefined ? {} : { modifier: signed }) }]).toEqual(["words", kept]);
    expect((await r.stores.get(source)!.get(TWO))?.tiddler["creator"], "a copy leaves the credit where it stood").toBe(verb === "COPY" ? creator : undefined);
  });
  test("a fresh book copied from one two hands wrote carries neither in its whole history, and then the one hand that writes on", async () => {
    const source = "lar:///ha.ka.ba/bags/old-book", fresh = "lar:///ha.ka.ba/bags/fresh-book", hands = (of: { doc(): unknown }) => [...valuesEverHeld(of.doc() as never, ["creator", "modifier"])].sort();
    const r = await rig([]), repo = openRepo({ backend: new MemoryBackend() }), oldDoc = await repo.create(emptyLarDoc()), newDoc = await repo.create(emptyLarDoc());
    const old = new AutomergeDocStore(oldDoc, source), target = new AutomergeDocStore(newDoc, fresh);
    r.composite.addLayer({ bagId: source, store: old, writable: true });
    r.composite.addLayer({ bagId: fresh, store: target, writable: true });
    for (const modifier of ["aaaaaaaaaaaa", "bbbbbbbbbbbb"]) await old.put({ tiddler: { title: TWO, text: `words by ${modifier}`, creator: "aaaaaaaaaaaa", modifier } }, hand);
    expect(hands(oldDoc), "CONTROL: the old book still tells both").toEqual(["aaaaaaaaaaaa", "bbbbbbbbbbbb"]);
    await r.run({ title: TWO, "from-bag": source, "to-bag": fresh }, "COPY");
    expect(hands(newDoc)).toEqual([]);
    await target.put({ tiddler: { ...(await target.get(TWO))!.tiddler, text: "written on", modifier: "bbbbbbbbbbbb" } }, hand);
    expect(hands(newDoc)).toEqual(["bbbbbbbbbbbb"]);
  });
  test("daemon owned layers keep writer names between them", async () => {
    const source = "lar:///ha.ka.ba/wikis/daemon/working";
    const targetBag = "lar:///ha.ka.ba/wikis/daemon/personal";
    const r = await rig([TWO], source);
    const target = new AutomergeDocStore(await openRepo({ backend: new MemoryBackend() }).create(emptyLarDoc()), targetBag);
    r.composite.addLayer({ bagId: targetBag, store: target, writable: true });
    await r.stores.get(source)!.put({ tiddler: { title: TWO, text: "words", creator: "mara", modifier: "steward" } }, hand);
    await r.run({ title: TWO, "to-bag": targetBag }, "COPY");
    expect((await target.get(TWO))!.tiddler).toMatchObject({ creator: "mara", modifier: "steward" });
  });
  test.each(["MOVE", "COPY"] as const)("a private page leaves its local writer names behind on %s", async (verb) => {
    const personal = "lar:///ha.ka.ba/wikis/probe/personal";
    const r = await rig([TWO], personal);
    await r.stores.get(personal)!.put({ tiddler: { title: TWO, text: "words", creator: "mara", modifier: "steward" } }, hand);
    await r.run({ title: TWO }, verb);
    const fields = (await r.stores.get(canonBag)!.get(TWO))!.tiddler;
    expect(fields).not.toHaveProperty("creator");
    expect(fields).not.toHaveProperty("modifier");
    if (verb === "COPY") expect((await r.stores.get(personal)!.get(TWO))!.tiddler).toMatchObject({ creator: "mara", modifier: "steward" });
  });

  test("a whole private layer leaves each writer name behind and retracts its source", async () => {
    const personal = "lar:///ha.ka.ba/wikis/probe/personal";
    const titles = ["lar:///ha.ka.ba/probe/docs/one", TWO];
    const r = await rig(titles, personal);
    for (const title of titles) {
      await r.stores.get(personal)!.put({ tiddler: { title, text: `private ${title}`, creator: "mara", modifier: "steward" } }, hand);
    }
    expect(await r.run({})).toMatchObject({ moved: 2 });
    for (const title of titles) {
      const landed = (await r.stores.get(canonBag)!.get(title))!.tiddler;
      expect(landed.text).toBe(`private ${title}`);
      expect(landed).not.toHaveProperty("creator");
      expect(landed).not.toHaveProperty("modifier");
      expect(await r.stores.get(personal)!.get(title)).toBeNull();
    }
  });

  test("a private layer move keeps a newer source edit after the destination lands", async () => {
    const personal = "lar:///ha.ka.ba/wikis/probe/personal";
    const r = await rig([TWO], personal);
    const source = r.stores.get(personal)!, target = r.stores.get(canonBag)!;
    await source.put({ tiddler: { title: TWO, text: "first", creator: "mara", modifier: "steward" } }, hand);
    const put = target.put.bind(target);
    (target as unknown as { put: typeof put }).put = async (record, origin) => {
      await put(record, origin);
      if (record.tiddler.title === TWO) await source.put({ tiddler: { title: TWO, text: "newer", creator: "mara", modifier: "steward" } }, hand);
    };
    expect(await r.run({})).toMatchObject({ moved: 0, kept: 1 });
    expect((await source.get(TWO))?.tiddler).toMatchObject({ text: "newer", creator: "mara", modifier: "steward" });
    expect((await target.get(TWO))?.tiddler).toMatchObject({ text: "first" });
    expect((await target.get(TWO))?.tiddler).not.toHaveProperty("modifier");
  });
  test("L1 — every live title moves into canon in one act, and the layer holds none after", async () => {
    const r = await rig();
    const result = await r.run({});
    expect(result).toMatchObject({ verb: "MOVE", fromBag: workingBag, toBag: canonBag, moved: 4 });
    expect(result).not.toHaveProperty("title");
    expect(await r.holds(canonBag)).toEqual(FAMILIES);
    expect(await r.holds(workingBag)).toEqual([]);
    for (const t of FAMILIES) {
      expect(await r.stores.get(canonBag)!.get(t)).toMatchObject({ tiddler: { text: `text of ${t}` }, meta: { changeId: `change:${t}` } });
      expect(await r.composite.resolveLayered(t)).toMatchObject({ bagId: canonBag });
    }
  });

  test("L2 — a dry run projects every title and commits nothing", async () => {
    const r = await rig();
    const preview = await r.run({ "dry-run": true }) as { dryRun: boolean; wouldLand: string[] };
    expect(preview.dryRun).toBe(true);
    // The projection names every title and the two residency ledger entries (one per bag) the act would write.
    expect([...preview.wouldLand].filter((t) => !/\/ledger\/residency\//.test(t)).sort()).toEqual([...FAMILIES].sort());
    expect(await r.holds(canonBag)).toEqual([]);
    expect(await r.holds(workingBag)).toEqual(FAMILIES);
  });

  test("L3 — a layer MOVE onto its own bag refuses by name; an empty layer answers zero", async () => {
    const r = await rig();
    await expect(r.run({ "to-bag": workingBag })).rejects.toThrow(/from= and to= both name .*a move needs two bags/);
    expect(await r.holds(workingBag)).toEqual(FAMILIES);
    const empty = await rig([]);
    expect(await empty.run({})).toMatchObject({ moved: 0 });
  });

  /** THE INTERLEAVED WRITER: each time the layer MOVE lands "two" in canon (up to `times`), another hand writes onto the working layer. */
  const interleave = (r: Awaited<ReturnType<typeof rig>>, write: (n: number) => Promise<void>, times: number) => {
    const target = r.stores.get(canonBag)!;
    const put = target.put.bind(target);
    let n = 0;
    (target as unknown as { put: typeof put }).put = async (record, origin) => {
      await put(record, origin);
      if (n < times && record.tiddler.title === TWO) await write(++n);
    };
    return () => n;
  };

  test.each<[string, Record<string, unknown>, readonly string[]]>([["the whole layer", {}, FAMILIES], ["one meme", { title: TWO }, [TWO]]])("L5 — a write that lands on the layer after its record's landing is never lost, moving %s: the newest resolves on top", async (_, args, carried) => {
    const r = await rig();
    const source = r.stores.get(workingBag)!;
    let newest = "";
    const writes = interleave(r, async (n) => {
      newest = `text of two, write ${n}`;
      await source.put({ tiddler: { title: TWO, text: newest }, meta: { changeId: `change:two-${n}` } }, hand);
    }, 2);
    const result = await r.run(args);
    expect(writes()).toBeGreaterThanOrEqual(1);
    expect((await r.composite.resolveLayered(TWO))?.record.tiddler.text, "the newest write resolves").toBe(newest);
    expect((await source.get(TWO))?.tiddler.text, "the layer keeps the record that moved since its landing").toBe(newest);
    expect(result).toMatchObject({ moved: carried.length - 1, kept: 1 });
    expect(await r.holds(canonBag)).toEqual(carried);
  });

  test("L6 — a delete that lands on the layer after its record's landing stands: the MOVE never removes the tombstone", async () => {
    const r = await rig();
    const source = r.stores.get(workingBag)!;
    interleave(r, async () => { await source.tombstone(TWO, hand); }, 1);
    const result = await r.run({});
    expect((await source.get(TWO))?.meta?.deleted, "the tombstone stands on the layer").toBe(true);
    expect(result).toMatchObject({ moved: 3, kept: 1 });
  });

  test("L4 — CONTROL: a titled MOVE moves one family alone; the other families stay on the layer", async () => {
    const r = await rig();
    const result = await r.run({ title: "lar:///ha.ka.ba/bags/probe" });
    expect(result).toMatchObject({ title: "lar:///ha.ka.ba/bags/probe", moved: 2 });
    expect(await r.holds(canonBag)).toEqual(["lar:///ha.ka.ba/bags/probe", "lar:///ha.ka.ba/bags/probe#/$postamble"]);
    expect(await r.holds(workingBag)).toEqual(["lar:///ha.ka.ba/probe/docs/one", "lar:///ha.ka.ba/other/two"]);
  });

  /** A bag holds invariant tiddlers: each verb, up into canon, down into working, and across from another wiki or a plain bag. */
  test.each((["MOVE", "COPY", "ADD"] as const).flatMap((verb) => ([[workingBag, canonBag], [canonBag, workingBag], ["lar:///ha.ka.ba/wikis/pantry/working", canonBag], ["lar:///ha.ka.ba/bags/pantry", canonBag]] as const)
    .map(([from, to]) => [verb, from, to] as const)))("%s from %s to %s puts the tiddler there whole, over words saved since, and stands no draft", async (verb, from, to) => {
    const X = "lar:///ha.ka.ba/probe/soup", r = await rig([], from === canonBag ? workingBag : from), source = r.stores.get(from)!, target = r.stores.get(to)!;
    await target.put({ tiddler: { title: X, text: "one\ntwo saved since", caption: "only here" } } as never, hand);
    for (const text of ["one\ntwo", "one again\ntwo"]) {
      await source.put({ tiddler: { title: X, text, tags: ["a b", "c"] } } as never, hand);
      const answer = await r.run({ title: X, "from-bag": from, "to-bag": to }, verb), held = await target.get(X);
      expect([held?.tiddler["text"], held?.tiddler["tags"], held?.tiddler["caption"], answer["drafts"]]).toEqual([text, ["a b", "c"], undefined, undefined]);
      expect((await Promise.all((await target.listVisible()).map((title) => target.get(title)))).filter((one) => one && "draft.of" in one.tiddler), "no draft beside it").toEqual([]);
    }
  });

  test("a promoted delete keeps canon's newer words beneath its mark, and the answer names the page", async () => {
    const X = "lar:///ha.ka.ba/probe/soup", r = await rig([]), canon = r.stores.get(canonBag)!;
    await canon.put({ tiddler: { title: X, text: "one" } } as never, hand);
    await r.stores.get(workingBag)!.tombstone(X, hand);
    await canon.put({ tiddler: { title: X, text: "one, and newer words" } } as never, hand);
    expect(await r.run({ title: X })).toMatchObject({ carried: "tombstone", beneath: [X] });
    const held = await canon.get(X);
    expect([held?.meta?.deleted, held?.tiddler["text"]]).toEqual([true, "one, and newer words"]);
  });
});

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
import { type Verb } from "@lararium/mesh/verb-tiddler";
import { makeActionReactorFor } from "../src/action-handler.js";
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

async function rig(titles: readonly string[] = FAMILIES, sourceBag = workingBag) {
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
    const reactor = makeActionReactorFor(verb, { tw5, composite });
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
  test.each(["MOVE", "COPY", "ADD"] as const)("daemon working leaves its writer names behind on %s to shared working", async (verb) => {
    const source = "lar:///ha.ka.ba/wikis/daemon/working";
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

  describe.each(["MOVE", "COPY", "ADD"] as const)("%s of a page whose canon moved since the copy began", (verb) => {
    const X = "lar:///ha.ka.ba/probe/soup", page = (text: string) => ({ tiddler: { title: X, text } }) as never;
    /** Canon says `began`, a hand saves `mine` over it, and canon then says `theirs`. */
    const promoted = async (began: string, mine: string, theirs: string, between?: (r: Awaited<ReturnType<typeof rig>>) => Promise<unknown>) => {
      const r = await rig([]), canon = r.stores.get(canonBag)!, working = r.stores.get(workingBag)!;
      await canon.put(page(began), hand); await r.composite.put(page(mine), hand); await canon.put(page(theirs), hand);
      await between?.(r);
      const answer = await r.run({ title: X }, verb) as { drafts?: { title: string; draft: string; fields: string }[] };
      const draft = answer.drafts?.[0] && (await working.get(answer.drafts[0].draft))?.tiddler;
      return { canon: (await canon.get(X))?.tiddler["text"], answer, draft, working };
    };
    test("other lines weave after a second edit of the copy, and no draft stands", async () => {
      const seen = await promoted("one\ntwo\nthree", "one mine\ntwo\nthree", "one\ntwo\nthree theirs", (r) => r.composite.put(page("one mine again\ntwo\nthree"), hand));
      expect([seen.canon, seen.answer.drafts]).toEqual(["one mine again\ntwo\nthree theirs", undefined]);
    });
    test("one line both changed keeps canon's words, and the copy's stand in a draft the answer names", async () => {
      const seen = await promoted("one\ntwo", "one mine\ntwo", "one theirs\ntwo");
      expect([seen.canon, seen.draft?.["text"], seen.draft?.["draft.of"], seen.answer.drafts?.[0]?.fields]).toEqual(["one theirs\ntwo", "one mine\ntwo", X, "text"]);
    });
    test("canon that never moved takes the copy whole", async () => {
      const seen = await promoted("one\ntwo", "one mine\ntwo", "one\ntwo");
      expect([seen.canon, seen.answer.drafts]).toEqual(["one mine\ntwo", undefined]);
    });
    test("a beginning no document here holds, as after a founding, gives a draft and never a doubled page", async () => {
      const seen = await promoted("one\ntwo\nthree", "one mine\ntwo\nthree", "one\ntwo\nthree theirs", async (r) => {
        const store = r.stores.get(workingBag)!, copy = (await store.get(X))!;
        await store.remove(X, hand);
        await store.put({ ...copy, meta: { ...copy.meta, overrideHeads: "ab".repeat(32) } } as never, hand);
      });
      expect([seen.canon, seen.draft?.["text"]]).toEqual(["one\ntwo\nthree theirs", "one mine\ntwo\nthree"]);
    });
    test("a draft that cannot be written stops the act: canon and the copy both stand as they were", async () => {
      let r!: Awaited<ReturnType<typeof rig>>;
      await expect(promoted("one\ntwo", "one mine\ntwo", "one theirs\ntwo", async (rigged) => {
        r = rigged; const store = r.stores.get(workingBag)!; store.put = async () => { throw new Error("disk full"); };
      })).rejects.toThrow("disk full");
      expect([(await r.stores.get(canonBag)!.get(X))?.tiddler["text"], (await r.stores.get(workingBag)!.get(X))?.tiddler["text"]]).toEqual(["one theirs\ntwo", "one mine\ntwo"]);
    });
  });

  describe.each(["COPY", "ADD"] as const)("%s of a canon page over a copy a hand has since edited", (verb) => {
    const X = "lar:///ha.ka.ba/probe/soup", page = (text: string) => ({ tiddler: { title: X, text } }) as never;
    /** Canon says `began` and gets copied down; a hand saves `mine` over the copy, canon then says `theirs`, and canon gets copied down again. */
    const again = async (began: string, mine: string, theirs: string) => {
      const r = await rig([]), canon = r.stores.get(canonBag)!, working = r.stores.get(workingBag)!;
      const down = () => r.run({ title: X, "from-bag": canonBag, "to-bag": workingBag }, verb) as Promise<{ drafts?: { draft: string; fields: string }[] }>;
      await canon.put(page(began), hand); await down();
      await r.composite.put(page(mine), hand);
      if (theirs !== began) await canon.put(page(theirs), hand);
      const answer = await down(), text = async (title: string) => (await working.get(title))?.tiddler["text"];
      return { shows: await text(X), draft: answer.drafts?.[0] && await text(answer.drafts[0].draft), r };
    };
    test("canon that never moved leaves the hand's words standing, and no draft", async () => {
      const seen = await again("one\ntwo", "one mine\ntwo", "one\ntwo");
      expect([seen.shows, seen.draft]).toEqual(["one mine\ntwo", undefined]);
    });
    test("other lines weave, no draft stands, and a promotion after it doubles nothing", async () => {
      const seen = await again("one\ntwo\nthree", "one mine\ntwo\nthree", "one\ntwo\nthree theirs\nfour");
      expect([seen.shows, seen.draft]).toEqual(["one mine\ntwo\nthree theirs\nfour", undefined]);
      const up = await seen.r.run({ title: X }, "MOVE") as { drafts?: unknown };
      expect([(await seen.r.stores.get(canonBag)!.get(X))?.tiddler["text"], up.drafts]).toEqual(["one mine\ntwo\nthree theirs\nfour", undefined]);
    });
    test("one line both changed takes canon's as asked, and the hand's stand in a draft", async () => {
      const seen = await again("one\ntwo", "one mine\ntwo", "one theirs\ntwo");
      expect([seen.shows, seen.draft]).toEqual(["one theirs\ntwo", "one mine\ntwo"]);
    });
  });

  test.each(["MOVE", "COPY", "ADD"] as const)("%s from a layer that names no beginning lands as asked, and the words it covers stand in a draft", async (verb) => {
    const X = "lar:///ha.ka.ba/probe/soup", from = "lar:///ha.ka.ba/bags/pantry", r = await rig([], from), canon = r.stores.get(canonBag)!;
    await canon.put({ tiddler: { title: X, text: "standing words", tags: ["a b", "c"], caption: "kept" } } as never, hand);
    await r.stores.get(from)!.put({ tiddler: { title: X, tags: ["a b", "c"], text: "copied words" } } as never, hand);
    const answer = await r.run({ title: X }, verb) as { drafts?: { draft: string; fields: string }[] };
    expect((await canon.get(X))?.tiddler["text"]).toBe("copied words");
    expect(answer.drafts![0]!.fields.split(" ").sort()).toEqual(["caption", "text"]);
    expect((await canon.get(answer.drafts![0]!.draft))?.tiddler).toMatchObject({ "draft.of": X, text: "standing words", caption: "kept" });
    if (verb !== "MOVE") expect((await r.run({ title: X }, verb) as { drafts?: unknown }).drafts, "the same words again").toBeUndefined();
  });

  test.each(["MOVE", "COPY", "ADD"] as const)("%s out of one wiki's working layer into another wiki's bag lands each new word, and the words it covers stand in a draft", async (verb) => {
    const X = "lar:///ha.ka.ba/probe/soup", from = "lar:///ha.ka.ba/wikis/pantry/working", r = await rig([], from), canon = r.stores.get(canonBag)!;
    for (const [text, covered] of [["count", undefined], ["tally", "count"], ["solo", "tally"]] as const) {
      await r.stores.get(from)!.put({ tiddler: { title: X, text } } as never, hand);
      const answer = await r.run({ title: X }, verb) as { drafts?: { draft: string }[] };
      expect((await canon.get(X))?.tiddler["text"]).toBe(text);
      expect(answer.drafts && (await canon.get(answer.drafts[0]!.draft))?.tiddler["text"]).toBe(covered);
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

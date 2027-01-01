/**
 * A system wiki's LIVE canon doc rests in the Kahu realm (the vessel's `systemCanonUrl`, named to a hand the cabal admits);
 * no catalog entry names it. Its default recipe stands in the floor plane. The vessel composes it
 * through its OWN catalog record: `init-wiki` mints nothing for a system slug, and `add-bag` /
 * `remove-bag` adopt the default into the catalog on the first edit. A user slug walks the
 * mint-and-append path with the system floor carried through @floor.
 */
import { describe, test, expect } from "vitest";
import { recipeUri, wikiUri } from "@lararium/mesh/lar-uris";
import { wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { type Repo, type DocHandle } from "@lararium/mesh/automerge";
import { makeInitWikiReactor } from "../src/wiki-mint-handlers.js";
import { makeAddBagReactor, makeRemoveBagReactor } from "../src/wiki-compose-handlers.js";
import { makeListWikisReactor } from "../src/worker-data-verbs.js";
import type { CatalogAccessor } from "../src/catalog-accessor.js";
import type { VerbContext, VerbReactor } from "../src/verb-dispatcher.js";
import { PLACE_WIKIS } from "@lararium/mesh/recipe-planes";
import { plainField, plainRecord, plainRecordOrNull } from "@lararium/mesh/stored-value";
import { tiddlerText } from "@lararium/mesh/base-doc";
/** The id one maker's book gave their wiki, as everyone holds it: opaque, and apart for each maker. */
const heldAs = (maker: string, word: string): string => `${word}-of-${maker.replace(/[^0-9a-z]/g, "").slice(0, 8)}`;

type Tiddlers = Record<string, LarTiddlerRecord>;
const rec = (title: string, fields: Record<string, string>): LarTiddlerRecord => ({ tiddler: { title, ...fields } });

function plane(url: string, tiddlers: Tiddlers) {
  // `change` mutates a structured clone-free plain object, which is all the handlers need.
  const handle = { url, doc: () => ({ tiddlers }), change: (fn: (d: { tiddlers: Tiddlers }) => void) => fn({ tiddlers }), whenReady: async () => {} } as unknown as DocHandle<LarDoc>;
  const accessor: CatalogAccessor = {
    handle: async () => handle,
    urlOf: async (k) => tiddlerText(tiddlers[k]),
    recordOf: async (t) => plainRecordOrNull(tiddlers[t]),
    find: async () => null,
    storeOf: async () => null,
  };
  return { accessor, tiddlers };
}

const CANON = wikiBagUri("lararium");
const X = "lar:///ha.ka.ba/bags/corpus/elyncia";
const DEFAULT_STACK = "lar:///ha.ka.ba/bags/floor lar:///ha.ka.ba/bags/lararium";

function rig() {
  const floor  = plane("automerge:floor", {
    [recipeUri("floor", "lararium")]: rec(recipeUri("floor", "lararium"), { "bag-stack": DEFAULT_STACK }),
  });
  const catalog = plane("automerge:catalog", {});
  // The Kahu realm names the live canon doc to the hand the cabal admits; no catalog entry carries it.
  const systemCanonUrl = async (bag: string): Promise<string | null> => (bag === CANON ? "automerge:lararium-canon" : null);
  const created: string[] = [];
  const repo = {
    create: () => { created.push("create"); return { url: "automerge:minted", whenReady: async () => {} }; },
    find: async (u: string) => ({ url: u, whenReady: async () => {} }),
  } as unknown as Repo;
  const posted: unknown[] = [];
  const mint = { repo, catalog: catalog.accessor, floor: floor.accessor, systemCanonUrl, rootDir: "" };
  return { floor, catalog, created, posted, mint, systemCanonUrl, post: (m: unknown) => { posted.push(m); } };
}
const ctx = {} as VerbContext;

test("RED: a guest changes no bag of a wiki another face shared, by either verb, and the catalog keeps its bytes", async () => {
  const r = rig(), slug = "garden-x1", at = recipeUri("catalog", slug), bagUrl = "lar:///ha.ka.ba/bags/mine";
  r.catalog.tiddlers[at] = { ...rec(at, { "bag-stack": wikiBagUri(slug) }), meta: { shareHanded: "yes", shareHandle: "garden", shareMaker: "f".repeat(64) } } as never;
  const before = JSON.stringify(r.catalog.tiddlers), opts = { catalog: r.catalog.accessor, floor: r.floor.accessor, post: r.post } as never;
  for (const verb of [makeAddBagReactor(opts), makeRemoveBagReactor(opts)]) await expect(verb({ slug, bagUrl }, ctx)).rejects.toThrow(/not-the-owner: .* and its maker alone changes its bags/);
  expect([JSON.stringify(r.catalog.tiddlers), r.posted]).toEqual([before, []]);
});
/** The wikis a house lists beside the ones the place always holds. */
const composed = async (list: VerbReactor): Promise<unknown[]> => ((await list({}, ctx))["wikis"] as { slug: string }[]).filter(({ slug }) => !PLACE_WIKIS.includes(slug));

describe("a system slug composes through the vessel's own record", () => {
  test("init-wiki on the TW5 docs library's slug refuses tw5-docs-reserved and mints nothing", async () => {
    const r = rig();
    const before = JSON.stringify(r.catalog.tiddlers);
    for (const slug of ["tw5-docs", "@tw5-docs"]) {
      await expect(makeInitWikiReactor(r.mint)({ slug }, ctx), slug).rejects.toMatchObject({ reason: "tw5-docs-reserved" });
    }
    expect(r.created).toEqual([]);
    expect(JSON.stringify(r.catalog.tiddlers)).toBe(before);
  });

  test("init-wiki on a system slug mints nothing and answers what stands in the floor", async () => {
    const r = rig();
    const before = JSON.stringify(r.catalog.tiddlers);
    const out = await makeInitWikiReactor(r.mint)({ slug: "lararium" }, ctx);
    expect(r.created).toEqual([]);
    expect(JSON.stringify(r.catalog.tiddlers)).toBe(before);
    expect(out).toMatchObject({ status: "already-exists", system: true, wikiDocUrl: "automerge:lararium-canon", recipePlane: "floor", recipeUri: recipeUri("floor", "lararium") });
    // ONE NAME, ONE URI: the answer names the stack (`wikis/<slug>`), the canon bag beside it as its own field.
    expect(out).toMatchObject({ wikiUri: wikiUri("lararium"), canonBag: wikiBagUri("lararium") });
  });

  test("CONTROL: a vessel outside the Kahu cabal (no live canon named) finds no wiki on a system slug, and lists its entry without a document", async () => {
    const r = rig();
    await expect(makeInitWikiReactor({ ...r.mint, systemCanonUrl: async () => null })({ slug: "lararium" }, ctx)).rejects.toThrow(/system-bag: "lararium" names a system bag, and no wiki stands on it/);
    await expect(makeInitWikiReactor({ ...r.mint, systemCanonUrl: undefined as never })({ slug: "lararium" }, ctx)).rejects.toThrow(/system-bag/);
    const entries = (await composed(makeListWikisReactor(r.catalog.accessor, r.floor.accessor, async () => null)));
    // The entry says why it names no document: its canon reads through the floor snapshot, which no document stands behind.
    expect(entries).toEqual([expect.objectContaining({ slug: "lararium", kind: "system", automergeUrl: null, canon: "floor" })]);
    const held = (await composed(makeListWikisReactor(r.catalog.accessor, r.floor.accessor, r.systemCanonUrl)));
    expect(held).toEqual([expect.objectContaining({ slug: "lararium", kind: "system", automergeUrl: "automerge:lararium-canon" })]);
    expect(held).toEqual([expect.not.objectContaining({ canon: "floor" })]);
  });

  test("init-wiki and list-wikis on a system slug answer the realm's document while a catalog entry names another (CONTROL: with no realm document named, the entry answers)", async () => {
    const r = rig();
    r.catalog.tiddlers[CANON] = rec(CANON, { text: "automerge:stray" });
    expect(await makeInitWikiReactor(r.mint)({ slug: "lararium" }, ctx)).toMatchObject({ system: true, wikiDocUrl: "automerge:lararium-canon" });
    expect((await composed(makeListWikisReactor(r.catalog.accessor, r.floor.accessor, r.systemCanonUrl)))).toEqual([expect.objectContaining({ slug: "lararium", automergeUrl: "automerge:lararium-canon" })]);
    expect(await makeInitWikiReactor({ ...r.mint, systemCanonUrl: async () => null })({ slug: "lararium" }, ctx)).toMatchObject({ wikiDocUrl: "automerge:stray" });
    expect((await composed(makeListWikisReactor(r.catalog.accessor, r.floor.accessor, async () => null)))).toEqual([expect.objectContaining({ slug: "lararium", automergeUrl: "automerge:stray" })]);
  });

  test("init-wiki on a system slug with no floor recipe refuses by name", async () => {
    const r = rig();
    await expect(makeInitWikiReactor(r.mint)({ slug: "floor" }, ctx)).rejects.toThrow(/system-bag: "floor" names a system bag, and no wiki stands on it/);
    await expect(makeInitWikiReactor({ ...r.mint, floor: undefined as never })({ slug: "lararium" }, ctx)).rejects.toThrow(/system-bag/);
  });

  test("RED add-bag says so where no bag stands at the address, and says nothing of one that does", async () => {
    const r = rig(), add = makeAddBagReactor({ catalog: r.catalog.accessor, floor: r.floor.accessor, post: r.post });
    expect(await add({ slug: "lararium", bagUrl: X }, ctx)).toMatchObject({ status: "added", notHere: expect.stringContaining(X) });
    expect(await add({ slug: "lararium", bagUrl: X }, ctx)).toMatchObject({ status: "already-in-stack", notHere: expect.stringContaining(X) });
    r.catalog.tiddlers[X] = rec(X, { text: "automerge:arrived" });
    expect(await add({ slug: "lararium", bagUrl: X }, ctx), "the bag came").not.toHaveProperty("notHere");
  });

  test("add-bag adopts the default into the catalog, once; the floor stays byte-identical", async () => {
    const r = rig();
    const floorBefore = JSON.stringify(r.floor.tiddlers);
    const add = makeAddBagReactor({ catalog: r.catalog.accessor, floor: r.floor.accessor, post: r.post });
    const first = await add({ slug: "lararium", bagUrl: X }, ctx);
    const own = plainRecord(r.catalog.tiddlers[recipeUri("catalog", "lararium")]!);
    expect(first).toMatchObject({ status: "added", adopted: true, recipePlane: "catalog" });
    expect(own.tiddler["bag-stack"]).toBe(`${DEFAULT_STACK} ${X}`);
    expect(own.tiddler["composed-from"]).toBe(recipeUri("floor", "lararium"));
    expect(own.meta?.authority).toBe("lares-cli:wiki-add-bag");
    expect(JSON.stringify(r.floor.tiddlers)).toBe(floorBefore);

    const snapshot = JSON.stringify(r.catalog.tiddlers);
    const again = await add({ slug: "lararium", bagUrl: X }, ctx);
    expect(again).toMatchObject({ status: "already-in-stack" });
    expect(again).not.toHaveProperty("adopted");
    expect(JSON.stringify(r.catalog.tiddlers)).toBe(snapshot);
  });

  test("remove-bag returns the own stack to the default's, and list-wikis reads the composition", async () => {
    const r = rig();
    const opts = { catalog: r.catalog.accessor, floor: r.floor.accessor, post: r.post };
    await makeAddBagReactor(opts)({ slug: "lararium", bagUrl: X }, ctx);
    const list = makeListWikisReactor(r.catalog.accessor, r.floor.accessor);
    expect((await composed(list))).toEqual([expect.objectContaining({ slug: "lararium", kind: "system", composition: "own", defaultDiffers: true })]);
    await makeRemoveBagReactor(opts)({ slug: "lararium", bagUrl: X }, ctx);
    expect(plainField(r.catalog.tiddlers[recipeUri("catalog", "lararium")], "bag-stack")).toBe(DEFAULT_STACK);
    expect((await composed(list))).toEqual([expect.objectContaining({ slug: "lararium", kind: "system", composition: "own", defaultDiffers: false })]);
  });

  test("a default-composed system wiki lists once as default", async () => {
    const r = rig();
    const entries = (await composed(makeListWikisReactor(r.catalog.accessor, r.floor.accessor)));
    expect(entries).toEqual([expect.objectContaining({ slug: "lararium", composition: "default" })]);
    expect(entries).toEqual([expect.not.objectContaining({ defaultDiffers: expect.anything() })]);
  });

  test("a system slug with no floor recipe refuses with advice that fits, never a line that makes a wiki", async () => {
    const r = rig();
    delete r.floor.tiddlers[recipeUri("floor", "lararium")];
    const err = await makeAddBagReactor({ catalog: r.catalog.accessor, floor: r.floor.accessor, post: r.post })({ slug: "lararium", bagUrl: X }, ctx).catch((e: Error) => e);
    expect(String(err)).toMatch(/floor plane carries no default recipe/);
    expect(String(err)).not.toMatch(/create=true/);
  });

  describe("control: a user slug walks the mint-and-append path", () => {
    test("init-wiki mints once and writes its catalog entries; add-bag appends with no adoption", async () => {
      const r = rig();
      const out = await makeInitWikiReactor(r.mint)({ slug: "elyncia" }, ctx);
      expect(r.created).toEqual(["create"]);
      expect(out).toMatchObject({ status: "minted", wikiUri: wikiUri("elyncia"), canonBag: wikiBagUri("elyncia") });
      expect(r.catalog.tiddlers[wikiBagUri("elyncia")]).toBeDefined();
      // The canon entry stamps no `mirror-root`: nothing reads it, and the working layer projects under its realm root.
      expect(JSON.stringify(r.catalog.tiddlers[wikiBagUri("elyncia")])).not.toContain("mirror-root");
      expect(r.catalog.tiddlers[recipeUri("catalog", "elyncia")]).toBeDefined();
      expect(plainField(r.catalog.tiddlers[recipeUri("catalog", "elyncia")], "bag-stack"))
        .toBe(`lar:///ha.ka.ba/bags/floor ${wikiBagUri("elyncia")}`);
      const added = await makeAddBagReactor({ catalog: r.catalog.accessor, floor: r.floor.accessor, post: r.post })({ slug: "elyncia", bagUrl: X }, ctx);
      expect(added).toMatchObject({ status: "added", recipePlane: "catalog" });
      expect(added).not.toHaveProperty("adopted");
      expect(String(plainField(r.catalog.tiddlers[recipeUri("catalog", "elyncia")], "bag-stack")).endsWith(X)).toBe(true);
    });
  });
});

describe("a bag another face handed over answers to its maker's word", () => {
  test("RED: add-bag and remove-bag take the word for the one handed bag; the reader's own bag of the word wins; two makers refuse by name", async () => {
    const r = rig(), [MARA, BRAM] = ["0x" + "a1".repeat(32), "0x" + "b2".repeat(32)] as const, WORD = wikiBagUri("cooking");
    await makeInitWikiReactor(r.mint)({ slug: "elyncia" }, ctx);
    const hand = (maker: string): string => {
      const title = wikiBagUri(heldAs(maker, "cooking"));
      r.catalog.tiddlers[title] = { tiddler: { title, text: "automerge:theirs" }, meta: { shareHanded: "{}", shareMaker: maker, shareHandle: "cooking", shareKind: "bag" } } as never;
      return title;
    };
    const opts = { catalog: r.catalog.accessor, floor: r.floor.accessor, post: r.post }, args = { slug: "elyncia", bagUrl: WORD };
    const maras = hand(MARA);
    expect(await makeAddBagReactor(opts)(args, ctx)).toMatchObject({ status: "added", bagUrl: maras });
    const brams = hand(BRAM);
    expect(await makeRemoveBagReactor(opts)(args, ctx), "the recipe stacks one of them, so the word means that one").toMatchObject({ status: "removed", bagUrl: maras });
    await expect(makeAddBagReactor(opts)(args, ctx)).rejects.toThrow(new RegExp(`bag-word-shared: .*${brams}`));
    r.catalog.tiddlers[WORD] = { tiddler: { title: WORD, text: "automerge:mine" }, meta: {} } as never;
    expect(await makeAddBagReactor(opts)(args, ctx)).toMatchObject({ status: "added", bagUrl: WORD });
  });
});

describe("no true-floor door stands: the floor derives by place, and no recipe written before the ruling needs a hand to true it", () => {
  test("RED: the compose handlers export no true-floor reactor", async () => {
    const handlers = await import("../src/wiki-compose-handlers.js") as Record<string, unknown>;
    expect(handlers["makeTrueFloorReactor"]).toBeUndefined();
  });
});

describe("one name law: init-wiki mints only a wiki word", () => {
  test("RED: a dotted, slashed, spaced or capitalised slug refuses by name and mints nothing; CONTROL: a digit slug passes the name check", async () => {
    const r = rig();
    const before = JSON.stringify(r.catalog.tiddlers);
    for (const slug of ["my.wiki", "a/b", "two words", "Loud"]) {
      await expect(makeInitWikiReactor(r.mint)({ slug }, ctx), slug).rejects.toThrow(/invalid slug/);
    }
    expect(r.created).toEqual([]);
    expect(JSON.stringify(r.catalog.tiddlers)).toBe(before);
    await makeInitWikiReactor(r.mint)({ slug: "4821" }, ctx).catch((e: unknown) => expect(String(e)).not.toMatch(/invalid slug/));
  });
});


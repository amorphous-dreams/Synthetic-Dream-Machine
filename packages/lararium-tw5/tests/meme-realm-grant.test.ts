/**
 * meme-realm-grant.test — a bag the REALM carries answers by the realm's grant, never by this vessel's own registry.
 *
 * A member reads a book another operator keeps through the realm that registers it; the member's Keyhive never
 * registered that book, since the book is nobody's local layer here. So `lares get title=<uri> bag=<book> meme=true` reads
 * the registration's doc on the realm's grant (its counted, steward-signed registration at the read tier), and a
 * steward's `lares put title=<uri> bag=<book>` writes on the steward check alone. ONE SHORE: the book reads as a layer of the
 * daemon wiki's own stack, and the realm reads as the vessel's own (no `realm=` road). A bag reached any other way still asks
 * this vessel's own cap.
 */
import { describe, test, expect } from "vitest";
import { createRequire } from "node:module";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { REALM_BAG_DOMAIN } from "@lararium/mesh/domains";
import {
  REALM_ID_TIDDLER,
  realmDocPointer,
  realmDocUrl,
  realmStewardPointer,
  writeRealmStanding,
  type RealmBagRegistration,
} from "@lararium/mesh/realm-bag";
import { bagUri, CATALOG_DOC_URI, recipeUri } from "@lararium/mesh/lar-uris";
import { deterministicDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { type LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { type Repo as RepoType } from "@lararium/mesh/automerge";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeMemeGetReactor, memeVerbOptions, type MemeVerbOptions } from "../src/meme-verbs.js";
import { makeTiddlerPutReactor } from "../src/tiddler-verbs.js";

const Repo = createRequire(import.meta.resolve("@lararium/mesh"))("@automerge/automerge-repo").Repo as new (options: { network: unknown[] }) => RepoType;
import type { VerbContext } from "../src/verb-dispatcher.js";

const URI = "lar:///t/ford";
const BOOK = bagUri("ford-book");
const REALM = "nexus-contract";
const CABAL = "c".repeat(64);
const meme = (slot: string): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${URI}\`>>\n` +
  `<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "t/ford"\n\`\`\`\n\n<<~ ahu slot=\`#${slot}\`>>\n\n! ${slot}\n\n<<~/ahu>>\n\n` +
  `<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

/** This vessel's own registry knows no realm-carried book: every cap ask refuses as the vessel's Keyhive does. */
const unregistered = (): VerbContext => ({
  daemon: {} as CompositeStore,
  invocation: { requestId: "r1" } as VerbContext["invocation"],
  cap: async (_access, bag) => ({ ok: false, reason: `bag not registered: ${bag}` }),
});

const OTHER = bagUri("own-book");
const daemonRecipe = { tiddler: { title: recipeUri("catalog", "daemon"), "bag-stack": `${BOOK} ${OTHER}` } };

function rig() {
  const realmDoc = new MemoryTiddlerStore(BOOK);
  const own = new MemoryTiddlerStore(OTHER);
  const composite = new CompositeStore();
  composite.addLayer({ bagId: OTHER, store: own, writable: true });
  const opts: MemeVerbOptions = {
    composite,
    tw5: { $tw: { wiki: { getTiddlerText: () => "" } } } as unknown as MemeVerbOptions["tw5"],
    recipeOf: async (slug) => (slug === "daemon" ? daemonRecipe : null),
    reach: async (key): Promise<LarTiddlerStore | null> => (key === BOOK ? realmDoc : null),
    realmReadable: async (bag): Promise<LarTiddlerStore | null> => (bag === BOOK ? realmDoc : null),
    realmWritable: async (bag): Promise<LarTiddlerStore | null> => (bag === BOOK ? realmDoc : null),
  };
  return { opts, realmDoc, own };
}

describe("a realm-carried bag answers by the realm's grant", () => {
  test("a member's get reads the registration's doc with no local registration", async () => {
    const r = rig();
    const placed = await makeTiddlerPutReactor(r.opts)({ title: URI, bag: "ford-book", because: "realm-book", text: meme("/a") }, unregistered());
    expect(placed["decision"]).toBe("put");
    const got = await makeMemeGetReactor(r.opts)({ uri: URI, bag: "ford-book" }, unregistered());
    expect(String((got["meme"] as { text?: unknown } | undefined)?.text ?? "")).toContain("! /a");
    expect(await r.own.get(URI)).toBeNull();
  });

  test("CONTROL: a bag the realm carries nothing for still asks this vessel's own cap", async () => {
    const r = rig();
    const said = await makeMemeGetReactor(r.opts)({ uri: URI, bag: "own-book" }, unregistered()).then(() => "(read)", (e: Error) => e.message);
    expect(said).toContain("cap-denied: read on");
    const put = await makeTiddlerPutReactor(r.opts)({ title: URI, bag: "own-book", because: "realm-book", text: meme("/a") }, unregistered()).then(() => "(landed)", (e: Error) => e.message);
    expect(put).toContain("cap-denied: admin on");
  });
});

/** A vessel's own island over the production reach: the realms it pins, the standing each pinned realm carries. */
async function vessel(pins: ReadonlyArray<{ realm: string; doc: string; book?: string; steward?: string; pinDoc?: boolean }>, library: readonly string[] = []) {
  const repo = new Repo({ network: [] });
  const entries = library.map((bag) => [bag, repo.create<LarDoc>(emptyLarDoc()).url] as const);
  for (const p of pins) await materializeSharedLarDoc(repo, p.doc as never, "book");
  const catalog = repo.create<LarDoc>(emptyLarDoc());
  catalog.change((d) => {
    d.tiddlers[REALM_ID_TIDDLER] = storedLarRecord(REALM_ID_TIDDLER, { text: pins[0]?.realm ?? "charter-own" }, "vessel-boot");
    d.tiddlers[daemonRecipe.tiddler.title] = storedLarRecord(daemonRecipe.tiddler.title, { "bag-stack": daemonRecipe.tiddler["bag-stack"] }, "vessel-boot");
    for (const [bag, url] of entries) d.tiddlers[bag] = storedLarRecord(bag, { text: url }, "vessel-boot");
    for (const p of pins) {
      if (p.pinDoc !== false) d.tiddlers[realmDocPointer(p.realm)] = storedLarRecord(realmDocPointer(p.realm), { text: realmDocUrl(p.realm) }, "vessel-boot");
      const reg: RealmBagRegistration = { kind: REALM_BAG_DOMAIN, realmId: p.realm, bagUri: p.book ?? BOOK, docUrl: p.doc, keptBy: [p.steward ?? "nobody"], readTier: "contract", signatures: [] };
      writeRealmStanding(d, p.realm, new Map([[reg.bagUri, reg]]));
      if (p.steward) d.tiddlers[realmStewardPointer(p.realm)] = storedLarRecord(realmStewardPointer(p.realm), { text: p.steward }, "realm-bag");
    }
  });
  return memeVerbOptions({ composite: new CompositeStore(), tw5: { $tw: { wiki: { getTiddlerText: () => "" } } } as never, repo, catalogUrl: catalog.url, floorUrl: null }, async () => null);
}

describe("the realm's grant reaches only a member of that realm, by the production reach", () => {
  const DOC = deterministicDocUrl("realm-grant-book");
  const read = (opts: MemeVerbOptions) =>
    makeMemeGetReactor(opts)({ uri: URI, bag: "ford-book" }, unregistered()).then((r) => ({ read: r }), (e: Error) => ({ refused: e.message }));

  test("a member whose realm counts the book reads it; a vessel outside every realm, one whose realm it never pinned, and one whose realm counts no such book each refuse and read nothing", async () => {
    const steward = await vessel([{ realm: REALM, doc: DOC, steward: "hand-a" }]);
    const placed = await makeTiddlerPutReactor(steward)({ title: URI, bag: "ford-book", because: "realm-book", text: meme("/a") }, unregistered());
    expect(placed["decision"]).toBe("put");
    const member = await read(steward);
    expect("read" in member, JSON.stringify(member)).toBe(true);

    const outside = await read(await vessel([]));
    const unpinned = await read(await vessel([{ realm: REALM, doc: DOC, pinDoc: false }]));
    const otherBook = await read(await vessel([{ realm: REALM, doc: DOC, book: bagUri("another-book") }]));
    for (const answer of [outside, unpinned, otherBook]) {
      expect("refused" in answer, JSON.stringify(answer)).toBe(true);
      expect((answer as { refused: string }).refused).toMatch(/neither mounts nor reaches by access|cap-denied: read on/);
    }
  });

  test("a pinned realm beyond the first answers its own bag", async () => {
    const opts = await vessel([
      { realm: "first", doc: deterministicDocUrl("first-book"), book: OTHER },
      { realm: REALM, doc: DOC, steward: "hand-a" },
    ]);
    const placed = await makeTiddlerPutReactor(opts)({ title: URI, bag: "ford-book", because: "realm-book", text: meme("/second") }, unregistered());
    expect(placed["decision"]).toBe("put");
    expect("read" in await read(opts)).toBe(true);
  });

  test("a cabal pin gives no unnamed grant and leaves the library reachable", async () => {
    const opts = await vessel([{ realm: CABAL, doc: DOC, steward: "hand-a" }], [BOOK]);
    expect(await opts.realmReadable!(BOOK)).toBeNull();
    expect(await opts.realmWritable!(BOOK)).toBeNull();
    expect(await opts.libraryWritable!(BOOK)).not.toBeNull();
  });

  test("the charter realm answers ahead of another pinned realm", async () => {
    const ownDoc = deterministicDocUrl("own-realm-book");
    const opts = await vessel([
      { realm: "z-own", doc: ownDoc, steward: "hand-a" },
      { realm: "a-other", doc: DOC, steward: "hand-b" },
    ]);
    const store = await opts.realmWritable!(BOOK);
    expect(store).not.toBeNull();
    expect((store as unknown as { handle: { url: string } }).handle.url).toBe(ownDoc);
  });

  test("a put reaches an unmounted library bag by its registry entry, and never the realm's book, the catalog, house canon or an unregistered bag", async () => {
    const opts = await vessel([{ realm: REALM, doc: DOC }], [OTHER, BOOK, bagUri("lares")]);
    const owner: VerbContext = { ...unregistered(), cap: async () => ({ ok: true }) };
    const placed = await makeTiddlerPutReactor(opts)({ title: URI, bag: "own-book", because: "custody", text: meme("/own") }, owner);
    expect(placed["decision"]).toBe("put");
    const got = await makeMemeGetReactor(opts)({ uri: URI, bag: "own-book" }, owner);
    expect(String((got["meme"] as { text?: unknown } | undefined)?.text ?? "")).toContain("! /own");

    // No steward here: the realm's book keeps its refusal though a local entry carries the same name.
    await expect(makeTiddlerPutReactor(opts)({ title: URI, bag: "ford-book", because: "custody", text: meme("/b") }, owner)).rejects.toThrow("holds no writable layer");
    for (const bag of [BOOK, CATALOG_DOC_URI, bagUri("lares"), bagUri("never-registered")]) expect(await opts.libraryWritable!(bag), bag).toBeNull();
  });
});

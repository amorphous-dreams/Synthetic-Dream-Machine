/**
 * catalog-view — the catalog splits by face (sealed-store#/owed, U1): a floor catalog naming public entries alone,
 * readable at the floor (F), and a per-face catalog naming that face's own entries, at the face's derived address (D).
 *
 *   V1 — two faces over one floor: face A's private bag lands in A's catalog alone; face B's view lists none of A's bags,
 *        and the floor names none of them either
 *   V2 — a raw read of A's catalog under B refuses by name: B's secret derives another address (`face-catalog-foreign`)
 *   V3 — one change that rewrites a canon entry and a wiki entry (bag-compact's and rotate-recipe's shape) lands each entry on
 *        its own half, and the view reads both back merged
 *   V4 — the lift: the entries a floor wrote before the face stood move into the face's catalog and leave the floor, which
 *        then names public entries alone; the lift runs twice with one effect
 *   V5 — the face expected (a lit face proved, its sealed catalog not yet open, since the island's holder stands later):
 *        a face entry written in that span rests in memory alone, never in the floor's document nor its history; the view
 *        reads it, and binding the face carries it into the face's catalog; a floor entry still lands on the floor
 *   V6 — two lit faces, the worn one and a sibling lit beside it: each reads through its OWN view (F with its own D), so a
 *        entry registered under one never reads under the other, the worn face's catalog holds none of the sibling's entries
 *        and the floor holds neither's; the book's union names both, for the vessel's own bridge reading
 *   V7 — two devices write one entry at once, each its own field: both fields stand
 *   V8 — an entry whose class turns leaves its half whole; one parked for a face still opening speaks and keeps its last write
 *   CONTROL — a view with no face lit (the anon floor, a herm) reads and writes the floor as it always did
 *   NONSENSE — every face entry class routes D: an address nothing classes F never lands on the floor once a face stands
 */
import { describe, expect, test } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import * as A from "@automerge/automerge";
import { emptyLarDoc, tiddlerText, type LarDoc } from "../src/base-doc.js";
import { storedLarRecord } from "../src/stored-record.js";
import { ownEntry, plainRecord } from "../src/stored-value.js";
import { nameInCatalog } from "../src/catalog-entry.js";
import { bagUri, CATALOG_DOC_URI, CROSSROADS_DOC_URI, FLOOR_DOC_URI, catalogCorpusEntryUri, recipeUri } from "../src/lar-uris.js";
import { personaScopedBagIds } from "../src/persona-scope.js";
import { recipeHostFacets, wikiSlotUri, wikiDraftDocKey } from "../src/wiki-recipe.js";
import { catalogNamedBags } from "../src/register-bags.js";
import {
  catalogEntryHalf, faceCatalogDocUrl, openFaceCatalog, FaceCatalogRefusal, FloorWikiRefusal, facelessWikiWaits, FLOOR_WIKI, makeCatalogView, liftFaceCatalogEntries, faceViewBook,
} from "../src/catalog-view.js";
import { seatHouseCanon } from "../src/kahu-canon-reach.js";
import { composeSealedRest, sealedBagMap } from "../src/sealed-rest.js";
import type { Chunk, StorageAdapterInterface, StorageKey } from "@automerge/automerge-repo";

const secretA = new Uint8Array(32).fill(0xa1);
const secretB = new Uint8Array(32).fill(0xb2);
const entry = (title: string, text: string) => storedLarRecord(title, { text, kind: "registry" }, "test");
const titlesOf = (doc: LarDoc | undefined): string[] => Object.keys(doc?.tiddlers ?? {}).sort();

async function stand() {
  const repo = new Repo({ network: [] });
  const floor = await repo.create<LarDoc>(emptyLarDoc());
  const faceA = openFaceCatalog(repo, faceCatalogDocUrl(secretA), secretA);
  const faceB = openFaceCatalog(repo, faceCatalogDocUrl(secretB), secretB);
  return { repo, floor, faceA, faceB };
}

describe("the catalog splits by face (U1)", () => {
  test("V7 — two devices write one entry at once, each its own field, and both fields stand", async () => {
    const { repo, floor, faceA } = await stand();
    const face = await faceA, bag = bagUri("garden");
    const one = makeCatalogView(floor, face);
    one.change((doc) => { doc.tiddlers[bag] = storedLarRecord(bag, { text: "automerge:x", kind: "registry" }, "test"); });
    const far = await repo.clone(face);
    const two = makeCatalogView(floor, far);
    await nameInCatalog(one, bag, "automerge:x", { caption: "Garden" }, "here");
    await nameInCatalog(two, bag, "automerge:x", { color: "green" }, "there");
    face.merge(far);
    expect(plainRecord(face.doc()!.tiddlers[bag]!).tiddler).toEqual({ title: bag, text: "automerge:x", kind: "registry", caption: "Garden", color: "green" });
  });

  test("V8 — an entry whose class turns leaves its half whole, and one parked for a face still opening keeps its last write", async () => {
    const { floor, faceA } = await stand();
    const bag = bagUri("garden");
    const parked = makeCatalogView(floor);
    parked.expectFace();
    await nameInCatalog(parked, bag, "automerge:x", { kind: "registry" }, "test");
    let heard = 0; parked.on("change", () => { heard++; });
    await nameInCatalog(parked, bag, "automerge:x", { caption: "Garden" }, "test");
    expect(heard, "a write to a parked entry speaks").toBeGreaterThan(0);
    const face = await faceA; parked.bindFace(face);
    expect(plainRecord(face.doc()!.tiddlers[bag]!).tiddler).toMatchObject({ caption: "Garden" });
    await nameInCatalog(parked, bag, "automerge:x", { "cap-tier": "public" }, "test");
    expect(titlesOf(face.doc())).not.toContain(bag);
    expect(plainRecord(floor.doc()!.tiddlers[bag]!).tiddler).toMatchObject({ caption: "Garden", "cap-tier": "public" });
  });

  test("V1 — face B's view lists none of face A's bags, and the floor names none of them", async () => {
    const { floor, faceA, faceB } = await stand();
    const viewA = makeCatalogView(floor, await faceA);
    const viewB = makeCatalogView(floor, await faceB);
    const privateBag = bagUri("ledger-a");
    viewA.change((doc) => { doc.tiddlers[privateBag] = entry(privateBag, "automerge:ledgerA"); });
    // Assert the setup took: A's own view reads its bag.
    expect(catalogNamedBags(viewA.doc())).toContain(privateBag);
    expect(catalogNamedBags(viewB.doc())).not.toContain(privateBag);
    expect(titlesOf(floor.doc())).not.toContain(privateBag);
    expect(titlesOf((await faceA).doc())).toContain(privateBag);
  });

  test("V2 — a raw read of face A's catalog under face B refuses by name", async () => {
    const { repo } = await stand();
    const urlA = faceCatalogDocUrl(secretA);
    expect(faceCatalogDocUrl(secretB)).not.toBe(urlA);
    const refused = await openFaceCatalog(repo, urlA, secretB).then(() => null, (e: unknown) => e);
    expect(refused).toBeInstanceOf(FaceCatalogRefusal);
    expect((refused as FaceCatalogRefusal).reason).toBe("face-catalog-foreign");
    // CONTROL: A's own secret opens A's catalog.
    await expect(openFaceCatalog(repo, urlA, secretA)).resolves.toBeTruthy();
  });

  test("V3 — one change over a canon entry and a wiki entry lands each on its own half, read back merged", async () => {
    const { floor, faceA } = await stand();
    const face = await faceA;
    const view = makeCatalogView(floor, face);
    const canon = catalogCorpusEntryUri("engine");
    const wiki = bagUri("notes");
    const recipe = recipeUri("catalog", "notes");
    view.change((doc) => {
      doc.tiddlers[canon] = entry(canon, "automerge:corpus");
      doc.tiddlers[wiki] = entry(wiki, "automerge:notes");
      doc.tiddlers[recipe] = entry(recipe, "");
    });
    expect(titlesOf(floor.doc())).toEqual([canon]);
    expect(titlesOf(face.doc())).toEqual([wiki, recipe].sort());
    expect(tiddlerText(ownEntry(view.doc()?.tiddlers, canon))).toBe("automerge:corpus");
    expect(tiddlerText(ownEntry(view.doc()?.tiddlers, wiki))).toBe("automerge:notes");
    view.change((doc) => { delete doc.tiddlers[wiki]; });
    expect(titlesOf(face.doc())).toEqual([recipe]);
  });

  test("V4 — the lift moves the floor's face entries into the face's catalog; the floor then names public entries alone", async () => {
    const { floor, faceA } = await stand();
    const priv = bagUri("diary");
    const plane = personaScopedBagIds("ab".repeat(32)).persona;
    const kahua = bagUri("kahua");
    const slot = wikiSlotUri("notes", "working");
    // The draft floor's entry, keyed by the vessel's DID: it rests on the floor half (a wiki's working layer rests in its realm
    // working layer and takes no catalog entry).
    const workingFloor = wikiDraftDocKey("notes", `0x${"cd".repeat(32)}` as never);
    // The floor stood alone first: every entry it wrote rests there.
    floor.change((doc) => {
      for (const t of [FLOOR_DOC_URI, CROSSROADS_DOC_URI, CATALOG_DOC_URI, priv, plane, kahua, slot, workingFloor]) doc.tiddlers[t] = entry(t, `automerge:${t.length}`);
    });
    const face = await faceA;
    const moved = await liftFaceCatalogEntries(floor, face);
    expect(moved.sort()).toEqual([priv, plane, kahua, slot].sort());
    expect(titlesOf(floor.doc())).toEqual([FLOOR_DOC_URI, CROSSROADS_DOC_URI, CATALOG_DOC_URI, workingFloor].sort());
    expect(catalogNamedBags(floor.doc()).every((b) => catalogEntryHalf(b) === "floor")).toBe(true);
    expect(titlesOf(face.doc())).toEqual([priv, plane, kahua, slot].sort());
    // Twice, one effect.
    expect(await liftFaceCatalogEntries(floor, face)).toEqual([]);
    // An entry the face already holds keeps the face's value; the floor's copy leaves.
    floor.change((doc) => { doc.tiddlers[priv] = entry(priv, "automerge:stale"); });
    await liftFaceCatalogEntries(floor, face);
    expect(tiddlerText(ownEntry(face.doc()?.tiddlers, priv))).toBe(`automerge:${priv.length}`);
    expect(titlesOf(floor.doc())).not.toContain(priv);
  });

  test("V4b — a lift whose face catalog seal refuses leaves the floor's entries standing: a stand-down drops the face's held change, and the floor still names every entry; CONTROL: a seal that rests lifts them", async () => {
    const memory = (): StorageAdapterInterface => {
      const bytes = new Map<string, Uint8Array>();
      const name = (key: StorageKey): string => key.join("\u0000");
      const starts = (key: string, prefix: StorageKey): boolean => key.split("\u0000").slice(0, prefix.length).join("\u0000") === name(prefix);
      return {
        async load(key) { return bytes.get(name(key)); },
        async save(key, data) { bytes.set(name(key), Uint8Array.from(data)); },
        async remove(key) { bytes.delete(name(key)); },
        async loadRange(prefix): Promise<Chunk[]> { return [...bytes].filter(([k]) => starts(k, prefix)).map(([k, data]) => ({ key: k.split("\u0000"), data })); },
        async removeRange(prefix) { for (const k of [...bytes.keys()]) if (starts(k, prefix)) bytes.delete(k); },
      };
    };
    const floorRest = memory();
    const floorRepo = new Repo({ storage: floorRest, network: [] });
    const floor = await floorRepo.create<LarDoc>(emptyLarDoc());
    const priv = bagUri("diary"), slot = wikiSlotUri("notes", "working");
    floor.change((doc) => { for (const t of [CATALOG_DOC_URI, priv, slot]) doc.tiddlers[t] = entry(t, `automerge:${t.length}`); });
    await floorRepo.flush();
    // The face's catalog rests sealed, and its holder refuses every seal (the boot's refused seal).
    const face = "face-subject";
    const session = { id: "s-face", subject: face };
    const faceDocId = faceCatalogDocUrl(secretA).slice("automerge:".length);
    let faceRepo: Repo | null = null;
    const rest = composeSealedRest<typeof session>({
      inner: memory(),
      bagOf: (documentId) => (documentId === faceDocId ? { bagId: "lar:///ha.ka.ba/bags/catalog/face", face } : null),
      sessionFace: () => face,
      door: { seal: async () => ({ refusal: "values-malformed" }) as never, open: async () => ({ refusal: "holder-locked" }) as never },
      flushRepo: async () => { await faceRepo?.flush(); },
    });
    faceRepo = new Repo({ storage: rest.store, network: [] });
    rest.wrote(faceDocId, session);
    const faceCatalog = await openFaceCatalog(faceRepo, faceCatalogDocUrl(secretA), secretA);
    const restsSealed = async (): Promise<boolean> => { await faceRepo!.flush(); await rest.store.flush(); return rest.store.waiting(faceDocId) === 0; };
    const moved = await liftFaceCatalogEntries(floor, faceCatalog, { restsSealed });
    // The setup took: the face's change waits unsealed in memory, never at rest.
    await faceRepo.flush();
    await rest.store.flush();
    expect(rest.store.waiting(faceDocId)).toBeGreaterThan(0);
    expect(moved).toEqual([]);
    // THE STAND-DOWN: the face's held change drops with the process; the floor's rest still names every entry.
    await rest.standDown([]);
    await faceRepo.shutdown();
    await floorRepo.flush();
    await floorRepo.shutdown();
    const again = new Repo({ storage: floorRest, network: [] });
    const back = await again.find<LarDoc>(floor.url);
    expect(titlesOf(back.doc())).toEqual([CATALOG_DOC_URI, priv, slot].sort());
    // CONTROL: a seal that rests lifts the entries off the floor.
    const { floor: floor2, faceA } = await stand();
    floor2.change((doc) => { for (const t of [CATALOG_DOC_URI, priv]) doc.tiddlers[t] = entry(t, "automerge:x"); });
    expect(await liftFaceCatalogEntries(floor2, await faceA, { restsSealed: async () => true })).toEqual([priv]);
    expect(titlesOf(floor2.doc())).toEqual([CATALOG_DOC_URI]);
    await again.shutdown();
  });

  test("CONTROL — no face lit: the view reads and writes the floor as it always did", async () => {
    const { floor } = await stand();
    const view = makeCatalogView(floor, null);
    const priv = bagUri("anon-bag");
    view.change((doc) => { doc.tiddlers[priv] = entry(priv, "automerge:anon"); });
    expect(titlesOf(floor.doc())).toEqual([priv]);
    expect(view.url).toBe(floor.url);
    expect(view.documentId).toBe(floor.documentId);
    expect(catalogNamedBags(view.doc())).toEqual([priv]);
  });

  test("NONSENSE — the classifier: floor entries name public, signed infrastructure alone; everything else routes D", async () => {
    for (const t of [CATALOG_DOC_URI, FLOOR_DOC_URI, CROSSROADS_DOC_URI, catalogCorpusEntryUri("x"), bagUri("lararium"),
      bagUri("daemon"), recipeUri("catalog", "daemon"), `${bagUri("realm")}/realm-id`, wikiDraftDocKey("w", `0x${"cd".repeat(32)}` as never)]) {
      expect([t, catalogEntryHalf(t)]).toEqual([t, "floor"]);
    }
    for (const t of [bagUri("anything"), bagUri("kahua"), recipeUri("catalog", "notes"), wikiSlotUri("daemon", "working"), "lar:///nowhere/at/all", ""]) {
      expect([t, catalogEntryHalf(t)]).toEqual([t, "face"]);
    }
  });

  test("V5 — the face expected: a face entry waits in memory, never in the floor's document or history, and binds into the face's catalog", async () => {
    const { floor, faceA } = await stand();
    const view = makeCatalogView(floor);
    const privateBag = bagUri("ledger-expected");
    view.expectFace();
    view.change((doc) => {
      doc.tiddlers[privateBag] = entry(privateBag, "automerge:ledgerExpected");
      doc.tiddlers[FLOOR_DOC_URI] = entry(FLOOR_DOC_URI, "automerge:publicEntryExpected");
    });
    // The view reads both; the floor holds the public entry alone, and no byte of its history names the face entry.
    expect(tiddlerText(ownEntry(view.doc()?.tiddlers, privateBag))).toBe("automerge:ledgerExpected");
    expect(titlesOf(floor.doc())).toContain(FLOOR_DOC_URI);
    expect(titlesOf(floor.doc())).not.toContain(privateBag);
    expect(Buffer.from(A.save(floor.doc()!)).includes(Buffer.from("ledger-expected"))).toBe(false);
    const face = await faceA;
    await view.bindFace(face);
    expect(tiddlerText(ownEntry(face.doc()?.tiddlers, privateBag))).toBe("automerge:ledgerExpected");
    expect(tiddlerText(ownEntry(view.doc()?.tiddlers, privateBag))).toBe("automerge:ledgerExpected");
    expect(titlesOf(floor.doc())).not.toContain(privateBag);
  });

  test("V5b — a face that leaves before its catalog bound takes its waiting entries with it: the next face's catalog gets none", async () => {
    const { floor, faceA } = await stand();
    const view = makeCatalogView(floor);
    const theirs = bagUri("ledger-of-the-one-who-left");
    view.expectFace();
    view.change((doc) => { doc.tiddlers[theirs] = entry(theirs, "automerge:left"); });
    await view.bindFace(null);
    expect(ownEntry(view.doc()?.tiddlers, theirs)).toBeUndefined();
    const next = await faceA;
    view.expectFace();
    await view.bindFace(next);
    expect(titlesOf(next.doc())).not.toContain(theirs);
  });

  test("V6 — two lit faces each read through their own view: neither reads the other's entries, the worn catalog and the floor hold none of the sibling's", async () => {
    const { floor, faceA } = await stand();
    const worn = makeCatalogView(floor, await faceA);
    const book = faceViewBook(floor, { group: "group-a", view: worn });
    const entryA = bagUri("plane-of-a"), entryB = bagUri("plane-of-b");
    book.viewOf("group-a").change((doc) => { doc.tiddlers[entryA] = entry(entryA, "automerge:planeA"); });
    book.viewOf("group-b").change((doc) => { doc.tiddlers[entryB] = entry(entryB, "automerge:planeB"); });
    expect(book.viewOf("group-a"), "the worn face reads through the worn view").toBe(worn);
    expect(titlesOf(book.viewOf("group-a").doc())).toContain(entryA);
    expect(titlesOf(book.viewOf("group-a").doc())).not.toContain(entryB);
    expect(titlesOf(book.viewOf("group-b").doc())).toContain(entryB);
    expect(titlesOf(book.viewOf("group-b").doc())).not.toContain(entryA);
    expect(titlesOf((await faceA).doc())).not.toContain(entryB);
    expect(titlesOf(floor.doc())).not.toContain(entryA);
    expect(titlesOf(floor.doc())).not.toContain(entryB);
    expect(titlesOf(book.everyEntry())).toEqual(expect.arrayContaining([entryA, entryB]));
  });
});

describe("the floor catalog names public books alone (U1, public-only F)", () => {
  const tiered = (title: string, text: string, tier?: string) => storedLarRecord(title, { text, kind: "registry", ...(tier ? { "cap-tier": tier } : {}) }, "test");

  test("RED 1 — a public-declared bag's entry lands on F, and a herm reading F alone lists it", async () => {
    const { floor, faceA } = await stand();
    const view = makeCatalogView(floor, await faceA);
    const pub = bagUri("open-book");
    view.change((doc) => { doc.tiddlers[pub] = tiered(pub, "automerge:openBook", "public"); });
    expect(titlesOf(floor.doc())).toContain(pub);
    expect(titlesOf((await faceA).doc())).not.toContain(pub);
    expect(catalogNamedBags(floor.doc())).toContain(pub);
    expect(catalogEntryHalf(pub, ownEntry(floor.doc()?.tiddlers, pub) as never)).toBe("floor");
  });

  test("RED 2 — a private or tier-less bag's entry never reaches F", async () => {
    const { floor, faceA } = await stand();
    const view = makeCatalogView(floor, await faceA);
    const priv = bagUri("closed-book"), bare = bagUri("bare-book"), contract = bagUri("contract-book"), odd = bagUri("odd-book");
    view.change((doc) => {
      doc.tiddlers[priv] = tiered(priv, "automerge:closed", "private");
      doc.tiddlers[bare] = tiered(bare, "automerge:bare");
      doc.tiddlers[contract] = tiered(contract, "automerge:contract", "contract");
      doc.tiddlers[odd] = tiered(odd, "automerge:odd", "Public ");
    });
    for (const t of [priv, bare, contract, odd]) {
      expect(titlesOf(floor.doc())).not.toContain(t);
      expect(titlesOf((await faceA).doc())).toContain(t);
    }
    // a tier on a non-bag title never floors it
    const wiki = recipeUri("catalog", "notes");
    view.change((doc) => { doc.tiddlers[wiki] = tiered(wiki, "automerge:notes", "public"); });
    expect(titlesOf(floor.doc())).not.toContain(wiki);
  });

  test("RED 3 — re-declaring a bag from public to private moves its entry off F", async () => {
    const { floor, faceA } = await stand();
    const view = makeCatalogView(floor, await faceA);
    const book = bagUri("turning-book");
    view.change((doc) => { doc.tiddlers[book] = tiered(book, "automerge:turning", "public"); });
    expect(catalogNamedBags(floor.doc())).toContain(book);
    view.change((doc) => { doc.tiddlers[book] = tiered(book, "automerge:turning", "private"); });
    expect(catalogNamedBags(floor.doc())).not.toContain(book);
    expect(titlesOf((await faceA).doc())).toContain(book);
    expect(catalogNamedBags(view.doc())).toContain(book);
  });

  test("RED 3b — the lift leaves a public entry on F and carries a private one to the face", async () => {
    const { floor, faceA } = await stand();
    const pub = bagUri("lift-open"), priv = bagUri("lift-closed");
    floor.change((doc) => { doc.tiddlers[pub] = tiered(pub, "automerge:o", "public"); doc.tiddlers[priv] = tiered(priv, "automerge:c", "private"); });
    const face = await faceA;
    expect(await liftFaceCatalogEntries(floor, face)).toEqual([priv]);
    expect(titlesOf(floor.doc())).toEqual([pub]);
  });

  test("CONTROL — the face half still lists every entry the face owns", async () => {
    const { floor, faceA } = await stand();
    const view = makeCatalogView(floor, await faceA);
    const a = bagUri("own-a"), b = bagUri("own-b"), pub = bagUri("own-pub");
    view.change((doc) => {
      doc.tiddlers[a] = tiered(a, "automerge:a", "private");
      doc.tiddlers[b] = tiered(b, "automerge:b");
      doc.tiddlers[pub] = tiered(pub, "automerge:p", "public");
    });
    expect(catalogNamedBags(view.doc()).sort()).toEqual([a, b, pub].sort());
    expect(catalogNamedBags((await faceA).doc()).sort()).toEqual([a, b].sort());
  });
});

describe("a vessel that wears no face boots no user wiki", () => {
  const user = bagUri("floor-user");
  const pub = bagUri("shelf");
  const catalog = { [pub]: storedLarRecord(pub, { text: "automerge:x", kind: "registry", "cap-tier": "public" }, "test") };
  test("a user wiki waits `wiki-awaits-face` by name while no face is worn", async () => {
    const waits = facelessWikiWaits({ wikiId: "floor-user", source: "boot-arg", wikiBagId: user, faceWorn: false, catalog });
    expect(waits).toBeInstanceOf(FloorWikiRefusal);
    expect({ reason: waits?.reason, wikiId: waits?.wikiId, source: waits?.source }).toEqual({ reason: "wiki-awaits-face", wikiId: "floor-user", source: "boot-arg" });
    expect(waits?.message).toMatch(/floor-user.*awaits your face.*lares wear/);
  });
  test("controls: a worn face, a floor entry's wiki and a public bag's wiki wait for nothing", async () => {
    expect(facelessWikiWaits({ wikiId: "floor-user", source: "boot-arg", wikiBagId: user, faceWorn: true, catalog })).toBeNull();
    expect(facelessWikiWaits({ wikiId: "lararium", source: "boot-arg", wikiBagId: bagUri("lararium"), faceWorn: false, catalog })).toBeNull();
    expect(facelessWikiWaits({ wikiId: FLOOR_WIKI, source: "boot-arg", wikiBagId: recipeHostFacets(FLOOR_WIKI).wikiBagId, faceWorn: false, catalog }), "the floor wiki waits for no face").toBeNull();
    expect(facelessWikiWaits({ wikiId: "shelf", source: "boot-arg", wikiBagId: pub, faceWorn: false, catalog })).toBeNull();
  });
});

describe("house canon takes no entry in any face's catalog (cap-tier.mem, house canon)", () => {
  const entry = (title: string, text: string) => storedLarRecord(title, { text, kind: "registry" }, "test");
  const seated = <T>(run: () => T): T => { seatHouseCanon(["crossroads", "elyncia", "elyncia-referee", "sdm"]); try { return run(); } finally { seatHouseCanon([]); } };

  test("HC-D1 — a house canon title classes to F, never D: a write through face A's view never lands in A's catalog", async () => {
    const { floor, faceA, faceB } = await stand();
    const a = await faceA, b = await faceB;
    seated(() => {
      const viewA = makeCatalogView(floor, a);
      for (const slug of ["sdm", "elyncia", "elyncia-referee", "lararium"]) {
        const canon = bagUri(slug);
        expect(catalogEntryHalf(canon)).toBe("floor");
        viewA.change((doc) => { doc.tiddlers[canon] = entry(canon, `automerge:${slug}`); });
        expect(titlesOf(a.doc())).not.toContain(canon);
        expect(titlesOf(b.doc())).not.toContain(canon);
      }
      // CONTROL: the public board stays an ordinary title, and a user bag rests on the face.
      expect(catalogEntryHalf(bagUri("ledger"))).toBe("face");
    });
  });

  test("HC-D2 — the sealed map seals no house canon bag under a lit face, and still seals its sibling user bag", async () => {
    seated(() => {
      const canon = bagUri("elyncia"), user = bagUri("ledger");
      const catalog = { tiddlers: { [user]: entry(user, "automerge:userDoc") } } as unknown as LarDoc;
      const map = sealedBagMap({ face: () => "face:h1", bags: () => [canon, user], catalog: () => catalog, docsOf: (b) => [b === canon ? "canonDoc" : "userDoc"] });
      expect(map.bagOf("canonDoc")).toBeNull();
      expect(map.bagOf("userDoc")).toEqual({ bagId: user, face: "face:h1" });
    });
  });

  test("CONTROL — unseated, sdm is an ordinary bag title and rests on the face", async () => {
    expect(catalogEntryHalf(bagUri("sdm"))).toBe("face");
    expect(catalogEntryHalf(bagUri("lararium"))).toBe("floor");
  });

  test("RED VEIL — a wiki the vessel itself minted at its floor (`face-reach = vessel-only`) mounts with no face; a face-sealed one still waits", async () => {
    const veil = bagUri("tabs"), sealed = bagUri("journal");
    const catalog = {
      [veil]: storedLarRecord(veil, { text: "automerge:veil", kind: "registry", "face-reach": "vessel-only" }, "test"),
      [sealed]: storedLarRecord(sealed, { text: "automerge:sealed", kind: "registry" }, "test"),
    };
    // The vessel's own content rests on the floor's half: no face ever sealed it.
    expect(catalogEntryHalf(veil, catalog[veil])).toBe("floor");
    expect(catalogEntryHalf(sealed, catalog[sealed])).toBe("face");
    expect(facelessWikiWaits({ wikiId: "tabs", source: "boot-arg", wikiBagId: veil, faceWorn: false, catalog }), "the veil floor mounts its own wiki").toBeNull();
    expect(facelessWikiWaits({ wikiId: "journal", source: "boot-arg", wikiBagId: sealed, faceWorn: false, catalog })?.reason).toBe("wiki-awaits-face");
    // The mark alone decides, and only its exact value: any other value fails toward the face.
    expect(catalogEntryHalf(veil, storedLarRecord(veil, { text: "automerge:x", "face-reach": "face" }, "test"))).toBe("face");
    // A title alone (no entry in hand) still classes a user bag to the face.
    expect(catalogEntryHalf(veil)).toBe("face");
  });
});

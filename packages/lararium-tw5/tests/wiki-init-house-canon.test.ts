/**
 * A HOUSE CANON WIKI STANDS OVER THE KAHU REALM'S DOCUMENT (operator ruling 2026-12-04, the elyncia realm: `sdm`, `elyncia` and
 * `elyncia-referee` each stand as a wiki over their disk-sourced canon). `init-wiki` over a house canon slug mints no canon
 * document and writes no catalog canon entry: the realm's standing document answers (`resolveHouseCanon`), else the floor
 * address, and the init writes the recipe entry, registers the working and draft bags, and stands the working layer. CONTROL: a user
 * slug still mints its canon.
 */
import { afterEach, describe, expect, test } from "vitest";
import { recipeUri, wikiUri } from "@lararium/mesh/lar-uris";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { floorCanonAddress } from "@lararium/mesh/house-canon-doc";
import { seatHouseCanon } from "@lararium/mesh/kahu-canon-reach";
import { type LarDoc, tiddlerText } from "@lararium/mesh/base-doc";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { type Repo, type DocHandle } from "@lararium/mesh/automerge";
import { plainField, plainRecordOrNull } from "@lararium/mesh/stored-value";
import { makeInitWikiReactor } from "../src/wiki-mint-handlers.js";
import type { CatalogAccessor } from "../src/catalog-accessor.js";
import type { VerbContext } from "../src/verb-dispatcher.js";

type Tiddlers = Record<string, LarTiddlerRecord>;

function plane(url: string, tiddlers: Tiddlers) {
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

const SDM = wikiBagUri("sdm");

function rig(realmDoc: string | null) {
  const catalog = plane("automerge:catalog", {});
  const created: string[] = [];
  const registered: string[] = [];
  const stood: string[] = [];
  const repo = {
    create: () => { created.push("create"); return { url: "automerge:minted", documentId: "minted", whenReady: async () => {} }; },
    find: async (u: string) => ({ url: u, whenReady: async () => {} }),
  } as unknown as Repo;
  const mint = {
    repo, catalog: catalog.accessor, vesselDid: () => "did:x", rootDir: "",
    systemCanonUrl: async (bag: string): Promise<string | null> => (bag === SDM ? realmDoc : null),
    registerBag: async (bag: string) => { registered.push(bag); },
    bagRegistered: async () => false,
    workingLayer: async (slug: string) => { stood.push(slug); return { realmId: `realm-${slug}`, founded: true }; },
    resolveDraftDoc: async () => ({ url: "automerge:draft", reach: "face" as const }),
  };
  return { catalog, created, registered, stood, mint };
}
const ctx = {} as VerbContext;

afterEach(() => { seatHouseCanon([]); });

describe("init-wiki over a house canon slug stands the wiki on the realm's document", () => {
  test("RED: it mints no canon document and writes no canon entry; the recipe entry, the working and draft bags and the working layer stand", async () => {
    seatHouseCanon(["sdm"], { household: true });
    const r = rig("automerge:sdm-realm");
    const out = await makeInitWikiReactor(r.mint)({ slug: "sdm" }, ctx);
    expect(r.created).toEqual([]);
    expect(r.catalog.tiddlers[SDM]).toBeUndefined();
    expect(out).toMatchObject({ status: "minted", houseCanon: true, wikiUri: wikiUri("sdm"), canonBag: SDM, wikiDocUrl: "automerge:sdm-realm" });
    expect(plainField(r.catalog.tiddlers[recipeUri("catalog", "sdm")], "writable-bag")).toBe(wikiSlotUri("sdm", "working"));
    // the recipe entry names itself by its fields; no wall-clock stamp rides it (git and the stream date every revision)
    expect(plainField(r.catalog.tiddlers[recipeUri("catalog", "sdm")], "updated-at")).toBeUndefined();
    // The canon's cap rests with the realm: the face's hive registers its own layers alone.
    expect(r.registered).toEqual([wikiSlotUri("sdm", "working"), wikiSlotUri("sdm", "draft")]);
    expect(r.stood).toEqual(["sdm"]);
  });

  test("RED: with no realm document named, the wiki keys on the floor address and still mints nothing", async () => {
    seatHouseCanon(["sdm"], { household: true });
    const r = rig(null);
    const out = await makeInitWikiReactor(r.mint)({ slug: "sdm" }, ctx);
    expect(r.created).toEqual([]);
    expect(r.catalog.tiddlers[SDM]).toBeUndefined();
    expect(out).toMatchObject({ status: "minted", houseCanon: true, wikiDocUrl: floorCanonAddress(SDM) });
  });

  test("RED: a second init over the stood recipe answers already-exists and writes nothing", async () => {
    seatHouseCanon(["sdm"], { household: true });
    const r = rig("automerge:sdm-realm");
    await makeInitWikiReactor(r.mint)({ slug: "sdm" }, ctx);
    const before = JSON.stringify(r.catalog.tiddlers);
    const again = await makeInitWikiReactor({ ...r.mint, bagRegistered: async () => true, workingLayer: async () => ({ realmId: "realm-sdm", founded: false }) })({ slug: "sdm" }, ctx);
    expect(again).toMatchObject({ status: "already-exists", houseCanon: true });
    expect(JSON.stringify(r.catalog.tiddlers)).toBe(before);
    expect(r.created).toEqual([]);
  });

  test("CONTROL: an unseated slug mints its canon as a user wiki", async () => {
    const r = rig("automerge:sdm-realm");
    const out = await makeInitWikiReactor(r.mint)({ slug: "sdm" }, ctx);
    expect(r.created).toEqual(["create"]);
    expect(out).toMatchObject({ status: "minted" });
    expect(out).not.toHaveProperty("houseCanon");
    expect(r.catalog.tiddlers[SDM]).toBeDefined();
  });
});

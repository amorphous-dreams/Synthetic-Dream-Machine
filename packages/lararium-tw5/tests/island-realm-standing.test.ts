/**
 * island-realm-standing — THE DAEMON ISLAND reads a realm's standing verdict off the vessel's own plane.
 *
 * One shore per island (one-shore crest 2): a verb names no realm; the island reads the vessel's own realm (REALM_ID_TIDDLER).
 * I1 the vessel's realm reaches its registered book / control: another realm's verdict answers nothing here.
 * I2 a verdict with no doc pin beside it answers nothing / control: the pin restores the reach.
 * I3 the write side reads the vessel's realm's steward pin / control: another realm's pin opens nothing.
 * I4 the default realm's verdict answers / control: a cabal verdict never answers for it.
 * I5 the vessel's own bag answers where its realm carries no such book.
 */
import { describe, expect, test } from "vitest";
import { createRequire } from "node:module";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { REALM_BAG_DOMAIN } from "@lararium/mesh/domains";
import {
  REALM_ID_TIDDLER,
  realmDocPointer,
  realmDocUrl,
  realmStandingPointer,
  realmStewardPointer,
  writeRealmStanding,
  type RealmBagRegistration,
} from "@lararium/mesh/realm-bag";
import { deterministicDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { type Repo as RepoType } from "@lararium/mesh/automerge";
import { memeVerbOptions } from "../src/meme-verbs.js";

const Repo = createRequire(import.meta.resolve("@lararium/mesh"))("@automerge/automerge-repo").Repo as new (options: { network: unknown[] }) => RepoType;

const A = "a".repeat(64), B = "b".repeat(64), C = "charter-c";
const BAG = "lar:///ha.ka.ba/bags/club";
const reg = (realmId: string, docUrl: string, keptBy: string): RealmBagRegistration => ({
  kind: REALM_BAG_DOMAIN, realmId, bagUri: BAG, docUrl, keptBy: [keptBy], readTier: "contract", signatures: [],
});

async function rig(pins: ReadonlyArray<{ realm: string; doc: string; steward?: string; keptBy?: string; pinDoc?: boolean }>, own?: string) {
  const repo = new Repo({ network: [] });
  for (const p of pins) await materializeSharedLarDoc(repo, p.doc as never, "book");
  if (own) await materializeSharedLarDoc(repo, own as never, "book");
  const catalog = repo.create<LarDoc>(emptyLarDoc());
  catalog.change((d) => {
    d.tiddlers[REALM_ID_TIDDLER] = storedLarRecord(REALM_ID_TIDDLER, { text: C }, "vessel-boot");
    if (own) d.tiddlers[BAG] = storedLarRecord(BAG, { text: own }, "registry");
    for (const p of pins) {
      if (p.pinDoc !== false) d.tiddlers[realmDocPointer(p.realm)] = storedLarRecord(realmDocPointer(p.realm), { text: realmDocUrl(p.realm) }, "vessel-boot");
      writeRealmStanding(d, p.realm, new Map([[BAG, reg(p.realm, p.doc, p.keptBy ?? p.steward ?? "nobody")]]));
      if (p.steward) d.tiddlers[realmStewardPointer(p.realm)] = storedLarRecord(realmStewardPointer(p.realm), { text: p.steward }, "realm-bag");
    }
  });
  const opts = memeVerbOptions(
    { composite: new CompositeStore(), tw5: {} as never, repo, catalogUrl: catalog.url, oracleUrl: null },
    async () => null,
  );
  return { repo, catalog, opts };
}
const DOC_A = deterministicDocUrl("island-book-a"), DOC_B = deterministicDocUrl("island-book-b"), DOC_C = deterministicDocUrl("island-book-c");

describe("the island reads a realm's standing verdict", () => {
  test("I1 the vessel's own realm reaches its book; control: another realm's verdict answers nothing here", async () => {
    const { opts } = await rig([{ realm: C, doc: DOC_C }, { realm: A, doc: DOC_A }]);
    expect(await opts.reach!(BAG, BAG)).not.toBeNull();
    expect(await opts.reach!("lar:///ha.ka.ba/bags/other", "lar:///ha.ka.ba/bags/other")).toBeNull();
    const foreign = await rig([{ realm: A, doc: DOC_A }]);
    expect(await foreign.opts.reach!(BAG, BAG)).toBeNull();
  });

  test("I2 a verdict with no doc pin beside it answers nothing; control: the pin restores the reach", async () => {
    const { opts, catalog } = await rig([{ realm: C, doc: DOC_C, pinDoc: false }]);
    expect(await opts.reach!(BAG, BAG)).toBeNull();
    catalog.change((d) => { d.tiddlers[realmDocPointer(C)] = storedLarRecord(realmDocPointer(C), { text: "automerge:elsewhere" }, "vessel-boot"); });
    expect(await opts.reach!(BAG, BAG)).toBeNull();                    // a pin that names another doc pins nothing
    catalog.change((d) => { d.tiddlers[realmDocPointer(C)] = storedLarRecord(realmDocPointer(C), { text: realmDocUrl(C) }, "vessel-boot"); });
    expect(await opts.reach!(BAG, BAG)).not.toBeNull();
  });

  test("I3 the write side reads the vessel's realm's own steward pin; control: another realm's pin opens nothing", async () => {
    const { opts } = await rig([{ realm: C, doc: DOC_C, steward: "hand-c" }, { realm: A, doc: DOC_A, steward: "hand-a" }]);
    expect(await opts.realmWritable!(BAG)).not.toBeNull();
    const foreign = await rig([{ realm: C, doc: DOC_C, keptBy: "hand-a" }, { realm: A, doc: DOC_A, steward: "hand-a" }]);
    expect(await foreign.opts.realmWritable!(BAG)).toBeNull();
  });

  test("I4 with no realm named the default realm's verdict answers; control: a cabal verdict never answers for it", async () => {
    const only = await rig([{ realm: A, doc: DOC_A, steward: "hand-a" }]);
    expect(await only.opts.realmWritable!(BAG)).toBeNull();
    const both = await rig([{ realm: A, doc: DOC_A, steward: "hand-a" }, { realm: C, doc: DOC_C, steward: "hand-c" }]);
    expect(await both.opts.realmWritable!(BAG)).not.toBeNull();
  });

  test("I5 the vessel's own bag answers where its realm carries no such book", async () => {
    const own = deterministicDocUrl("island-book-own");
    const { opts } = await rig([{ realm: A, doc: DOC_A }], own);
    expect(await opts.reach!(BAG, BAG)).not.toBeNull();
  });

});

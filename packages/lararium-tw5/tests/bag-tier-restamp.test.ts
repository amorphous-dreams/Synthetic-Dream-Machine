/**
 * The declare act re-stamps the standing catalog entry at once (sealed-store U1, public-only F).
 *
 * RED: a bag declared public stamps its entry onto F; re-declared private through the declare path's verb, a reader of
 * F alone stops listing it with no re-registration between. private -> public MAY wait for the next registration
 * (it fails toward the face, never toward F); the reactor stamps it at once anyway and the test pins that it does.
 */
import { describe, test, expect } from "vitest";
import { createRequire } from "node:module";
import { makeCatalogView, openFaceCatalog, faceCatalogDocUrl } from "@lararium/mesh/catalog-view";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { bagUri } from "@lararium/mesh/lar-uris";
import { catalogNamedBags } from "@lararium/mesh/register-bags";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { plainField } from "@lararium/mesh/stored-value";
import { type CapTier } from "@lararium/mesh/cap-tier";
import { type Repo as RepoType } from "@lararium/mesh/automerge";

const Repo = createRequire(import.meta.resolve("@lararium/mesh"))("@automerge/automerge-repo").Repo as new (options: { network: [] }) => RepoType;
import { makeRestampBagTierReactor } from "../src/bag-tier-restamp.js";
import type { CatalogAccessor } from "../src/catalog-accessor.js";
import type { VerbContext } from "../src/verb-dispatcher.js";

async function stand() {
  const repo = new Repo({ network: [] });
  const secret = new Uint8Array(32).fill(0xa1);
  const floor = repo.create<LarDoc>(emptyLarDoc());
  const face = await openFaceCatalog(repo, faceCatalogDocUrl(secret), secret);
  const view = makeCatalogView(floor, face);
  const accessor = { handle: async () => view } as unknown as CatalogAccessor;
  return { floor, face, view, accessor };
}
const ctx = {} as VerbContext;
const entry = (title: string, tier?: string) => storedLarRecord(title, { text: "automerge:x", kind: "registry", ...(tier ? { "cap-tier": tier } : {}) }, "test");

describe("the declare act re-stamps the catalog entry", () => {
  test("RED — public -> private leaves F at once, the F-only reader stops listing it", async () => {
    const { floor, face, view, accessor } = await stand();
    const book = bagUri("turning"), other = bagUri("other-public");
    view.change((d) => { d.tiddlers[book] = entry(book, "public"); d.tiddlers[other] = entry(other, "public"); });
    expect(catalogNamedBags(floor.doc())).toContain(book);
    const declared = new Map<string, CapTier>([[book, "private" as CapTier], [other, "public" as CapTier]]);
    const out = await makeRestampBagTierReactor({ catalog: accessor, bagTier: (u) => declared.get(u) ?? null })({ bagUrl: book }, ctx);
    expect(out).toMatchObject({ status: "restamped", tier: null });
    expect(catalogNamedBags(floor.doc())).not.toContain(book);
    expect(catalogNamedBags(face.doc())).toContain(book);
    // CONTROL: an unrelated entry's half stays put.
    expect(catalogNamedBags(floor.doc())).toContain(other);
  });

  test("private -> public stamps at once too (it could wait for registration: it fails toward the face)", async () => {
    const { floor, view, accessor } = await stand();
    const book = bagUri("opening");
    view.change((d) => { d.tiddlers[book] = entry(book, "private"); });
    expect(catalogNamedBags(floor.doc())).not.toContain(book);
    const out = await makeRestampBagTierReactor({ catalog: accessor, bagTier: () => "public" as CapTier })({ bagUrl: book }, ctx);
    expect(out).toMatchObject({ status: "restamped", tier: "public" });
    expect(catalogNamedBags(floor.doc())).toContain(book);
  });

  test("CONTROL — a bag with no entry, and an entry already true, change nothing", async () => {
    const { view, accessor } = await stand();
    const book = bagUri("steady");
    const reactor = makeRestampBagTierReactor({ catalog: accessor, bagTier: () => "public" as CapTier });
    expect(await reactor({ bagUrl: book }, ctx)).toMatchObject({ status: "no-entry" });
    view.change((d) => { d.tiddlers[book] = entry(book, "public"); });
    expect(await reactor({ bagUrl: book }, ctx)).toMatchObject({ status: "unchanged" });
  });
});

describe("a declare changes the tier and leaves the rest of the entry standing", () => {
  test("RED — a bag the vessel minted at its floor keeps its mark, so its entry stays on the half its document rests on", async () => {
    const { floor, face, view, accessor } = await stand();
    const book = bagUri("veil-minted");
    view.change((d) => { d.tiddlers[book] = storedLarRecord(book, { text: "automerge:x", kind: "registry", "cap-tier": "public", "face-reach": "vessel-only", "minted-by": "hex" }, "test"); });
    const out = await makeRestampBagTierReactor({ catalog: accessor, bagTier: () => "private" as CapTier })({ bagUrl: book }, ctx);
    expect(out).toMatchObject({ status: "restamped", tier: null });
    const entry = floor.doc()?.tiddlers[book];
    expect(plainField(entry, "face-reach")).toBe("vessel-only");
    expect(plainField(entry, "minted-by")).toBe("hex");
    expect(plainField(entry, "cap-tier")).toBeUndefined();
    expect(catalogNamedBags(face.doc())).not.toContain(book);
  });
});

describe("the declare act leaves the TW5 docs library's name reserved", () => {
  test("restamp-bag-tier refuses tw5-docs-reserved, so the vessel refuses the name where a caller skips the CLI, and stamps nothing", async () => {
    const { floor, view, accessor } = await stand();
    const docs = bagUri("tw5-docs");
    const before = JSON.stringify(floor.doc());
    await expect(makeRestampBagTierReactor({ catalog: accessor, bagTier: () => "public" as CapTier })({ bagUrl: docs }, ctx)).rejects.toMatchObject({ reason: "tw5-docs-reserved" });
    expect(JSON.stringify(floor.doc())).toBe(before);
    expect(view).toBeDefined();
  });
});

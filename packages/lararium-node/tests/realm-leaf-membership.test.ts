/**
 * HOUSEHOLD SCOPE BY DEFAULT (operator ruling 2026-12-09): every face of the one human seats in every household realm, so a
 * realm leaf h0 minted pours under h1 too; a row of `config/share.tid` stands only as an exception that narrows a realm, and a
 * face it names nowhere reads that leaf OUTSIDE (counted apart, never torn). The pour mints a declared leaf's wiki only inside
 * the household: a realm another human holds (a label recording a realm id this vessel's ledger never bound) mints no shadow.
 */
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import type { ShareEntry } from "@lararium/mesh/share-config";
import { mintsAtPour, pourVerdict, realmLeafOutside } from "../src/founding-pour.js";

const SLUG = "rehearse-realm", LEAF = `realms/${SLUG}/wikis/${SLUG}`;
const H1 = { handleIndex: 1, petname: "rehearse-second" };
const row = (read: string, write = ""): ShareEntry => ({ slug: SLUG, kind: "wiki", read, write });

describe("realm leaf membership: household scope by default, a share row the exception", () => {
  test("RED: with no share row, h0's realm wiki pours under h1 (no seat notes decide)", () => {
    expect(realmLeafOutside(LEAF, SLUG, undefined, H1, false)).toBeNull();
  });
  test("a row that narrows the realm and names h1 nowhere reads it outside, and the pour stays whole", () => {
    const leaf = realmLeafOutside(LEAF, SLUG, row("rehearse-hearth", "rehearse-hearth"), H1, false);
    expect(leaf?.outside).toMatch(/share row for "rehearse-realm".*narrows it/);
    expect(pourVerdict({ leaves: [leaf!] })).toMatchObject({ whole: true, outside: 1 });
  });
  test("a row naming h1 as reader, or `*`, pours it; the owner pours its own realm whatever a row names", () => {
    expect(realmLeafOutside(LEAF, SLUG, row("rehearse-second"), H1, false)).toBeNull();
    expect(realmLeafOutside(LEAF, SLUG, row("*"), H1, false)).toBeNull();
    expect(realmLeafOutside(LEAF, SLUG, row("rehearse-hearth"), H1, true)).toBeNull();
  });
  test("the vessel reads the exception off the share file, never the ledger's seat notes", () => {
    const src = readFileSync(new URL("../src/open-node-vessel.ts", import.meta.url), "utf8");
    expect(src).toMatch(/realmLeafOutside\(leafOf\(leaf\.dir\), leaf\.slug, exceptions\.find\(\(r\) => r\.slug === leaf\.slug\)/);
    expect(src).not.toMatch(/workingLayerSeatHolds\(seatLedger/);
    // the herm wiki's working layer the place holds under every face: its leaf pours under each
    expect(src).toMatch(/const outsideOf = \(leaf: WikiLeaf\): LeafPour \| null => leaf\.owner !== "realm" \|\| isHermWiki\(leaf\.slug\) \? null/);
  });
});

describe("the disk declares: which leaves the pour mints, under the worn face's authority", () => {
  const leaf = (over: Partial<Parameters<typeof mintsAtPour>[0]>) => ({ owner: "realm" as const, pet: "kahu", slug: "kahu", listed: false, bound: [], label: null, ...over });
  test("RED: a fresh realm leaf (no label, no catalog row, no ledger binding) and a fresh face leaf mint", () => {
    expect(mintsAtPour(leaf({}))).toBe(true);
    expect(mintsAtPour(leaf({ label: { petName: "kahu", id: null } }))).toBe(true);
    expect(mintsAtPour(leaf({ owner: "face", pet: "heron", slug: "notes" }))).toBe(true);
  });
  test("a wiki that stands (a catalog row, a ledger binding: a sibling's mint) mints nothing again", () => {
    expect(mintsAtPour(leaf({ listed: true }))).toBe(false);
    expect(mintsAtPour(leaf({ bound: ["realm-h0"] }))).toBe(false);
    expect(mintsAtPour(leaf({ owner: "face", listed: true }))).toBe(false);
  });
  test("RED: a realm another human holds (its label records a realm id this ledger never bound) mints no shadow", () => {
    expect(mintsAtPour(leaf({ label: { petName: "kahu", id: "a".repeat(64) } }))).toBe(false);
  });
  test("a leaf whose slug another realm's label holds mints nothing in this one", () => {
    expect(mintsAtPour(leaf({ pet: "forge", label: { petName: "kahu", id: null } }))).toBe(false);
  });
  test("the vessel mints through the island's init-wiki, the road `wiki init` walks, under the worn face", () => {
    const src = readFileSync(new URL("../src/open-node-vessel.ts", import.meta.url), "utf8");
    expect(src).toMatch(/if \(!mintsAtPour\(\{ owner: leaf\.owner, pet: leaf\.pet, slug: leaf\.slug, listed: listed\.has\(leaf\.slug\), bound: ledgerWorkingLayerRealms\(readLedger\(\), leaf\.slug\), label \}\)\) continue;/);
    expect(src).toMatch(/await askDaemon\("init-wiki", \{ slug: leaf\.slug \}\)/);
  });
});

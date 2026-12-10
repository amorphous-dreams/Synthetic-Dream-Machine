/**
 * A REALM LEAF BELONGS TO THE FACES ITS REALM SEATS (reorg §0, "Sub-roots own many"): h0 mints `rehearse-realm` in its realm;
 * a face born after it (h1) wears and pours. The leaf reads OUTSIDE (another face's realm), never torn, unless the ledger seats
 * h1 in that realm. Membership reads off the realm label's id and the ledger's working-layer bindings against the seat notes.
 */
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { noteWorkingLayer, noteWorkingLayerSeat, ledgerWorkingLayerRealms, privateCabalRealmId, workingLayerSeatHolds } from "@lararium/mesh/working-layer";
import { pourVerdict, realmLeafOutside } from "../src/founding-pour.js";

const H0 = "group-h0", H1 = "group-h1", SLUG = "rehearse-realm", LEAF = `realms/${SLUG}/wikis/${SLUG}`;
const ledgerWith = (seats: readonly string[]): { ledger: LarDoc; realm: string } => {
  const ledger = emptyLarDoc() as LarDoc;
  const realm = privateCabalRealmId(H0, SLUG);
  noteWorkingLayer(ledger, realm, SLUG);
  for (const face of seats) noteWorkingLayerSeat(ledger, realm, SLUG, face, `agent-${face}`);
  return { ledger, realm };
};
const verdictFor = (ledger: LarDoc, face: string, labelId: string | null) =>
  realmLeafOutside(LEAF, SLUG, [labelId, ...ledgerWorkingLayerRealms(ledger, SLUG)], (r) => workingLayerSeatHolds(ledger, r, face));

describe("realm leaf membership", () => {
  test("h0's realm wiki reads outside for h1, and the pour stays whole", () => {
    const { ledger } = ledgerWith([H0]);
    const leaf = verdictFor(ledger, H1, null);
    expect(leaf?.outside).toMatch(/another face's realm holds "rehearse-realm"/);
    const v = pourVerdict({ leaves: [leaf!] });
    expect(v).toMatchObject({ whole: true, outside: 1 });
  });
  test("the founder pours its own realm leaf", () => {
    expect(verdictFor(ledgerWith([H0]).ledger, H0, null)).toBeNull();
  });
  test("a face the ledger seats in the realm (a share) pours it", () => {
    expect(verdictFor(ledgerWith([H0, H1]).ledger, H1, null)).toBeNull();
  });
  test("the realm label's id alone names the realm when the ledger binds no slug", () => {
    const realm = privateCabalRealmId(H0, SLUG);
    expect(realmLeafOutside(LEAF, SLUG, [realm], () => false)?.outside).toBeDefined();
  });
  test("a wiki no realm holds yet pours, so its mint road still speaks", () => {
    expect(realmLeafOutside(LEAF, SLUG, [null], () => false)).toBeNull();
  });
  test("the vessel reads membership before it arms a realm leaf's watch", () => {
    const src = readFileSync(new URL("../src/open-node-vessel.ts", import.meta.url), "utf8");
    expect(src).toMatch(/realmLeafOutside\(leafOf\(leaf\.dir\), leaf\.slug, \[labelIdOf\(leaf\.slug\), \.\.\.ledgerWorkingLayerRealms\(seatLedger, leaf\.slug\)\]/);
    expect(src).toMatch(/workingLayerSeatHolds\(seatLedger, realmId, wornDeviceGroup\)/);
    // the herm wiki's working layer the place holds under every face: its leaf pours under each
    expect(src).toMatch(/const outsideOf = \(leaf: WikiLeaf\): LeafPour \| null => leaf\.owner !== "realm" \|\| isHermWiki\(leaf\.slug\) \? null/);
    expect(src).toMatch(/const outside = leaf !== undefined \? outsideOf\(leaf\) : null;\n\s+if \(outside !== null\) \{ named\.push\(outside\);[^\n]*continue; \}\n\s+pouring\.push\(/);
  });
});

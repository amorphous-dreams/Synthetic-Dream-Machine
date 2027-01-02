/**
 * faced-boot-requires-proof — no face stands on unproved ground. In a browser the boot wears a face, so its composer proves it there.
 * On a node nobody sits: each face proves itself as it lights (`siblingFaceProof`, whose behaviour `sibling-proof` carries), and a book
 * that names a plane the face never signed lights nothing. A source weld over both composers (the boot itself needs a founded vessel; the face-boot-proof mesh tests carry
 * the behaviour): the proof block stands under the anchor alone, names the missing plane by refusal, hands the device edge to
 * the proof, and pins the verified head back into the anchor. CONTROL: the proof block still calls `proveFaceFromLog`.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const read = (rel: string): string => readFileSync(join(import.meta.dirname, "..", "..", rel), "utf8");

describe("a faced boot proves its face", () => {
  for (const [name, rel, plane, pin] of [
    ["browser composer", "lararium-browser/src/open-browser-vessel.ts", "wornPlaneUrl", "keepBrowserFaceAnchor(idbName, pinned)"],
  ] as const) {
    test(`RED: ${name} refuses a sealed anchor with no persona plane named, and pins the verified head`, () => {
      const src = read(rel);
      const proofAt = src.indexOf("proveFaceFromLog({");
      expect(proofAt, "CONTROL: the composer still proves the face").toBeGreaterThan(0);
      const before = src.slice(Math.max(0, proofAt - 900), proofAt);
      expect(before).toContain(`if (!${plane}) throw new Error(`);
      expect(before).toContain("names no persona plane for a face with a sealed anchor");
      const block = src.slice(proofAt, proofAt + 3000);
      expect(block).toMatch(/edge: (deviceEdge|wornEdge)/);
      expect(block).toContain(pin);
    });
  }

  test("RED: a node face lights only on its own proof: no proof stands no relation, and a plane its log never signed lights nothing", () => {
    const src = read("lararium-node/src/open-node-vessel.ts"), proof = read("lararium-mesh/src/sibling-proof.ts");
    expect(proof, "CONTROL: the proof reads the signed log").toContain("proveFaceFromLog({");
    expect(src).toContain("return await siblingFaceProof({ group: plane.personaGroupId, personaUrl: plane.url, anchor: other, chain,");
    expect(src).toMatch(/siblingRelationOf = async [\s\S]{0,260}\(await proofOfOtherFace\(plane\)\)\?\.relation \?\? null : null;/);
    expect(src).toMatch(/if \(plane && foreignPlanes\.has\(group\)\) throw new Error\(/);
  });

  for (const [name, rel, proves] of [
    ["node composer", "lararium-node/src/open-node-vessel.ts", "if (await proveOtherFace(plane)) {"],
    ["browser composer", "lararium-browser/src/open-browser-vessel.ts", "proveFaceFromLog({"],
  ] as const) {
    test(`RED: ${name} registers a persona plane only where a face proof vouched for its url`, () => {
      const src = read(rel);
      expect(src, "no registration reads every bootstrap plane ungated").not.toMatch(/for \(const plane of (bootstrap|social)\.personaPlanes\)\s*\{?\s*registerInCatalog\(/);
      expect(src).toMatch(/registerPersonaPlanes\((bootstrap|social)\.personaPlanes, provenPlanes, /);
      const proofAt = src.indexOf(proves);
      const registerAt = src.indexOf(".personaPlanes, provenPlanes, ");
      expect(proofAt, "CONTROL: the faces' proof stands").toBeGreaterThan(0);
      expect(registerAt, "the registration follows the proof").toBeGreaterThan(proofAt);
    });
  }

  test("RED: a light raises one anchor by its lease and its newest log together, so neither erases the other", () => {
    const src = read("lararium-node/src/open-node-vessel.ts");
    expect(src).toContain("const standing = hats.of(group)?.anchor ?? entry.faceAnchor ?? null, head = proved.projection.head;");
    expect(src).toContain("const leased = raiseAnchorFromSlots(standing, leaseSlotTexts(");
    expect(src).toContain("const raised = head ? raiseFaceFrontier(leased, { actSeq: head.seq, actCid: head.cid }) : leased;");
    expect(src).toContain("{ await keepFaceAnchorOfGroup(raised); if (current()) hats.dress(group, { anchor: raised }); }");
    expect((src.match(/keepFaceAnchorOfGroup\(/g) ?? []).length, "one hand writes the anchor").toBe(1);
  });
  test("RED: both composers prove the intents url before registering it; CONTROL: they still register the circles plane", () => {
    for (const rel of ["lararium-node/src/open-node-vessel.ts", "lararium-browser/src/open-browser-vessel.ts"]) {
      const src = read(rel);
      if (rel.includes("browser")) expect(src).toMatch(/planes: \{[^}]*intents:/s);
      else expect(src).toMatch(/urls: \{[^}]*intents: otherFace\.intentsUrl/);
      // Both bootstraps rest unsealed (the node's a cleartext file, the browser's plain IndexedDB), so both register the mounted
      // siblings only as the signed log names them (provenPlaneUrls): one rule, read by capability and never by host.
      if (rel.includes("browser")) expect(src).toMatch(/provenPlaneUrls\(/);
      else expect(read("lararium-mesh/src/sibling-proof.ts")).toMatch(/provenPlaneUrls\(/);   // the node's proof hands them over
      expect(src).toMatch(rel.includes("browser") ? /registerProvenPlanes\(registerInCatalog, / : /registerProvenPlanes\(registerInCatalogOf\(group\), group, proved\.planes\)/);
      expect(src).not.toMatch(/registerInCatalog\(wornFace\.\w+\s*,\s*(?:bootstrap|social)\.\w+Url\s*\)/);
    }
  });

  test("RED: a face's group reads from its own proof, never from the bootstrap's group text", () => {
    const src = read("lararium-node/src/open-node-vessel.ts");
    expect(src, "CONTROL: each light dresses its own hat").toContain("hats.stand({ ...hatOfMount({ handleIndex: entry.handleIndex, personaGroupId: group,");
    expect(src).not.toMatch(/faceBootTiddlers\??\.\[PERSONA_GROUP_ID_TIDDLER\]/);
  });

  test("RED: the browser mounts and authorizes no plane off its bootstrap's own list; the node registers its mounted group's four and no face's by list", () => {
    const browser = read("lararium-browser/src/open-browser-vessel.ts");
    expect(browser).not.toMatch(/\.\.\.\(social\.personaUrl \? \{ personaUrl: social\.personaUrl \}/);
    expect(browser).not.toMatch(/fleets: social\.personaPlanes\.map/);
    const node = read("lararium-node/src/open-node-vessel.ts");
    expect(node).not.toContain("const otherFaces = new Set(bootstrap.personaPlanes");
  });

  test("RED: the selves plane reads the proven planes, never the bootstrap's list; CONTROL: the proof loops still read each entry to prove it", () => {
    const node = read("lararium-node/src/open-node-vessel.ts");
    expect(node).toContain("repoPersonaSelvesPlane(repo, [...provenPlanes].map(");
    expect(node).not.toMatch(/repoPersonaSelvesPlane\(repo, bootstrap\.personaPlanes/);
    expect(node).toContain("provenPlanes.set(plane.personaGroupId, plane.url)");
    expect(node).toMatch(/if \(await proveOtherFace\(plane\)\) \{\s*provenPlanes\.set\(/);
  });

  test("RED: a face lights under the anchor its home keeps, and each light rests the raised one there, so the next light floors under it", () => {
    const node = read("lararium-node/src/open-node-vessel.ts");
    expect(node).toContain("anchors: loadIdentityAnchors, anchor: loadFaceAnchorOfGroup,");
    expect(node).toMatch(/void noteLight\(entry, current\)/);
    expect(node).toMatch(/const noteLight = async [\s\S]{0,1800}raiseAnchorFromSlots\(standing, leaseSlotTexts\([\s\S]{0,400}keepFaceAnchorOfGroup\(raised\)/);
  });
});

/**
 * faced-boot-requires-proof — a boot that mounts a sealed face anchor cannot skip its proof by leaving the persona plane out of
 * the bootstrap. A source weld over both composers (the boot itself needs a founded vessel; the face-boot-proof mesh tests carry
 * the behaviour): the proof block stands under the anchor alone, names the missing plane by refusal, hands the device edge to
 * the proof, and pins the verified head back into the anchor. CONTROL: the proof block still calls `proveFaceFromLog`.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const read = (rel: string): string => readFileSync(join(import.meta.dirname, "..", "..", rel), "utf8");

describe("a faced boot proves its face", () => {
  for (const [name, rel, plane, pin] of [
    ["node composer", "lararium-node/src/open-node-vessel.ts", "bootstrap.personaUrl", "keepFaceAnchorOfGroup(pinned)"],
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

  for (const [name, rel] of [
    ["node composer", "lararium-node/src/open-node-vessel.ts"],
    ["browser composer", "lararium-browser/src/open-browser-vessel.ts"],
  ] as const) {
    test(`RED: ${name} registers a persona plane only where a face proof vouched for its url`, () => {
      const src = read(rel);
      expect(src, "no registration reads every bootstrap plane ungated").not.toMatch(/for \(const plane of (bootstrap|social)\.personaPlanes\)\s*\{?\s*registerInCatalog\(/);
      expect(src).toMatch(/provenPlanes\.get\(plane\.personaGroupId\) === plane\.url\) registerInCatalog\(/);
      const proofAt = src.indexOf("proveFaceFromLog({");
      const registerAt = src.indexOf("provenPlanes.get(plane.personaGroupId) === plane.url");
      expect(proofAt, "CONTROL: the mounted face's proof stands").toBeGreaterThan(0);
      expect(registerAt, "the registration follows the mounted face's proof").toBeGreaterThan(proofAt);
    });
  }

  test("RED: the node boot's two anchor writes chain through the standing anchor, so a lease raise never erases the act pin", () => {
    const src = read("lararium-node/src/open-node-vessel.ts");
    expect(src).toContain("const standing = anchorNow() ?? faceAnchor;");
    expect(src).toContain("const raised = raiseAnchorFromSlots(standing, slots, personaKelChain);");
    expect(src).toContain("{ await keepFaceAnchorOfGroup(raised); dress({ anchor: raised }); }");
    expect(src).not.toMatch(/raiseAnchorFromSlots\(faceAnchor,/);
    expect(src).toContain("{ await keepFaceAnchorOfGroup(pinned); dress({ anchor: pinned }); }");
  });
  test("RED: both composers prove the intents url before registering it; CONTROL: they still register the circles plane", () => {
    for (const rel of ["lararium-node/src/open-node-vessel.ts", "lararium-browser/src/open-browser-vessel.ts"]) {
      const src = read(rel);
      expect(src).toMatch(/planes: \{[^}]*intents:/s);
      // Both bootstraps rest unsealed (the node's a cleartext file, the browser's plain IndexedDB), so both register the mounted
      // siblings only as the signed log names them (provenPlaneUrls): one rule, read by capability and never by host.
      expect(src).toMatch(/provenPlaneUrls\(wornFaceProjection,/);
      expect(src).toMatch(/registerInCatalog\(wornFace\[key\],/);
      expect(src).not.toMatch(/registerInCatalog\(wornFace\.\w+\s*,\s*(?:bootstrap|social)\.\w+Url\s*\)/);
    }
  });

  test("RED: the mounted face's gates, same-operator views and Kahu mount read sealed custody's group, never the bootstrap's group text, and the views and gates wait for the proof", () => {
    const src = read("lararium-node/src/open-node-vessel.ts");
    expect(src).toContain("if (openedMount) { hats.stand(hatOfMount(openedMount)); hats.wear(openedMount.personaGroupId); }");
    expect(src).toContain("faceFleetViews(() => (hats.worn()?.proof ? faceBootTiddlers : null), wornGroup,");
    expect(src).toContain("return hat?.proof ? { face: hat.ordinal, personaGroup: hat.group } : null;");
    expect(src).toContain("personaGroupId: wornGroup(),");
    expect(src).not.toMatch(/faceBootTiddlers\??\.\[PERSONA_GROUP_ID_TIDDLER\]/);
    expect(src).toContain("dress({ proof: { projection: proof.projection, relation: faceRelationOf(proof.projection), kel: { prefix: personaKelPrefix, chain: personaKelChain } } });");
  });

  test("RED: the browser mounts the plane its proof checked and authorizes only proven planes; the node registers its mounted group's four and no face's by list", () => {
    const browser = read("lararium-browser/src/open-browser-vessel.ts");
    expect(browser).toContain("{ personaUrl: provenWornPlaneUrl, personaBagId: personaBagIdFor(wornGroup) }");
    expect(browser).toContain("fleets: [...provenPlanes.keys()].map(");
    expect(browser).not.toMatch(/\.\.\.\(social\.personaUrl \? \{ personaUrl: social\.personaUrl \}/);
    expect(browser).not.toMatch(/fleets: social\.personaPlanes\.map/);
    const node = read("lararium-node/src/open-node-vessel.ts");
    expect(node).toContain("fleets: personaGroupId && wornFaceProved ? [{");
    expect(node).not.toContain("const otherFaces = new Set(bootstrap.personaPlanes");
  });

  test("RED: the selves plane reads the proven planes, never the bootstrap's list; CONTROL: the proof loops still read each entry to prove it", () => {
    const node = read("lararium-node/src/open-node-vessel.ts");
    expect(node).toContain("repoPersonaSelvesPlane(repo, [...provenPlanes].map(");
    expect(node).not.toMatch(/repoPersonaSelvesPlane\(repo, bootstrap\.personaPlanes/);
    expect(node).toContain("provenPlanes.set(plane.personaGroupId, plane.url)");
    expect(node).toContain("provenPlanes.set(personaGroupId, bootstrap.personaUrl)");
  });

  test("RED: the verified lease raises the anchor BEFORE the daemon snapshots it, so its live join and grant reads floor under the raised epoch (read 6, entry 2) (`e2e/hat-stands-in-its-island` reads that the snapshot carries it: a daemon with no anchor refuses to open)", () => {
    const node = read("lararium-node/src/open-node-vessel.ts");
    const raise = node.indexOf("raiseAnchorFromSlots(standing, slots, personaKelChain)");
    const snapshot = node.indexOf("const daemonAuthNow = (joinedFaces: readonly JoinedFaceAuth[]) => ({");
    const daemon = node.indexOf("standDaemonIsland({");
    expect(raise).toBeGreaterThan(0);
    expect(raise, "the raise precedes the snapshot").toBeLessThan(snapshot);
    expect(snapshot).toBeLessThan(daemon);
  });
});

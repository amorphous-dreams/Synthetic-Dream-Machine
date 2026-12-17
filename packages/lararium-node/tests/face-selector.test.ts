/**
 * face-selector — the worn face sets the default reach (rulings/the-worn-face-is-the-default-reach): a command naming no face
 * acts as the one face standing open, else the worn (mounted) face. Reds: two faces open and none worn refuse by name and list
 * them; anchors never pick the face; no face refuses. Controls: a named face wins, the worn face resolves, one face open resolves
 * it, a vessel's one face resolves even when it is not h0.
 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { keepHouse } from "./support/kept-house.js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateOrLoadVesselIdentity, generateOrLoadPersonaGroupRoot, setMountedFace } from "../src/node-vessel-identity.js";
import { seatedCustody } from "../src/custody-seat.js";
import { readFaceIndexSync } from "../src/face-index.js";
import { larIdentityDir } from "../src/vessel-paths.js";
import { FaceNotNamed, resolveFace } from "../src/face-selector.js";
import { seedFaceAtom } from "./atom-fixture.js";

let root: string; let prior: string | undefined;
const house = keepHouse("lares-face-selector-", async () => {
  await generateOrLoadVesselIdentity({ placeFoundingCard: { readBack: async () => {} } });
});
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "lares-face-sel-")); prior = process.env["LAR_ROOT"]; process.env["LAR_ROOT"] = root;
  house.into(root);
});
afterEach(() => { if (prior === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = prior; rmSync(root, { recursive: true, force: true }); });

describe("resolveFace", () => {
  it("RED: a vessel with no face refuses by name", async () => {
    await expect(resolveFace()).rejects.toBeInstanceOf(FaceNotNamed);
  });
  it("CONTROL: the one face resolves even when it is not h0", async () => {
    await generateOrLoadPersonaGroupRoot(3); await seedFaceAtom(3);
    expect(await resolveFace()).toBe(3);
  });
  it("two faces open: a command naming none acts as the worn face, and with none worn refuses by name", async () => {
    for (const i of [0, 1]) { await generateOrLoadPersonaGroupRoot(i); await seedFaceAtom(i); }
    await expect(resolveFace()).rejects.toThrow(/faces h0, h1 open and wears none of them: wear one/);
    setMountedFace(1);                                   // the wear sets the default reach
    try { expect(await resolveFace()).toBe(1); } finally { setMountedFace(undefined); }
    expect(await resolveFace(1)).toBe(1);                // CONTROL: a named face wins
    expect(await resolveFace(0)).toBe(0);
  });
  it("RED: two faces open, one holding its anchors, none worn: anchors never pick the face", async () => {
    for (const i of [0, 1]) await generateOrLoadPersonaGroupRoot(i);
    await seedFaceAtom(0);                               // h0 alone holds anchors; h1 stands open with none
    await expect(resolveFace()).rejects.toThrow(/faces h0, h1 open and wears none of them/);
    expect(await resolveFace(1)).toBe(1);                // CONTROL: the named face wins, anchored or not
  });
  it("CONTROL: with one of two faces left open, that face resolves", async () => {
    for (const i of [0, 1]) { await generateOrLoadPersonaGroupRoot(i); await seedFaceAtom(i); }
    const custodyId = (readFaceIndexSync(larIdentityDir()).faces[0] as { custodyId: string }).custodyId;
    await seatedCustody()!.lockFace(custodyId);
    expect(await resolveFace()).toBe(1);
  });
});

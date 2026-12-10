/**
 * backup-at-pulama — `lares vault backup` under a pūlama sends a frame with no route and no key, and writes the whole bundle
 * the pūlama sealed; a refusal writes no file.
 */
import { afterEach, describe, expect, test } from "vitest";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bindBundleRoutes, encodeFaceBundle, mintBundleKey } from "@lararium/mesh/face-bundle";
import { nativeKdf } from "@lararium/mesh/node";
import { cutBundleAtPulama } from "../src/vault-backup.js";

const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });
const scratch = () => { const d = mkdtempSync(join(tmpdir(), "lar-backup-at-pulama-")); dirs.push(d); return d; };

describe("vault backup under a pūlama", () => {
  test("A1 the frame carries no route and no key, and the bundle lands whole", async () => {
    const key = mintBundleKey();
    const tree = await bindBundleRoutes(key, [{ t: 1, pins: [{ kind: "passphrase", passphrase: "p" }] }], nativeKdf);
    const bundle = encodeFaceBundle(tree, new Uint8Array(64).fill(9));
    const frames: unknown[] = [];
    const out = join(scratch(), "face-0.bundle");
    const landed = await cutBundleAtPulama({ face: 0, out, send: async (f) => { frames.push(f); return { op: "backup", bundle: Buffer.from(bundle).toString("base64"), face: { handleIndex: 0, verifyingKey: "ab".repeat(32) }, holds: [], carries: { keyEvents: 1, faceProofKeys: 0, handleBookRecords: 0, petname: false, handle: false, recoveryContacts: 0 } }; } });
    expect(frames).toEqual([{ op: "backup", credentials: [], face: 0 }]);
    expect(landed).toMatchObject({ ok: true, out, slots: 1, bytes: bundle.length });
    expect(Buffer.compare(readFileSync(out), Buffer.from(bundle))).toBe(0);
  });

  test("A2 a refusal writes no file and names the hand verb", async () => {
    const out = join(scratch(), "face-0.bundle");
    const landed = await cutBundleAtPulama({ face: 0, out, send: async () => ({ op: "backup", status: "error", errorMessage: "no backup grant stands at the pūlama for h0: tools/lares-container.sh pulama backup 0", refusal: { reason: "no-backup-grant" } }) });
    expect(landed).toMatchObject({ ok: false, reason: "no-backup-grant" });
    expect(existsSync(out)).toBe(false);
  });
});

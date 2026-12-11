/**
 * pulama-backup — the pūlama's hand door proves a face's OWN route, opens its root there and binds the bundle under that same
 * route; the vessel's backup cuts the body with the root left out and the keeper seals it whole (`pulama backup N`, then
 * `lares vault backup face=N out=…`). No route, bundle key or root seed crosses to the vessel.
 *
 *   B1  a shut face refuses `face-shut`, a route that opens no slot refuses `no-slot-opens`, an unlit keeper `pulama-locked`;
 *       none of them grants, and the vessel's session reads no key.
 *   B2  the face's own route grants ONE backup: the vessel reads the memory key, hands a body naming the face's own root with the
 *       placeholder seed, and gets a bundle whose key opens under the SAME route and whose body carries the real seed. The grant
 *       spends with the seal; no answer or log line carries the route or the seed. A face outside the lit set refuses `outside-the-lei`.
 *   B3  a body naming another root refuses `backup-body-foreign` and leaves the grant standing.
 *   B4  the lock forgets every grant.
 *   B5  a backup that granted exits 0, any other reading 1.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bindBundleRoutes, bundleMemoryKeypair, faceBundleBodyBytes, mintBundleKey, openBundleKey, openFaceBundleBody, readFaceBundle, readFaceBundleBody, type FaceBundleBody } from "@lararium/mesh/face-bundle";
import { hex } from "@lararium/mesh/crypto";
import { nativeKdf } from "@lararium/mesh/node";
import { personaGroupDigest } from "../src/persona-group-file.js";
import { pulamaHandDoor } from "../src/pulama-hand.js";
import type { PulamaHolder } from "../src/pulama-holder.js";
import { handVerbExit } from "../src/pulama-verbs.js";
import { pulamaImage, pulamaRecords } from "../src/pulama-state.js";
import { ROOT_AT_THE_PULAMA } from "../src/face-bundle-cut.js";
import { FIXTURE_PASSPHRASE } from "./custody-seat-fixture.js";
import { fixtureSlots, litSet, openGate, standPulama, type PulamaFixture } from "./pulama-fixture.js";

vi.setConfig({ testTimeout: 180_000 });

let fx: PulamaFixture | null = null;
let vessel: PulamaHolder | null = null;
const dirs: string[] = [];
afterEach(async () => {
  await vessel?.lock(); vessel = null;
  await fx?.drop(); fx = null;
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const GROUPS = ["group-backup-steward", "group-backup-engineer"] as const;
const ROUTE = [{ kind: "passphrase" as const, passphrase: FIXTURE_PASSPHRASE }];
const ROOT_KEY = "ab".repeat(32);
const SEED = randomBytes(32);

/** The body a vessel cuts under a pūlama: the face's own root public key, the placeholder seed. */
const bodyFor = (verifyingKey: string, handleIndex = 0): FaceBundleBody => ({
  root: { signingKey: ROOT_AT_THE_PULAMA, verifyingKey }, rosterLine: { handleIndex, verifyingKey },
  anchors: { signerDid: "did:key:z6Mk-test", personaKelPrefix: "E-test" }, kel: [], names: { petname: "kiaʻi" },
  faceProofKeys: [], handleBook: { records: [] }, recoveryContactSet: null, memory: { section: "", holds: [] }, addressSecret: "cd".repeat(32),
});
const b64 = (body: FaceBundleBody) => Buffer.from(faceBundleBodyBytes(body)).toString("base64");

async function standing(opts: { readonly shut?: boolean } = {}) {
  fx = await standPulama("pulama-backup", () => openGate({ faces: litSet(0), coldReads: [] }));
  const faces = [];
  for (const [ordinal, group] of GROUPS.entries()) {
    faces.push(await fx.kept.foundFace({ group: personaGroupDigest(group), ordinal, slots: fixtureSlots }));
    await fx.kept.writeRecord("identity", `anchors-h${ordinal}.json`, new TextEncoder().encode(JSON.stringify({ personaGroupId: group, meshCabalDocIdHex: "ab" })));
  }
  if (opts.shut) await fx.kept.lockFace(faces[0]!.custodyId);
  const dir = mkdtempSync(join(tmpdir(), "lar-pulama-backup-")); dirs.push(dir);
  const lines: string[] = [];
  const grants: number[] = [];
  const backup = {
    grant: async (ordinal: number, credentials: readonly { kind: string; passphrase?: string }[]) => {
      grants.push(ordinal);
      const bundleKey = mintBundleKey();
      const pins = credentials.flatMap((c) => (c.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: c.passphrase! }] : []));
      return { bundleKey, tree: await bindBundleRoutes(bundleKey, [{ t: 1, pins }], nativeKdf), seed: Uint8Array.from(SEED), verifyingKey: ROOT_KEY };
    },
  };
  const door = pulamaHandDoor({ holder: fx.kept, server: fx.server, image: pulamaImage(dir), records: pulamaRecords(dir), backup, onLog: (l) => lines.push(l) });
  vessel = fx.vessel();
  await vessel.unlock([]);
  return { door, lines, vessel, grants };
}

describe("the pūlama keeps a face's backup in its own hand: one route proves, opens the root and binds the bundle", () => {
  test("B1 shut, wrong-route and unlit asks refuse before anything grants", async () => {
    const shut = await standing({ shut: true });
    expect(await shut.door({ op: "backup", face: 0, credentials: ROUTE })).toMatchObject({ op: "backup", reading: "face-shut", face: 0 });
    expect(shut.grants).toEqual([]);
    await fx!.drop(); fx = null; await vessel?.lock(); vessel = null;
    const p = await standing();
    const wrong = await p.door({ op: "backup", face: 0, credentials: [{ kind: "passphrase", passphrase: "not-this-face's-route" }] });
    expect(wrong).toMatchObject({ op: "backup", reading: "no-slot-opens", face: 0 });
    expect(p.grants).toEqual([]);
    expect(await p.vessel.backupKey(0)).toBeNull();
    await p.door({ op: "lock" });
    expect(await p.door({ op: "backup", face: 0, credentials: ROUTE })).toMatchObject({ op: "backup", reading: "pulama-locked" });
  });

  test("B2 one grant: the vessel cuts, the keeper seals the real root under the same route, and the grant spends once", async () => {
    const p = await standing();
    const a = await p.door({ op: "backup", face: 0, credentials: ROUTE });
    expect(a).toMatchObject({ op: "backup", reading: "granted", face: 0 });
    expect((a["lines"] as string[]).join("\n")).toContain("lares vault backup face=0");
    const key = await p.vessel.backupKey(0);
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    const bundle = await p.vessel.backupSeal(0, b64(bodyFor(ROOT_KEY)));
    expect(typeof bundle).toBe("string");
    const read = readFaceBundle(Uint8Array.from(Buffer.from(bundle!, "base64")));
    if (read.reading !== "readable") throw new Error(read.why);
    const opened = await openBundleKey(read.tree, ROUTE, nativeKdf);
    if (!("bundleKey" in opened)) throw new Error(`the bundle did not open under the face's own route: ${JSON.stringify(opened)}`);
    expect(hex(bundleMemoryKeypair(opened.bundleKey).public), "the memory key the vessel sealed to derives from the bundle's own key").toBe(key);
    const body = readFaceBundleBody(openFaceBundleBody(read.sealedBody, opened.bundleKey)!);
    expect(body?.root).toEqual({ signingKey: hex(SEED), verifyingKey: ROOT_KEY });
    expect(await p.vessel.backupSeal(0, b64(bodyFor(ROOT_KEY))), "a grant spends once").toBeNull();
    expect(JSON.stringify([a, p.lines, fx!.lines])).not.toContain(FIXTURE_PASSPHRASE);
    expect(JSON.stringify([a, p.lines, fx!.lines])).not.toContain(hex(SEED));
    expect(await p.door({ op: "backup", face: 1, credentials: ROUTE })).toMatchObject({ reading: "granted", face: 1 });
    await expect(p.vessel.backupKey(1)).rejects.toMatchObject({ reading: "outside-the-lei" });
  });

  test("B3 a body naming another root seals nothing, and the grant stands", async () => {
    const p = await standing();
    expect(await p.door({ op: "backup", face: 0, credentials: ROUTE })).toMatchObject({ reading: "granted" });
    await expect(p.vessel.backupSeal(0, b64(bodyFor("cd".repeat(32))))).rejects.toMatchObject({ reading: "backup-body-foreign" });
    expect(await p.vessel.backupSeal(0, b64(bodyFor(ROOT_KEY)))).not.toBeNull();
  });

  test("B4 the lock forgets every grant", async () => {
    const p = await standing();
    expect(await p.door({ op: "backup", face: 0, credentials: ROUTE })).toMatchObject({ reading: "granted" });
    await p.door({ op: "lock" });
    await p.door({ op: "light", credentials: ROUTE });
    vessel = fx!.vessel();
    await vessel.unlock([]);
    expect(await vessel.backupKey(0)).toBeNull();
  });

  test("B5 a backup that granted exits 0, any other reading 1", () => {
    expect(handVerbExit("backup", { op: "backup", reading: "granted" })).toBe(0);
    for (const reading of ["face-shut", "no-slot-opens", "pulama-locked", "root-unopened"]) expect(handVerbExit("backup", { op: "backup", reading })).toBe(1);
  });
});

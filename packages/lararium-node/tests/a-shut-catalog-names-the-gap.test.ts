/** A visit to a lit face whose own catalog will not open: the answer names the gap and claims nothing of what that face holds. */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { faceCatalogDocUrl } from "@lararium/mesh/catalog-view";
import { hexToBytes } from "@lararium/mesh/crypto";
import { VerbTable } from "@lararium/tw5";
import { operatorDaemonOptions } from "@lararium/keyhive/operator-daemon-behavior";
import { writeFaceLabel } from "../src/face-labels.js";
import { houseFaceRealms } from "../src/face-realms.js";
import { standFoundedIsland, foundedHivePort } from "./stand-founded-island.js";

const WORN = "11111111-1111-4111-8111-111111111111";
const SIBLING = "22222222-2222-4222-8222-222222222222";
const ADDRESS = "lar:///ha.ka.ba/probe/face-realms.reach-their.daemon";
let root: string;
let priorRoot: string | undefined;
beforeEach(() => { priorRoot = process.env["LAR_ROOT"]; root = mkdtempSync(join(tmpdir(), "lar-face-realms-")); process.env["LAR_ROOT"] = root; });
afterEach(() => { if (priorRoot === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = priorRoot; rmSync(root, { recursive: true, force: true }); });

describe("a lit face's NAMED wiki receives a visit through the real wiring (lar://B@notes/x)", () => {
  const teardown: Array<() => void> = [];
  afterEach(() => { while (teardown.length) teardown.pop()!(); });
  const entryOf = (auth: any) => {
    const { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex, faceAddressSecret, registerBags } = auth;
    return { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex, faceAddressSecret, registerBags };
  };

  test("RED: a catalog that will not open names the gap, and says nothing of what the face holds", async () => {
    writeFaceLabel({ relation: WORN, petname: "mara", handleIndex: 0 }, root);
    writeFaceLabel({ relation: SIBLING, petname: "ahi-nalu", handleIndex: 1 }, root);
    const a = await standFoundedIsland(teardown);
    const b = await standFoundedIsland(teardown, { seedOffset: 10 });
    const manifest = { daemonAuth: { ...a.daemonAuth, handleIndex: 0, faceRelation: WORN, joinedFaces: [{ ...entryOf(b.daemonAuth), handleIndex: 1, faceRelation: SIBLING }] } } as never;
    // Every read of the joined face's catalog fails here, as a torn file's would; every other document opens.
    const secret = b.daemonAuth.faceAddressSecret as string, shut = faceCatalogDocUrl(hexToBytes(secret)), { repo } = a.ctx as { repo: { find: (url: string, ...more: unknown[]) => unknown } }, find = repo.find.bind(repo);
    let asked = 0;
    repo.find = (url, ...more) => { if (String(url) !== shut) return find(url, ...more); asked += 1; throw new Error("that file does not open"); };
    const opts = operatorDaemonOptions(manifest, { faceRealms: houseFaceRealms, dyadReading: () => "clear", hivePort: await foundedHivePort() } as never);
    await opts.verifierFactory!(a.ctx);
    await opts.facesSettled();
    const registry = new VerbTable();
    opts.wireWorkerVerbs!(registry, a.ctx);
    // The visit door as the fold hands it: the registered tiddler-get with B's ordinal and the wiki word (the fold's own output, proved apart).
    const get = registry.get("tiddler-get")!;
    const ctxOf = { daemon: {} as never, invocation: { requestId: "r1" } as never, cap: async () => ({ ok: true }), presenter: `0x${a.daemonAuth.atom.key}`, local: true } as never;
    const visit = (recipe: string) => get({ title: ADDRESS, recipe, target: 1 }, ctxOf) as Promise<unknown>;
    const said = (recipe: string) => visit(recipe).then(() => null, (e: unknown) => e as { reason?: string; message?: string });
    const gap = await said("notes");
    expect(asked, "CONTROL: the house tried that very catalog").toBeGreaterThan(0);
    expect(gap?.reason, String(gap?.message)).toBe("cross-face-wiki-unreached");
    expect(gap?.message).toContain("does not open");
    expect(gap?.message).not.toContain("holds no wiki");
  });
});

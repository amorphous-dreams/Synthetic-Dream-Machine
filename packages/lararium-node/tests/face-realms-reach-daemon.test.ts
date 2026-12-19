/**
 * EACH LIT FACE'S REALM REACHES ITS DAEMON WIKI (a-realm-always-holds-its-own-wiki). `<face>:lar:///x` folds to the face's
 * daemon wiki through the island's own wire (`operatorDaemonOptions` -> `wireWorkerVerbs` -> the `call` verb), the pet names
 * read off the label shelf at each call. A missing wire reads red here: the fold refuses `address-owner-unknown`.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { VerbTable } from "@lararium/tw5";
import { operatorDaemonOptions } from "@lararium/keyhive/operator-daemon-behavior";
import { writeFaceLabel } from "../src/face-labels.js";
import { faceRealmsOf, houseFaceRealms } from "../src/face-realms.js";

const ATOM = "b".repeat(64);
const WORN = "11111111-1111-4111-8111-111111111111";
const SIBLING = "22222222-2222-4222-8222-222222222222";
const ADDRESS = "lar:///ha.ka.ba/probe/face-realms.reach-their.daemon";
let root: string;
let priorRoot: string | undefined;
beforeEach(() => { priorRoot = process.env["LAR_ROOT"]; root = mkdtempSync(join(tmpdir(), "lar-face-realms-")); process.env["LAR_ROOT"] = root; });
afterEach(() => { if (priorRoot === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = priorRoot; rmSync(root, { recursive: true, force: true }); });

describe("faceRealmsOf: only the caller's own realm folds to its daemon wiki", () => {
  test("the caller maps to default, another lit face is named apart, an unknown caller maps nothing, and a rename follows the shelf at each call", () => {
    writeFaceLabel({ relation: WORN, petname: "mara", handleIndex: 0 }, root);
    writeFaceLabel({ relation: SIBLING, petname: "ahi-nalu", handleIndex: 1 }, root);
    const mara = { handleIndex: 0, relation: WORN };
    const sibling = { handleIndex: 1, relation: SIBLING };
    expect(faceRealmsOf(root, { caller: mara, others: [sibling] })).toEqual({ own: { mara: "default" }, others: ["ahi-nalu"] });
    expect(faceRealmsOf(root, { caller: sibling, others: [mara] })).toEqual({ own: { "ahi-nalu": "default" }, others: ["mara"] });
    // Where the island cannot tell which face calls, nothing maps.
    expect(faceRealmsOf(root, { caller: null, others: [mara, sibling] })).toEqual({ own: {}, others: [] });
    // A face lit with no relation known reads by its ordinal; a former instance's label (another ordinal) names nothing.
    expect(faceRealmsOf(root, { caller: { handleIndex: 1, relation: null }, others: [] })).toEqual({ own: { "ahi-nalu": "default" }, others: [] });
    expect(faceRealmsOf(root, { caller: { handleIndex: 5, relation: SIBLING }, others: [] })).toEqual({ own: {}, others: [] });
    // A rename lands on the shelf and the next read follows it.
    writeFaceLabel({ relation: SIBLING, petname: "iris", handleIndex: 1 }, root);
    expect(faceRealmsOf(root, { caller: mara, others: [sibling] })).toEqual({ own: { mara: "default" }, others: ["iris"] });
  });
});

describe("the island's call verb folds a face's realm through the real wiring", () => {
  /** The daemon island's own options (`operatorDaemonOptions`) wiring the verbs as the vessel does, over a sparse composition. */
  function wired(lit: { sibling: boolean }) {
    const manifest = { daemonAuth: { handleIndex: 0, faceRelation: WORN, atom: { seed: "00".repeat(32), key: ATOM }, placeVerifyingKey: "a".repeat(64), registerBags: [] } } as never;
    const opts = operatorDaemonOptions(manifest, { faceRealms: houseFaceRealms });
    const registry = new VerbTable();
    return { opts, registry, lit };
  }
  test("RED without the wire: the worn face's realm with a blank wiki passes the fold, and a stranger realm still refuses by name", async () => {
    writeFaceLabel({ relation: WORN, petname: "mara", handleIndex: 0 }, root);
    const { opts, registry } = wired({ sibling: false });
    const { CompositeStore } = await import("@lararium/mesh/composite-store");
    opts.wireWorkerVerbs!(registry, { composite: new CompositeStore(), tw5: {} as never, handles: new Map(), post: () => {}, recipe: { wikiSlug: "daemon" } } as never);
    const call = registry.get("call")!;
    const ctxOf = (presenter: string) => ({ daemon: {} as never, invocation: { requestId: "r1" } as never, cap: async () => ({ ok: true }), presenter, local: true }) as never;
    const asked = (title: string, presenter = `0x${ATOM}`) => call({ verb: "get", params: { title }, surface: "cli" }, ctxOf(presenter)) as Promise<unknown>;
    await expect(asked(`nowhere:${ADDRESS}`)).rejects.toMatchObject({ reason: "address-owner-unknown" });
    // The worn face passes the fold and reaches the reader (a sparse composition stops it there, never at the fold).
    const worn = await asked(`mara:${ADDRESS}`).then(() => null, (e: unknown) => e as { reason?: string; message?: string });
    expect(worn?.reason, String(worn?.message)).not.toBe("address-owner-unknown");
    expect(worn?.message).toContain("reading 'wiki'");
    // A presenter this island cannot place as the worn face or a lit sibling maps nothing: the realm refuses as unknown, never reads a wiki.
    await expect(asked(`mara:${ADDRESS}`, "0xstranger")).rejects.toMatchObject({ reason: "address-owner-unknown" });
  });
});

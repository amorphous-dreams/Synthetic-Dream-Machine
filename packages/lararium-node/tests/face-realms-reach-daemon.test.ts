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

const WORN = "11111111-1111-4111-8111-111111111111";
const SIBLING = "22222222-2222-4222-8222-222222222222";
const ADDRESS = "lar:///ha.ka.ba/probe/face-realms.reach-their.daemon";
let root: string;
let priorRoot: string | undefined;
beforeEach(() => { priorRoot = process.env["LAR_ROOT"]; root = mkdtempSync(join(tmpdir(), "lar-face-realms-")); process.env["LAR_ROOT"] = root; });
afterEach(() => { if (priorRoot === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = priorRoot; rmSync(root, { recursive: true, force: true }); });

describe("faceRealmsOf: the label shelf names each lit face's daemon wiki", () => {
  test("the worn face and a lit sibling fold to the daemon wiki; a shut face, a stranger and a renamed face follow the shelf at each call", () => {
    writeFaceLabel({ relation: WORN, petname: "mara", handleIndex: 0 }, root);
    writeFaceLabel({ relation: SIBLING, petname: "ahi-nalu", handleIndex: 1 }, root);
    const lit = [{ handleIndex: 0, relation: WORN }, { handleIndex: 1, relation: SIBLING }];
    expect(faceRealmsOf(root, lit)).toEqual({ mara: "default", "ahi-nalu": "default" });
    // A face shut names no realm; one lit with no relation known reads by its ordinal.
    expect(faceRealmsOf(root, [lit[0]!])).toEqual({ mara: "default" });
    expect(faceRealmsOf(root, [{ handleIndex: 1, relation: null }])).toEqual({ "ahi-nalu": "default" });
    // A rename lands on the shelf and the next read follows it.
    writeFaceLabel({ relation: SIBLING, petname: "iris", handleIndex: 1 }, root);
    expect(faceRealmsOf(root, lit)).toEqual({ mara: "default", iris: "default" });
    // A label whose ordinal no lit face wears (a former instance) names nothing.
    expect(faceRealmsOf(root, [{ handleIndex: 5, relation: SIBLING }])).toEqual({});
  });
});

describe("the island's call verb folds a face's realm through the real wiring", () => {
  /** The daemon island's own options (`operatorDaemonOptions`) wiring the verbs as the vessel does, over a sparse composition. */
  function wired(lit: { sibling: boolean }) {
    const manifest = { daemonAuth: { handleIndex: 0, faceRelation: WORN, placeVerifyingKey: "a".repeat(64), registerBags: [] } } as never;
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
    const ctx = { daemon: {} as never, invocation: { requestId: "r1" } as never, cap: async () => ({ ok: true }), presenter: "0xworn", local: true } as never;
    const asked = (title: string) => call({ verb: "get", params: { title }, surface: "cli" }, ctx) as Promise<unknown>;
    await expect(asked(`nowhere:${ADDRESS}`)).rejects.toMatchObject({ reason: "address-owner-unknown" });
    // The worn face passes the fold and reaches the reader (a sparse composition stops it there, never at the fold).
    const worn = await asked(`mara:${ADDRESS}`).then(() => null, (e: unknown) => e as { reason?: string; message?: string });
    expect(worn?.reason, String(worn?.message)).not.toBe("address-owner-unknown");
    expect(worn?.message).toContain("reading 'wiki'");
  });
});

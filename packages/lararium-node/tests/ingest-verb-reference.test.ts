/**
 * ingest-verb-reference.test.ts — a verb rides a REFERENCE, never a body.
 *
 * INGEST/LOAD carriers carry a corpus-CAS `textCid` (a skinny content-address), never
 * an inline body. The daemon-side handler resolves the ref via `resolveByCid` — the
 * fs-less worker's shore onto the process-shared byte plane — re-verifies cid==hash(bytes),
 * then runs the three-way gate on the resolved body and lands it in the TARGET bag.
 *
 * This is what keeps an oversized carrier (a whole book) OUT of the daemon command doc,
 * whose automerge scalar-string value overflows past ~2^24 chars. The summons stays lean;
 * the body lands per-carrier in the target. Bag-agnostic — any bag, any oversized carrier.
 *
 * Meme: lar:///ha.ka.ba/lares/api/cas-stage
 */

import { describe, test, expect } from "vitest";
import { createHash } from "node:crypto";
import { CompositeStore } from "@lararium/mesh/composite-store";
import type { ChangeOrigin, LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import type { VerbContext } from "@lararium/tw5";
import type { Verb } from "@lararium/mesh/verb-tiddler";
import type { CapabilityAccess, CapabilityVerifyResult } from "@lararium/mesh/capability";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";
import { VerbTable } from "../../lararium-tw5/src/verb-dispatcher.js";
import { registerActionReactors } from "../../lararium-tw5/src/action-handler.js";
import { tw5 } from "../../lararium-tw5/tests/test-tw5.js";

const BAG = "lar:///ha.ka.ba/bags/crossroads";
const URI = "lar:///ha.ka.ba/bags/crossroads/library/big-book";

/** Hash of a body's utf8 bytes — the exact content-address `stageBodyToCas` mints and the
 *  handler re-verifies (`sha256HexBytesSync(utf8Bytes(text))`). */
const cidOf = (s: string) => createHash("sha256").update(Buffer.from(s, "utf8")).digest("hex");
const sha   = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

const allowCap = async (_a: CapabilityAccess, _b: string): Promise<CapabilityVerifyResult> => ({ ok: true });

function makeComposite(): CompositeStore {
  const c = new CompositeStore();
  c.addLayer({ bagId: BAG, store: new MemoryTiddlerStore(), writable: true });
  return c;
}

function ctx(composite: CompositeStore, args: Record<string, unknown>): VerbContext {
  const invocation: Verb = {
    requestId: "req-ref-1",
    title: "lar:///lararium.local.vm/verbs/req-ref-1",
    action: "INGEST", args, targets: [], batchMode: "best-effort",
    status: "pending", requestedBy: "operator-test", requestedAt: "2026-07-19T00:00:00Z",
  };
  return { daemon: composite, invocation, cap: allowCap };
}

/** A corpus-CAS resolver over an in-memory {cid → bytes} map (the process-shared fs face
 *  the worker reads; here the map stands in for the on-disk CAS dir). */
function casResolver(blobs: Map<string, Uint8Array>): (cid: string) => Promise<Uint8Array | null> {
  return async (cid) => blobs.get(cid) ?? null;
}

function ingestArgsByRef(cid: string, diskText: string): Record<string, unknown> {
  return {
    "source-uri": "file:///corpus/crossroads/library/big-book.txt",
    "to-bag":     BAG,
    "change-id":  "chg-ref-1",
    carriers: [{ uri: URI, textCid: cid, diskHash: sha(diskText), syncedHash: null }],
  };
}

describe("INGEST by reference — summons lean, body resolved + landed", () => {
  test("an inline-sized carrier: the summons carries NO body inline, yet the body resolves + lands", async () => {
    // A ~500KB body — under the 1 MiB skinny threshold, so it resolves + lands inline; the
    // point is that NONE of it rides the verb args (the transport shore). The >1 MiB handle
    // path is proven in the Stage 2 suite below.
    const body = "The Adventures of a very long corpus.\n".repeat(13_000);
    expect(body.length).toBeGreaterThan(400_000);
    expect(body.length).toBeLessThan(1024 * 1024);
    const cid = cidOf(body);

    const args = ingestArgsByRef(cid, body);

    // THE TRANSPORT INVARIANT: the summons stays skinny — the body is NOWHERE in the args.
    // A reference (the cid) plus metadata only.
    const wire = JSON.stringify(args);
    expect(wire.length).toBeLessThan(4_096);
    expect(wire).not.toContain("very long corpus");
    expect(wire).toContain(cid);

    // The daemon resolves the ref from the corpus CAS and lands the body.
    const blobs = new Map<string, Uint8Array>([[cid, new TextEncoder().encode(body)]]);
    const composite = makeComposite();
    const table = new VerbTable();
    registerActionReactors(table, { tw5, composite, resolveByCid: casResolver(blobs) });

    const result = await table.get("INGEST")!(args, ctx(composite, args)) as Record<string, unknown>;
    const carriers = result["carriers"] as Array<Record<string, unknown>>;
    expect(carriers[0]!["decision"]).toBe("ingest");

    // The whole body transited the reference path and landed in the target bag's per-carrier
    // field. It carries no frame, so the gate holds it as BARE DATA — verbatim, every byte, never
    // read as a meme: the landed record carries the full corpus.
    const landed = (await composite.resolveAll(URI)).find((e) => e.bagId === BAG)!.record;
    const landedText = String(landed.tiddler["text"] ?? "");
    expect(landedText).toBe(body);
    expect(landed.meta?.["changeId"]).toBe("chg-ref-1");
  });

  test("integrity fault: resolved bytes whose hash ≠ textCid reject the carrier (content trust, not host trust)", async () => {
    const body = "authentic body";
    const cid  = cidOf(body);
    // The CAS hands back DIFFERENT bytes for this cid — a host that lies or a corrupt blob.
    const blobs = new Map<string, Uint8Array>([[cid, new TextEncoder().encode("tampered body")]]);

    const composite = makeComposite();
    const table = new VerbTable();
    registerActionReactors(table, { tw5, composite, resolveByCid: casResolver(blobs) });
    const args = ingestArgsByRef(cid, body);

    await expect(table.get("INGEST")!(args, ctx(composite, args)))
      .rejects.toThrow(/CAS integrity fault/);
  });

  test("absent resolver: a textCid carrier faults loud rather than landing a body-less record", async () => {
    const body = "needs the shore";
    const args = ingestArgsByRef(cidOf(body), body);
    const composite = makeComposite();
    const table = new VerbTable();
    registerActionReactors(table, { tw5, composite }); // no resolveByCid

    await expect(table.get("INGEST")!(args, ctx(composite, args)))
      .rejects.toThrow(/no resolveByCid/);
  });
});

describe("a pointer carrier meets the unattended rule at its own grain", () => {
  const wave = (cid: string, unattended: boolean): Record<string, unknown> => ({
    "source-uri": "file:///corpus/photo.png", "to-bag": BAG, "change-id": "chg-ptr",
    carriers: [{ uri: URI, textCid: cid, size: 20_000_000, skinny: true, ext: ".png", diskHash: sha(cid), syncedHash: null }],
    ...(unattended ? { unattended: true } : {}),
  });
  const cidHeld = async (composite: ReturnType<typeof makeComposite>): Promise<unknown> =>
    (await composite.resolveAll(URI)).find((e) => e.bagId === BAG)!.record.tiddler["textCid"];

  test("★ a wave no person stands behind never replaces a standing handle where the file holds no base ★", async () => {
    const composite = makeComposite();
    const table = new VerbTable();
    registerActionReactors(table, { tw5, composite });
    const first = wave(cidOf("the bytes the records name"), false);
    await table.get("INGEST")!(first, ctx(composite, first));
    const other = cidOf("other bytes a watcher heard");
    const args = wave(other, true);
    const result = await table.get("INGEST")!(args, ctx(composite, args)) as Record<string, unknown>;
    const record = (result["carriers"] as Array<Record<string, unknown>>)[0]!;
    expect(record["decision"], "an unattended wave replaced a standing handle over no base").toBe("conflict");
    expect(record["reason"]).toBe("no-base");
    expect(await cidHeld(composite)).toBe(cidOf("the bytes the records name"));
  });

  test("CONTROL: a person's wave over the same states lands the handle, and an unattended wave lands one where no record stands", async () => {
    const composite = makeComposite();
    const table = new VerbTable();
    registerActionReactors(table, { tw5, composite });
    const arrives = wave(cidOf("first bytes"), true);
    const landed = await table.get("INGEST")!(arrives, ctx(composite, arrives)) as Record<string, unknown>;
    expect((landed["carriers"] as Array<Record<string, unknown>>)[0]!["decision"]).toBe("ingest");
    const named = wave(cidOf("a person's bytes"), false);
    const adopted = await table.get("INGEST")!(named, ctx(composite, named)) as Record<string, unknown>;
    expect((adopted["carriers"] as Array<Record<string, unknown>>)[0]!["decision"]).toBe("ingest");
    expect(await cidHeld(composite)).toBe(cidOf("a person's bytes"));
  });
});

describe("oversized carrier → SKINNY HANDLE (body leaves the CRDT)", () => {
  test("a skinny-flagged INGEST carrier lands a handle: cid + integrity present, body ABSENT, never resolved", async () => {
    const body = "The Entire Works — a 16MB corpus.\n".repeat(500_000);
    const cid  = cidOf(body);
    const size = new TextEncoder().encode(body).length;
    expect(size).toBeGreaterThan(16_000_000);

    // The daemon MUST NOT resolve an oversized body (that is the OOM path): a resolver that
    // throws proves the handle-write never touches the bytes.
    const exploding: (c: string) => Promise<Uint8Array | null> =
      async () => { throw new Error("resolveByCid MUST NOT be called for a skinny carrier"); };

    const composite = makeComposite();
    const table = new VerbTable();
    registerActionReactors(table, { tw5, composite, resolveByCid: exploding });
    const args = {
      "source-uri": "file:///corpus/crossroads/library/big-book.txt",
      "to-bag":     BAG,
      "change-id":  "chg-skinny-1",
      carriers: [{ uri: URI, textCid: cid, size, skinny: true, ext: ".txt", diskHash: sha(body), syncedHash: null }],
    };

    const result = await table.get("INGEST")!(args, ctx(composite, args)) as Record<string, unknown>;
    const carriers = result["carriers"] as Array<Record<string, unknown>>;
    expect(carriers[0]!["decision"]).toBe("ingest");
    expect(carriers[0]!["skinny"]).toBe(true);

    // The landed record is a HANDLE: it names the body by content-address + integrity, and
    // carries NO `text` — so the 16MB body never entered the CRDT.
    const landed = (await composite.resolveAll(URI)).find((e) => e.bagId === BAG)!.record.tiddler;
    expect(landed["text"]).toBeUndefined();
    expect(landed["_is_skinny"]).toBeUndefined();
    expect(landed["textCid"]).toBe(cid);
    expect(String(landed["_canonical_uri"])).toContain(`/cid/${cid}`);
    expect(String(landed["_integrity"])).toMatch(/^ni:\/\/\/sha-256;/);
    expect(landed["size"]).toBe(String(size));

    // Re-submitting the SAME cid noops (content-address grain gate).
    const again = await table.get("INGEST")!(args, ctx(composite, args)) as Record<string, unknown>;
    expect((again["carriers"] as Array<Record<string, unknown>>)[0]!["decision"]).toBe("noop");
  });

  test("a small carrier still inlines (backward-compat) — the body IS the record's text", async () => {
    const body = "a modest carrier body, well under the threshold";
    const cid  = cidOf(body);
    const blobs = new Map<string, Uint8Array>([[cid, new TextEncoder().encode(body)]]);
    const composite = makeComposite();
    const table = new VerbTable();
    registerActionReactors(table, { tw5, composite, resolveByCid: casResolver(blobs) });
    const args = {
      "source-uri": "file:///corpus/small.txt", "to-bag": BAG, "change-id": "chg-small-1",
      carriers: [{ uri: URI, textCid: cid, size: body.length, diskHash: sha(body), syncedHash: null }],
    };
    const result = await table.get("INGEST")!(args, ctx(composite, args)) as Record<string, unknown>;
    expect((result["carriers"] as Array<Record<string, unknown>>)[0]!["decision"]).toBe("ingest");
    const landed = (await composite.resolveAll(URI)).find((e) => e.bagId === BAG)!.record.tiddler;
    expect(landed["_is_skinny"]).toBeUndefined();       // inline, not a handle
    expect(String(landed["text"] ?? "")).toContain("modest carrier body");
  });
});

/** A tombstone-safe origin marker mirroring the sibling suite (kept for parity if the
 *  landed-record assertions grow a seeded prior state). */
export const _origin: ChangeOrigin = { kind: "crdt-remote", edgeIsland: BAG };
export type _R = LarTiddlerRecord;

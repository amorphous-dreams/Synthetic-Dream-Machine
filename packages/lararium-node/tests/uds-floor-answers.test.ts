/**
 * uds-floor-answers — A PLACE THAT STANDS REFUSED STILL ANSWERS ITS FLOOR (house decision, brief item 1).
 *
 * Elyncia-5492: the crossroads herm at Saltmere holds no face and never will; the ferry-wardens hand it a carry bundle
 * and ask it where a flow record rests. Gaia-2026: a public relay box on a library shelf, faceless by design. A herm's
 * secret home never mints (it mints with the face), so its vessel stands `place-faceless`; the door still answers the
 * floor: the carry bundle, the `where`, and the lift's own founding refusal.
 *
 *   F1 — RED: a faceless place answers a read-only `where` and a place entry (`nexus-carry-take`) on the maintenance frame;
 *        the answer waits in the answer store's memory and rests no receipt
 *   F2 — CONTROL: a verb outside the floor (`memory-write`) refuses `place-faceless` and places nothing
 *   F3 — CONTROL: a locked hearth's place entry runs on the floor; its memory write refuses `vessel-locked`
 *   F4 — an id the floor already answered reads back, never runs twice; a receipt the floor never held refuses by name
 */
import { describe, expect, test } from "vitest";
import { mkdtempSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createConnection } from "node:net";
import { Repo, type Chunk, type StorageAdapterInterface, type StorageKey } from "@automerge/automerge-repo";
import { SealedDocumentStore } from "@lararium/mesh/sealed-doc-store";
import {
  bindSecretHomeRest,
  enrollSecretHome,
  mintSecretHomeAddress,
  SecretHomeUnavailable,
  vesselHeldHomes,
} from "@lararium/mesh/secret-home";
import { concludeVerb, verbInputDigest } from "@lararium/mesh/verb-tiddler";
import { ANSWER_HOME_ID } from "@lararium/mesh/lar-uris";
import { answerStore, vesselStandingOf, PLACE_FACELESS, VESSEL_LOCKED, type VesselUnavailable } from "@lararium/mesh/answer-home";
import { type CompositeStore } from "@lararium/mesh/composite-store";
import { hermDoor, startUdsChannel, type UdsEarlyDoor } from "../src/uds-channel.js";
import { VEIL_FLOOR_VERBS, floorVerbsFor } from "../src/floor-verbs.js";
import { FLOOR_VERBS } from "../src/floor-verbs.js";
import { claimStore } from "../src/owned-store.js";

/** Where receipt facts rested before they burned: no title stands under it. */
const RECEIPT_TITLES = `${ANSWER_HOME_ID}/receipts/`;

describe("a place that stands refused answers its floor", () => {
  test("F1/F2/F4 — RED (the Saltmere herm): a faceless place answers `where` and a carry take; a memory write refuses `place-faceless`", async () => {
    const v = faceless();
    const standing = await vesselStandingOf(v.repo);
    expect(standing?.refusal).toBe(PLACE_FACELESS);
    const store = answerStore();
    const placed: string[] = [];
    const seat = await door(standing, store, v.repo, (o) => { placed.push(o.verb); answerLater(store, o); });
    try {
      const where = await send(seat.socketPath, { verb: "where", args: { tiddler: "$:/lares/flow" }, requestedBy: "did:key:warden", requestId: "saltmere-where" });
      expect(where["status"], JSON.stringify(where)).toBe("done");
      const carried = await send(seat.socketPath, { verb: "nexus-carry-take", args: { raw: "{}" }, requestedBy: "did:key:warden", requestId: "saltmere-carry" });
      expect(carried["status"], JSON.stringify(carried)).toBe("done");
      // F2: a verb outside the floor refuses by the standing's name, and the door places nothing for it.
      const write = await send(seat.socketPath, { verb: "memory-write", args: { text: "heron" }, requestedBy: "did:key:warden", requestId: "saltmere-write" });
      expect(write["status"]).toBe("error");
      expect(write["refusal"]).toEqual({ reason: PLACE_FACELESS });
      expect(placed).toEqual(["where", "nexus-carry-take"]);
      // F4: the answered id reads back and never runs twice; a receipt the floor never held refuses by name.
      const again = await send(seat.socketPath, { verb: "where", args: { tiddler: "$:/lares/flow" }, requestedBy: "did:key:warden", requestId: "saltmere-where" });
      expect(again["status"]).toBe("done");
      expect(placed).toEqual(["where", "nexus-carry-take"]);
      const held = await send(seat.socketPath, { op: "receipt", requestId: "saltmere-carry" });
      expect(held["state"]).toBe("done");
      const never = await send(seat.socketPath, { op: "receipt", requestId: "saltmere-write" });
      expect(never["refusal"]).toEqual({ reason: PLACE_FACELESS });
      // NOTHING RESTS: the answer store holds the floor's answers in memory alone, and no receipt.
      expect(await titles(store, RECEIPT_TITLES)).toEqual([]);
    } finally { await seat.close(); }
    await v.repo.shutdown();
  });

  test("F7 — a refused place reads out its shared herm and names its standing; a miss, a write and another wiki's page refuse as before", async () => {
    const v = faceless();
    const standing = await vesselStandingOf(v.repo);
    const placed: string[] = [];
    const seat = await door(standing, answerStore(), v.repo, (o) => { placed.push(o.verb); }, undefined,
      hermDoor(async ({ args }) => (args as { params: { title: string } }).params.title.endsWith("/gone") ? { miss: {} } : { text: "canon" }, standing!.refusal));
    const ask = (verb: string, title: string) => send(seat.socketPath, { verb: "call", args: { verb, params: { title } }, requestedBy: "did:key:warden", requestId: `f7-${verb}-${title}` });
    try {
      const read = await ask("get", "lar://herm/ha.ka.ba/x");
      expect(read["status"], JSON.stringify(read)).toBe("done");
      expect(JSON.stringify(read)).toContain(`"standing":"${PLACE_FACELESS}"`);
      for (const [verb, title] of [["get", "lar://herm/ha.ka.ba/gone"], ["put", "lar://herm/ha.ka.ba/x"], ["get", "lar:///ha.ka.ba/x"]] as const) {
        expect((await ask(verb, title))["refusal"], `${verb} ${title}`).toEqual({ reason: PLACE_FACELESS });
      }
      expect(placed).toEqual([]);
    } finally { await seat.close(); }
    await v.repo.shutdown();
  });

  test("F6 — RED (ledger diet, step 1): the floor compares too: a held answer that names its request's digest refuses a reused id carrying another input, and reads back for the same input", async () => {
    const v = faceless();
    const standing = await vesselStandingOf(v.repo);
    const store = answerStore();
    let placed = 0;
    // The island's answer names the digest its request carried, as `writeOutcome` stamps it.
    const seat = await door(standing, store, v.repo, (o) => { placed += 1; setTimeout(() => { void (async () => {
      const asked = o as unknown as { args: Record<string, unknown> };
      const inputDigest = await verbInputDigest({ verb: o.verb, args: asked.args });
      await store.put(concludeVerb({ requestId: o.requestId, verb: o.verb, status: "done", cause: "test-island", batchMode: "best-effort",
        results: { summary: { ok: true, output: { answered: o.verb } } }, inputDigest }), { kind: "lares-verb", requestId: o.requestId });
    })(); }, 20); });
    try {
      const first = await send(seat.socketPath, { verb: "where", args: { tiddler: "$:/lares/flow" }, requestedBy: "did:key:warden", requestId: "floor-reuse" });
      expect(first["status"], JSON.stringify(first)).toBe("done");
      const same = await send(seat.socketPath, { verb: "where", args: { tiddler: "$:/lares/flow" }, requestedBy: "did:key:warden", requestId: "floor-reuse" });
      expect(same["status"]).toBe("done");
      const changed = await send(seat.socketPath, { verb: "where", args: { tiddler: "$:/lares/other" }, requestedBy: "did:key:warden", requestId: "floor-reuse" });
      expect(changed["status"]).toBe("error");
      expect(changed["refusal"]).toEqual({ reason: "request-id-reused-with-changed-input" });
      expect(String(changed["errorMessage"])).toContain("mint a fresh request id");
      expect(placed, "the island ran the act once").toBe(1);
    } finally { await seat.close(); }
    await v.repo.shutdown();
  });

  test("F5 — RED: an UNLOCKED faceless place (its floor key stands) answers the veil's own mint at the door; a floor whose key does not stand refuses it by name", async () => {
    // No face landed, so the vessel stands `place-faceless` (operator ruling 2026-11-09).
    // What moves is the floor's rest key: where it stands, the veil mints and composes as itself (in-house ruling 7).
    expect(VEIL_FLOOR_VERBS.every((verb) => floorVerbsFor(true).has(verb))).toBe(true);
    expect(VEIL_FLOOR_VERBS.filter((verb) => floorVerbsFor(false).has(verb)), "a locked hearth and a herm pass none of the four").toEqual([]);
    for (const keyed of [true, false]) {
      const v = faceless();
      const standing = await vesselStandingOf(v.repo);
      expect(standing?.refusal).toBe(PLACE_FACELESS);
      const store = answerStore();
      const placed: string[] = [];
      const seat = await door(standing, store, v.repo, (o) => { placed.push(o.verb); answerLater(store, o); }, floorVerbsFor(keyed));
      try {
        const minted = await send(seat.socketPath, { verb: "init-wiki", args: { slug: "veil-own" }, requestedBy: "did:key:veil", requestId: `veil-mint-${keyed}` });
        if (keyed) {
          expect(minted["status"], JSON.stringify(minted)).toBe("done");
          expect(placed).toEqual(["init-wiki"]);
        } else {
          expect(minted["refusal"]).toEqual({ reason: PLACE_FACELESS });
          expect(placed).toEqual([]);
        }
        // A verb that acts as a face still refuses by the standing's name on either floor.
        const write = await send(seat.socketPath, { verb: "memory-write", args: { text: "heron" }, requestedBy: "did:key:veil", requestId: `veil-write-${keyed}` });
        expect(write["refusal"]).toEqual({ reason: PLACE_FACELESS });
      } finally { await seat.close(); }
      await v.repo.shutdown();
    }
  });

  test("F3 — CONTROL (Gaia Tuesday, locked): a place entry runs on the floor; the memory write still refuses `vessel-locked`", async () => {
    const v = await foundedThenLocked();
    const standing = await vesselStandingOf(v.repo);
    expect(standing?.refusal).toBe(VESSEL_LOCKED);
    const store = answerStore();
    const placed: string[] = [];
    const seat = await door(standing, store, v.repo, (o) => { placed.push(o.verb); answerLater(store, o); });
    try {
      const carried = await send(seat.socketPath, { verb: "nexus-carry-take", args: { raw: "{}" }, requestedBy: "did:key:gaia", requestId: "tuesday-carry" });
      expect(carried["status"], JSON.stringify(carried)).toBe("done");
      const write = await send(seat.socketPath, { verb: "memory-write", args: { text: "heron" }, requestedBy: "did:key:gaia", requestId: "tuesday-write" });
      expect(write["refusal"]).toEqual({ reason: VESSEL_LOCKED });
      expect(placed).toEqual(["nexus-carry-take"]);
    } finally { await seat.close(); }
    await v.repo.shutdown();
  });

  test("the floor holds the read-only queries and every entry of the place, never an entry that acts as a face", () => {
    expect(FLOOR_VERBS.has("where")).toBe(true);
    expect(FLOOR_VERBS.has("nexus-carry-take")).toBe(true);
    expect(FLOOR_VERBS.has("persona-new")).toBe(true);
    for (const face of ["kahua-propose", "intent-issue", "memory-write", "tiddler-put", "circle-list"]) expect(FLOOR_VERBS.has(face), face).toBe(false);
  });
});

/** The island's part, played here: the act's outcome lands in the answer store a beat after the door places it. */
function answerLater(store: CompositeStore, o: { requestId: string; verb: string }): void {
  setTimeout(() => {
    void store.put(concludeVerb({ requestId: o.requestId, verb: o.verb, status: "done", cause: "test-island", batchMode: "best-effort",
      results: { summary: { ok: true, output: { answered: o.verb } } } }), { kind: "lares-verb", requestId: o.requestId });
  }, 20);
}

async function door(standing: VesselUnavailable | null, answers: CompositeStore, repo: Repo, placeVerb: (o: { requestId: string; verb: string }) => void, floorVerbs?: ReadonlySet<string>, refusedReads?: UdsEarlyDoor) {
  const dir = mkdtempSync(join(tmpdir(), "uds-floor-"));
  const claim = await claimStore(dir, { holder: "vessel" });
  const channel = startUdsChannel({ standing, answers, claim, repo, placeVerb, ...(floorVerbs ? { floorVerbs } : {}), ...(refusedReads ? { refusedReads } : {}) });
  for (let i = 0; i < 100 && !existsSync(claim.socketPath); i++) await new Promise((r) => setTimeout(r, 10));
  return { socketPath: claim.socketPath, close: async () => { await channel.close(); await claim.release(); rmSync(dir, { recursive: true, force: true }); } };
}

function send(socketPath: string, inv: unknown): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const sock = createConnection(socketPath);
    let buf = "";
    sock.setEncoding("utf8");
    sock.on("connect", () => sock.write(JSON.stringify(inv) + "\n"));
    sock.on("data", (chunk: string) => {
      buf += chunk;
      const nl = buf.indexOf("\n");
      if (nl !== -1) { const line = buf.slice(0, nl); sock.end(); resolve(JSON.parse(line)); }
    });
    sock.on("error", reject);
  });
}

const titles = async (answers: CompositeStore, prefix: string): Promise<string[]> =>
  (await answers.listVisible()).filter((t) => t.startsWith(prefix));

/** A herm: a sealed rest whose custody names no secret home. */
function faceless() {
  const held = heldRepo(memoryAdapter(), async () => { throw new SecretHomeUnavailable("this vessel's custody names no secret home; found the place first"); });
  return { repo: held.repo };
}

/** A vessel founded with its face (its secret home minted), then booted locked. */
async function foundedThenLocked() {
  const inner = memoryAdapter();
  const founding = heldRepo(inner);
  await enrollSecretHome(founding.repo, mintSecretHomeAddress());
  await founding.repo.flush();
  await founding.repo.shutdown();
  const locked = heldRepo(inner);
  return { repo: locked.repo, store: locked.store };
}

function memoryAdapter(): StorageAdapterInterface {
  const bytes = new Map<string, Uint8Array>();
  const name = (key: StorageKey): string => key.join("\u0000");
  const starts = (key: string, prefix: StorageKey): boolean => key.split("\u0000").slice(0, prefix.length).join("\u0000") === name(prefix);
  return {
    async load(key) { const got = bytes.get(name(key)); return got ? Uint8Array.from(got) : undefined; },
    async save(key, data) { bytes.set(name(key), Uint8Array.from(data)); },
    async remove(key) { bytes.delete(name(key)); },
    async loadRange(prefix): Promise<Chunk[]> { return [...bytes].filter(([k]) => starts(k, prefix)).map(([k, data]) => ({ key: k.split("\u0000"), data: Uint8Array.from(data) })); },
    async removeRange(prefix) { for (const k of [...bytes.keys()]) if (starts(k, prefix)) bytes.delete(k); },
  };
}

function heldRepo(inner: StorageAdapterInterface, standKey?: () => Promise<boolean>) {
  const homes = vesselHeldHomes();
  const refuse = async () => ({ refusal: "signer-unavailable" }) as never;
  const store = new SealedDocumentStore({ inner, bagOf: (id) => homes.bagOf(id), sessionFace: () => null, sessionOf: () => null, seal: refuse, open: refuse, waitOverSealed: true, hydrates: false });
  const repo = new Repo({ storage: store, network: [] });
  bindSecretHomeRest(repo, homes.rest((id) => store.holdsSealed(id), () => { store.mapMoved(); void store.reseal(); }, standKey));
  return { repo, store };
}

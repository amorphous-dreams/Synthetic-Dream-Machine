/**
 * uds-locked-fails-closed — A LOCKED HEARTH FAILS CLOSED at the verb door (operator ruling 2026-11-09).
 *
 * Gaia boots her node vessel on Tuesday and forgets to unlock it. Her MCP memory write reaches the UDS door while the
 * vessel's key stays shut: the composition reads its standing refused (`vesselStandingOf`), so the door answers
 * `vessel-locked`, places no verb and holds nothing. She unlocks (the vessel recomposes
 * over the opened key) and retries under the same request id: it lands once. A second retry lands nothing new.
 *
 *   L1 — RED (Gaia Tuesday): locked, the invocation and its receipt read both refuse `vessel-locked`; nothing runs or rests
 *   L3 — CONTROL: after unlock the same request id lands once, and a retry answers the outcome with no second placement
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
  openSecretHome,
  SecretHomeUnavailable,
  vesselHeldHomes,
} from "@lararium/mesh/secret-home";
import { concludeVerb, OUTCOME_URI_PREFIX } from "@lararium/mesh/verb-tiddler";
import { ANSWER_HOME_ID } from "@lararium/mesh/lar-uris";
import { answerStore, vesselStandingOf, VESSEL_LOCKED, PLACE_FACELESS, type VesselUnavailable } from "@lararium/mesh/answer-home";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import { startUdsChannel } from "../src/uds-channel.js";
import { claimStore } from "../src/owned-store.js";

/** Where receipt facts rested before they burned: no title stands under it. */
const RECEIPT_TITLES = `${ANSWER_HOME_ID}/receipts/`;

describe("a locked hearth fails closed at the verb door", () => {
  test("L1/L3 — RED (Gaia Tuesday): locked, a memory write refuses `vessel-locked` and nothing runs or rests; after unlock the same id lands once, and a retry lands nothing new", async () => {
    const v = await foundedThenLocked();
    const standing = await vesselStandingOf(v.repo);
    expect(standing?.refusal).toBe(VESSEL_LOCKED);

    let placed = 0;
    const first = await door(standing, v.repo, () => { placed += 1; });
    try {
      const refused = await send(first.socketPath, { verb: "memory-write", args: { text: "heron" }, requestedBy: "did:key:gaia", requestId: "tuesday-1" });
      expect(refused["status"]).toBe("error");
      expect(refused["refusal"]).toEqual({ reason: VESSEL_LOCKED });
      const receipt = await send(first.socketPath, { op: "receipt", requestId: "tuesday-1" });
      expect(receipt["refusal"]).toEqual({ reason: VESSEL_LOCKED });
      expect(placed).toBe(0);
    } finally { await first.close(); }
    await v.repo.flush();

    // THE UNLOCK: the key opens and the vessel recomposes, standing open over a fresh answer store.
    await openSecretHome(v.repo, v.address);
    expect(await vesselStandingOf(v.repo)).toBeNull();
    const openedStore = answerStore();
    expect(await titles(openedStore, RECEIPT_TITLES)).toEqual([]);
    const second = await door(null, v.repo, (o) => {
      placed += 1;
      setTimeout(() => { void openedStore.put(concludeVerb({ requestId: o.requestId, verb: o.verb, status: "done", cause: "test-island", batchMode: "best-effort", results: { summary: { ok: true, output: { landed: true } } } }), { kind: "lares-verb", requestId: o.requestId }); }, 20);
    }, openedStore);
    try {
      const landed = await send(second.socketPath, { verb: "memory-write", args: { text: "heron" }, requestedBy: "did:key:gaia", requestId: "tuesday-1" });
      expect(landed["status"], JSON.stringify(landed)).toBe("done");
      const retry = await send(second.socketPath, { verb: "memory-write", args: { text: "heron" }, requestedBy: "did:key:gaia", requestId: "tuesday-1" });
      expect(retry["status"], JSON.stringify(retry)).toBe("done");
      expect(placed).toBe(1);
      expect(await titles(openedStore, OUTCOME_URI_PREFIX)).toEqual([`${OUTCOME_URI_PREFIX}tuesday-1`]);
      expect(await titles(openedStore, RECEIPT_TITLES), "no receipt rests: the verdict row answers the retry").toEqual([]);
    } finally { await second.close(); }
    await v.repo.shutdown();
  });

  test("U1 — an unfounded place's verb door refuses `init-wiki` by name in one round trip: no verb places, no wait runs to the bound", async () => {
    // A place that founded no face stands `place-faceless`: its custody names no secret home. A verb refuses at the door,
    // before any placement or outcome wait (CI's W4 hang came from an ask at a socket no channel served, never from this door).
    const { repo } = heldRepo(memoryAdapter(), async () => { throw new SecretHomeUnavailable("this vessel's custody names no secret home; found the place first"); });
    const standing = await vesselStandingOf(repo);
    expect(standing?.refusal).toBe(PLACE_FACELESS);
    let placed = 0;
    const gate = await door(standing, repo, () => { placed += 1; });
    try {
      const t0 = performance.now();
      const refused = await send(gate.socketPath, { verb: "init-wiki", args: { slug: "veil-own" }, requestedBy: "did:key:veil", requestId: "unfounded-1" });
      expect(refused["status"]).toBe("error");
      expect(refused["refusal"]).toEqual({ reason: PLACE_FACELESS });
      expect(placed, "no verb placed").toBe(0);
      expect(performance.now() - t0, "one round trip, never the outcome wait's bound").toBeLessThan(2_000);
    } finally { await gate.close(); await repo.shutdown(); }
  });
});

async function door(standing: VesselUnavailable | null, repo: Repo, placeVerb: (o: { requestId: string; verb: string }) => void, answers: CompositeStore = answerStore()) {
  const dir = mkdtempSync(join(tmpdir(), "uds-locked-"));
  const claim = await claimStore(dir, { holder: "vessel" });
  const channel = startUdsChannel({ standing, answers, claim, repo, timeoutMs: 3_000, placeVerb });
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

/** A vessel founded with its face (its secret home minted), then booted locked. */
async function foundedThenLocked() {
  const inner = memoryAdapter();
  const founding = heldRepo(inner);
  const address = mintSecretHomeAddress();
  await enrollSecretHome(founding.repo, address);
  await founding.repo.flush();
  await founding.repo.shutdown();
  const locked = heldRepo(inner);
  return { address, repo: locked.repo, store: locked.store };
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

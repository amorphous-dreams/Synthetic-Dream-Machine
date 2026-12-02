/**
 * two-vessel-mesh.test.ts — integration test: two node vessels boot and join the same mesh.
 *
 * Scenario:
 *   Vessel A = founding operator node (runs lares vessel found, becomes Gate A/B/C passing)
 *   Vessel B = second vessel joined by the fleet-join door (same operator, second machine)
 *
 * Assertions:
 *   1. Vessel A: runInit produces sentinel oracle tiddlers in daemon doc + bootstrap
 *   2. Vessel A: cap events rest in the vessel's SECRET HOME (placement over patterns), never in the daemon
 *      document, and carry lar URI tags (not $:/tags/CapEvent)
 *   3. Vessel A: cap events parse cleanly as Keyhive event records — the founder MINTS the
 *      capability history, so the event records rest in A's secret home
 *   4. Vessel A: its fleet-join answer signs an edge over the key B already holds
 *   5. Vessel B: admission delivers a LINEAGE — the persona KEL prefix, the signer that vouched,
 *      the hearth the edge binds to, and a self-delegation — and copies NO cap events
 *
 * The two vessels therefore hold different shapes on purpose: continuity anchors on the KEL prefix,
 * so a later rotation supersedes B's edge rather than orphaning the vessel that holds it.
 *
 * Same-operator seed note: in production, both vessels share the same operator
 * keypair seed (the operator IS the same person on two devices). Here we let
 * runInit generate a fresh keypair per storageDir — the structural assertions
 * (oracle hex values, event counts, tag correctness) hold regardless of which
 * Individual the founding keyhive produced. Live Gate B/C verification with the
 * actual founding seed is covered by sentinel-durability.ts.
 *
 * Excluded from default `pnpm test`; opt-in with:
 *   pnpm vitest run --config vitest.e2e.config.ts
 *
 * Meme: lar:///ha.ka.ba/lararium/node/two-vessel-mesh
 */
import { seatWardGatherer } from "../../src/ward-credential.js";
// This suite stands as the person at the terminal: a root act it drives with no ward route asks it, and it answers the routes
// its faces were founded under (seat-harness#/the-ward).
seatWardGatherer(async () => ["test-founding-passphrase", "fixture-custody-passphrase"].map((passphrase) => ({ kind: "passphrase" as const, passphrase })));

import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { mkdirSync, rmSync, existsSync, readFileSync, cpSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { Repo } from "@automerge/automerge-repo";
import { NodeFSStorageAdapter } from "@automerge/automerge-repo-storage-nodefs";
import type { AutomergeUrl } from "@automerge/automerge-repo";
import {
  DAEMON_BAG_ID,
  SECRET_HOME_ID,
  PERSONA_GROUP_ID_TIDDLER,
  MESH_CABAL_DOC_ID_TIDDLER,
  CAP_EVENT_TAG,
  PERSONA_KEL_PREFIX_TIDDLER,
  SIGNER_DID_TIDDLER,
  HEARTH_TRUE_NAME_TIDDLER,
  DEVICE_DELEGATION_SELF_TIDDLER,
} from "@lararium/mesh/lar-uris";
import { InMemoryEventStore } from "@lararium/keyhive";
import { runFoundTheFace, runFleetJoinOffer, runFleetJoinRequest, runFleetJoinAnswer, runFleetJoinLand } from "../../src/index.js";
import { larSealHome } from "../../src/vessel-paths.js";
import { ownedStore } from "../../src/owned-store.js";
import { vesselHomeDirs } from "../../src/vessel-homes.js";
import { openVesselSecretHome } from "../../src/secret-home-store.js";
import { withLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-store.js";
import { standFacePlane } from "../face-plane-fixture.js";
import { foundDirect, openTestCustody, sealTestCustody, seatSeedCharter } from "../found-route.js";
import { plainEntries } from "@lararium/mesh/stored-value";
import { tiddlerText } from "@lararium/mesh/base-doc";

// ---------------------------------------------------------------------------
// Test isolation directories
// ---------------------------------------------------------------------------

const TEST_ROOT  = join(tmpdir(), `lar-two-vessel-${Date.now()}`);
const VESSEL_A_ROOT = join(TEST_ROOT, "a");
const VESSEL_B_ROOT = join(TEST_ROOT, "b");
const VESSEL_A   = { root: VESSEL_A_ROOT, storage: join(VESSEL_A_ROOT, "hearth", "vessel"), genesis: join(VESSEL_A_ROOT, "genesis") };
const VESSEL_B   = { root: VESSEL_B_ROOT, storage: join(VESSEL_B_ROOT, "hearth", "vessel"), genesis: join(VESSEL_B_ROOT, "genesis") };

// The built hearth artifact, which `pnpm --filter @lararium/node build:genesis` produces.
const BUILT_GENESIS = join(new URL("../../", import.meta.url).pathname, "..", "..", "genesis");

/** Ship the built hearth engine into a fresh vessel's genesis dir.
 *
 * A founding does not MAKE its engine — it receives one and founds a hearth around it, which is why
 * `runInit` refuses to found without the engine content-CID (the hearth's true-name) already on disk.
 * A vessel handed an empty genesis dir is not a vessel with a missing file; it is a vessel with no
 * hearth to be the true-name OF. So each temp vessel gets the same artifact a real one ships with.
 *
 * `social-bootstrap.json` stays out of the shipped genesis seed deliberately — `runInit` writes it under
 * the vessel's isolated `LAR_ROOT`, and it names THIS founding.
 */
function shipHearthEngine(genesisDir: string): void {
  mkdirSync(genesisDir, { recursive: true });
  cpSync(BUILT_GENESIS, genesisDir, {
    recursive: true,
    filter: (src) => !src.endsWith("social-bootstrap.json"),
  });
}

mkdirSync(VESSEL_A.storage, { recursive: true });
mkdirSync(VESSEL_B.storage, { recursive: true });

// Fail here, naming the build, rather than three imports deep inside the founding ceremony.
if (!existsSync(join(BUILT_GENESIS, "seed.json"))) {
  throw new Error(
    `[two-vessel-mesh] no hearth engine at ${BUILT_GENESIS} — ` +
      "run `pnpm --filter @lararium/node build:genesis` first (CI's `pnpm -r build` covers it).",
  );
}
shipHearthEngine(VESSEL_A.genesis);
shipHearthEngine(VESSEL_B.genesis);

afterAll(() => {
  try { rmSync(TEST_ROOT, { recursive: true, force: true }); } catch { /* cleanup best-effort */ }
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type BootstrapTiddlers = Record<string, { text?: string; title?: string; kind?: string }>;

function readBootstrap(bootstrapPath: string): BootstrapTiddlers {
  const raw = JSON.parse(readFileSync(bootstrapPath, "utf8")) as { text?: string };
  return (JSON.parse(raw.text ?? "{}") as { tiddlers?: BootstrapTiddlers }).tiddlers ?? {};
}

// `withLarRoot` lives at `tests/harness/with-lar-root.ts` — the ONE sanctioned in-process
// vessel-identity isolation pattern (`identityDir()` takes no `dataDir`, so every isolated call
// here MUST run inside this wrapper or it reaches the REAL, non-isolated
// `~/.local/share/lares/identity` home). This file and `persona-ring-cross-operator-admit.test.ts`
// both import the one copy rather than each reinventing it.

/** Open a bag doc from a SEPARATE repo — the reader's vantage, not the writer's.
 *
 * `repo.find()` rather than `findWithProgress().handle.whenReady()`: the latter resolves on a handle
 * whose document never loaded from storage, so a reader gets an EMPTY doc and every assertion over its
 * contents fails as though the writer had never run. `find()` rejects on unavailable instead, which
 * turns a silent empty read into a named failure.
 */
async function openDaemonDocTiddlers(storageDir: string, daemonUrl: string): Promise<Record<string, unknown>> {
  const repo   = new Repo({ storage: new NodeFSStorageAdapter(vesselHomeDirs(storageDir).replica) });
  const handle = await Promise.race([
    repo.find(daemonUrl as AutomergeUrl),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`bag doc unavailable within 8s: ${daemonUrl}`)), 8000)),
  ]);
  const doc      = handle.doc() as Record<string, unknown> | null;
  // Every record unwrapped through the one read door: a document rests its strings as immutable scalars.
  const tiddlers = Object.fromEntries(plainEntries((doc?.["tiddlers"] ?? {}) as never)) as Record<string, unknown>;
  await repo.flush();
  return tiddlers;
}

/** The vessel's secret home, read through the direct holder with its custody open: the home rests sealed under the
 *  vessel's key, so no reader of the raw store reads a byte of it. */
async function openSecretHomeTiddlers(storageDir: string): Promise<Record<string, unknown>> {
  await openTestCustody();
  return await ownedStore(storageDir, async (repo) => {
    const home = await openVesselSecretHome(repo);
    const doc = home.handle.doc() as Record<string, unknown> | null;
    return Object.fromEntries(plainEntries((doc?.["tiddlers"] ?? {}) as never)) as Record<string, unknown>;
  });
}

function daemonTiddlerText(tiddlers: Record<string, unknown>, key: string): string | null {
  return tiddlerText(tiddlers[key] as never);
}

const HEX_RE = /^(0x)?[0-9a-f]{60,}$/;

// ---------------------------------------------------------------------------
// Sequential setup: A must complete before B
// ---------------------------------------------------------------------------

let vesselADaemonTiddlers: Record<string, unknown> = {};
let vesselASecretTiddlers: Record<string, unknown> = {};
let admitPayload: Record<string, unknown> = {};
let vesselBDaemonTiddlers: Record<string, unknown> = {};
let vesselABootstrapPath = "";
let vesselBBootstrapPath = "";

beforeAll(async () => {
  // Step 1 — founding ceremony
  const initA = await withLarRoot(VESSEL_A.root, () =>
    foundDirect({ storageDir: VESSEL_A.storage, genesisDir: VESSEL_A.genesis }));
  vesselABootstrapPath = initA.bootstrapPath;
  if (vesselABootstrapPath !== join(VESSEL_A.storage, "social-bootstrap.json")) {
    throw new Error(`Vessel A: runInit returned an unexpected bootstrap path: ${vesselABootstrapPath}`);
  }

  // Step 1b — A wears a FACE. `runInit` founds the PLACE alone (faceless: `foundThePlace` writes no
  // PersonaGroup / mesh-cabal sentinel IDs); the FACE lands by a distinct act, and the fleet-join answer (Step 3)
  // needs the face's sentinel oracle IDs to sign an edge — mirrors the founder in `persona-ring-cross-operator-admit`.
  // The seed charter seats first, as the Stable founding act seats it: A's face and every edge A signs bind its AID.
  await withLarRoot(VESSEL_A.root, () => seatSeedCharter({ name: "vessel-a" }));
  await withLarRoot(VESSEL_A.root, () =>
    direct(runFoundTheFace)({ storageDir: VESSEL_A.storage, genesisDir: VESSEL_A.genesis }));

  const bootstrapA  = readBootstrap(vesselABootstrapPath);
  const daemonUrlA   = bootstrapA[DAEMON_BAG_ID]?.text;
  if (!daemonUrlA) throw new Error("Vessel A: daemon URL missing from bootstrap");
  vesselADaemonTiddlers = await openDaemonDocTiddlers(VESSEL_A.storage, daemonUrlA);
  vesselASecretTiddlers = await withLarRoot(VESSEL_A.root, () => openSecretHomeTiddlers(VESSEL_A.storage));

  // Step 2 — B founds a PLACE under its OWN root, before anyone admits it.
  //
  // Admission SIGNS a key the joinee already holds; it never issues one. B's private seed mints on B and stays
  // there, and only public keys cross to A, inside B's fleet-join request.
  await withLarRoot(VESSEL_B.root, async () => { await sealTestCustody(); });
  await withLarRoot(VESSEL_B.root, () => foundDirect({ storageDir: VESSEL_B.storage, genesisDir: VESSEL_B.genesis }));

  // Step 3 — the fleet-join door: A offers, B requests, A's PersonaGroup root signs B's edge into its answer.
  const offer   = await withLarRoot(VESSEL_A.root, () => runFleetJoinOffer({ sealHome: larSealHome() }));
  const request = await withLarRoot(VESSEL_B.root, () => runFleetJoinRequest({ offer: JSON.parse(JSON.stringify(offer)) }));
  const catalogA = await withLarRoot(VESSEL_A.root, async () => { await openTestCustody(); return standFacePlane(VESSEL_A.storage); });
  const answer  = await withLarRoot(VESSEL_A.root, () => direct(runFleetJoinAnswer)({
    storageDir: VESSEL_A.storage, catalogUrl: catalogA, request: JSON.parse(JSON.stringify(request)), syncUrl: "ws://localhost:3000/automerge",
  }));
  admitPayload = JSON.parse(JSON.stringify(answer.edge)) as Record<string, unknown>;

  // Step 4 — Vessel B lands the answer: the face founds on B's place through the edge the root signed
  await withLarRoot(VESSEL_B.root, () => direct(runFleetJoinLand)({ storageDir: VESSEL_B.storage, answer: JSON.parse(JSON.stringify(answer)) }));
  vesselBBootstrapPath = join(VESSEL_B.storage, "social-bootstrap.json");
  if (!existsSync(vesselBBootstrapPath)) throw new Error(`Vessel B: the land founded no bootstrap at ${vesselBBootstrapPath}`);

  const bootstrapB = readBootstrap(vesselBBootstrapPath);
  const daemonUrlB  = bootstrapB[DAEMON_BAG_ID]?.text;
  if (!daemonUrlB) throw new Error("Vessel B: daemon URL missing from bootstrap");
  vesselBDaemonTiddlers = await openDaemonDocTiddlers(VESSEL_B.storage, daemonUrlB);
}, 120_000);

// ---------------------------------------------------------------------------
// Vessel A assertions
// ---------------------------------------------------------------------------

describe("Vessel A — founding ceremony", () => {
  test("the fixture consumes A's init-produced bootstrap under A's isolated vessel root", () => {
    // The bootstrap is a per-vessel address book, not a genesis seed. This catches a future test
    // regression that silently reads a copied/stale genesis file and then claims founding passed.
    expect(vesselABootstrapPath).toBe(join(VESSEL_A.storage, "social-bootstrap.json"));
    expect(existsSync(vesselABootstrapPath)).toBe(true);
    expect(existsSync(join(VESSEL_A.genesis, "social-bootstrap.json"))).toBe(false);
    expect(readBootstrap(vesselABootstrapPath)[DAEMON_BAG_ID]?.text).toBeTruthy();
  });

  test("social-bootstrap.json exists and carries PersonaGroup + MeshCabal oracle IDs", () => {
    const bootstrap = readBootstrap(vesselABootstrapPath);
    expect(bootstrap[PERSONA_GROUP_ID_TIDDLER]?.text).toMatch(HEX_RE);
    expect(bootstrap[MESH_CABAL_DOC_ID_TIDDLER]?.text).toMatch(HEX_RE);
  });

  test("daemon doc carries all three sentinel oracle tiddlers", () => {
    expect(daemonTiddlerText(vesselADaemonTiddlers, PERSONA_GROUP_ID_TIDDLER)).toMatch(HEX_RE);
    expect(daemonTiddlerText(vesselADaemonTiddlers, MESH_CABAL_DOC_ID_TIDDLER)).toMatch(HEX_RE);
  });

  test("cap events rest in the secret home, never the daemon document, and use the lar URI tag — never $:/tags/CapEvent", () => {
    // PLACEMENT OVER PATTERNS: the ceremony flushes its cap events through the secret handle alone.
    expect(Object.keys(vesselADaemonTiddlers).filter((t) => t.includes("/cap/")), "a cap event rests in the daemon document").toEqual([]);
    const capEntries = Object.entries(vesselASecretTiddlers).filter(([title]) =>
      title.startsWith(`${SECRET_HOME_ID}/cap/`),
    );
    expect(capEntries.length).toBeGreaterThan(0);

    for (const [, entry] of capEntries) {
      const t    = (entry as Record<string,unknown>)?.["tiddler"] as Record<string,unknown>;
      const tags = String(t?.["tags"] ?? "");
      expect(tags).not.toContain("$:/tags/CapEvent");
      expect(tags).toContain(CAP_EVENT_TAG);
    }
  });
});

// ---------------------------------------------------------------------------
// device-admit payload assertions
// ---------------------------------------------------------------------------

describe("device-admit payload", () => {
  test("payload carries kind, sentinel IDs, the signed edge on its lineage, and syncUrl", () => {
    expect(admitPayload["kind"]).toBe("device-admit");
    expect(String(admitPayload["personaGroupId"])).toMatch(HEX_RE);
    expect(String(admitPayload["meshCabalDocIdHex"])).toMatch(HEX_RE);

    // Admission carries ONE signed edge anchored on a lineage — never a bundle of cap events. The
    // KEL prefix names the persona across every rotation, so a later key change supersedes this edge
    // rather than orphaning the vessel that holds it.
    // The prefix carries its own namespace — it names a LINEAGE, never a raw key.
    expect(String(admitPayload["personaKelPrefix"])).toMatch(/^persona-[0-9a-f]{60,}$/);
    expect(String(admitPayload["signerDid"])).toMatch(HEX_RE);
    expect(Array.isArray(admitPayload["personaKelChain"])).toBe(true);
    expect((admitPayload["personaKelChain"] as unknown[]).length).toBeGreaterThan(0);

    const edge = admitPayload["deviceEdge"] as Record<string, unknown>;
    expect(edge?.["kind"]).toBe("device-delegation");
    expect(String(edge?.["deviceVerifyingKey"])).toMatch(/^[0-9a-f]{60,}$/);
    expect(edge?.["hearthTrueName"]).toBe(admitPayload["hearthTrueName"]);

    expect(admitPayload["syncUrl"]).toBe("ws://localhost:3000/automerge");
  });

  test("sentinel IDs in payload match Vessel A daemon doc", () => {
    expect(admitPayload["personaGroupId"])
      .toBe(daemonTiddlerText(vesselADaemonTiddlers, PERSONA_GROUP_ID_TIDDLER));
    expect(admitPayload["meshCabalDocIdHex"])
      .toBe(daemonTiddlerText(vesselADaemonTiddlers, MESH_CABAL_DOC_ID_TIDDLER));
  });
});

// ---------------------------------------------------------------------------
// Vessel B assertions
// ---------------------------------------------------------------------------

describe("Vessel B — admitted vessel", () => {
  test("the fixture consumes B's init-produced bootstrap under B's isolated vessel root", () => {
    expect(vesselBBootstrapPath).toBe(join(VESSEL_B.storage, "social-bootstrap.json"));
    expect(existsSync(vesselBBootstrapPath)).toBe(true);
    expect(existsSync(join(VESSEL_B.genesis, "social-bootstrap.json"))).toBe(false);
    expect(readBootstrap(vesselBBootstrapPath)[DAEMON_BAG_ID]?.text).toBeTruthy();
  });

  test("bootstrap carries sentinel IDs matching the admit payload", () => {
    const bootstrap = readBootstrap(vesselBBootstrapPath);
    expect(bootstrap[PERSONA_GROUP_ID_TIDDLER]?.text).toBe(admitPayload["personaGroupId"]);
    expect(bootstrap[MESH_CABAL_DOC_ID_TIDDLER]?.text).toBe(admitPayload["meshCabalDocIdHex"]);
  });

  test("Vessel B daemon doc oracle tiddlers match Vessel A sentinel IDs", () => {
    expect(daemonTiddlerText(vesselBDaemonTiddlers, PERSONA_GROUP_ID_TIDDLER))
      .toBe(daemonTiddlerText(vesselADaemonTiddlers, PERSONA_GROUP_ID_TIDDLER));
    expect(daemonTiddlerText(vesselBDaemonTiddlers, MESH_CABAL_DOC_ID_TIDDLER))
      .toBe(daemonTiddlerText(vesselADaemonTiddlers, MESH_CABAL_DOC_ID_TIDDLER));
  });

  test("the founder's cap events parse as valid Keyhive event records", async () => {
    // The founder mints the capability history, so the event records rest in A's secret home. An admitted
    // vessel receives a lineage edge instead (below), which is why this reads A rather than B.
    const store     = new InMemoryEventStore();
    const capPrefix = `${SECRET_HOME_ID}/cap/`;

    for (const [title, entry] of Object.entries(vesselASecretTiddlers)) {
      if (!title.startsWith(capPrefix)) continue;
      const t       = (entry as Record<string,unknown>)?.["tiddler"] as Record<string,unknown>;
      const variant = t?.["variant"] as string | undefined;
      const text    = t?.["text"]    as string | undefined;
      if (!variant || !text) continue;
      const bytes = new Uint8Array(Buffer.from(text, "base64"));
      await store.put({ hash: title, variant, bytes });
    }

    const events = await store.list();
    expect(events.length).toBeGreaterThan(0);

    for (const evt of events) {
      expect(evt.variant).toMatch(/^(PREKEY_ROTATED|CGKA_OPERATION|DELEGATED|REVOKED)$/);
      expect(evt.bytes.length).toBeGreaterThan(0);
    }
  });

  test("Vessel B holds the lineage binding it was admitted on, not a cap-event bundle", () => {
    // What admission actually delivers: the persona's KEL prefix, the signer that vouched, the
    // hearth the edge binds to, and the self-delegation naming this device. Continuity anchors on
    // the prefix, so a later rotation supersedes the edge rather than orphaning the vessel.
    expect(daemonTiddlerText(vesselBDaemonTiddlers, PERSONA_KEL_PREFIX_TIDDLER))
      .toBe(admitPayload["personaKelPrefix"]);
    expect(daemonTiddlerText(vesselBDaemonTiddlers, SIGNER_DID_TIDDLER))
      .toBe(admitPayload["signerDid"]);
    expect(daemonTiddlerText(vesselBDaemonTiddlers, HEARTH_TRUE_NAME_TIDDLER))
      .toBe(admitPayload["hearthTrueName"]);
    expect(vesselBDaemonTiddlers[DEVICE_DELEGATION_SELF_TIDDLER]).toBeDefined();

    // And the negative half, which carries the design: an admitted vessel copies NO cap events.
    const capCount = Object.keys(vesselBDaemonTiddlers)
      .filter((t) => t.includes("/cap/")).length;
    expect(capCount).toBe(0);
  });
});

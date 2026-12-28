/**
 * place-session-seals — A SOVEREIGN NODE WITH NO NEXUS SEALS UNDER ITS PLACE SESSION.
 *
 * A session reads (face, anchor), and the anchor reads a Nexus or the place (session-contract#/the-hands). Every change
 * books the session that wrote it and its save signs under that session; an unbooked save refuses and waits in memory,
 * never written to rest (stable-founding-road#/rulings, "A timer save signs under its session"). A vessel that dials
 * nothing still wears its face at its own place, so its saves book that place session and reach rest: holding them
 * in memory for a later dial would lose them at a restart. A face's bag rests in the replica home, clear by its fate
 * (fate-storage: a resting layer with a mirror), and custody holds only what no mirror rebuilds.
 *
 *   P1  RED: a founded, sovereign node that dials nothing writes into its face's own wiki bag: the save books the place
 *       session, reaches rest (the replica home holds it, custody holds no clear
 *       byte of it), and a restart reads it back.
 *
 *   P2  RED: a lock drops the place session (session-sign-book: a lock, a close or a switch drops a session's signer):
 *       the lock recomposes the vessel through its teardown, and after it the place session's signer reads dropped and
 *       signs nothing. CONTROL beside it: before the lock, the same signer stands and signs. (A mint the stand-down
 *       overtook seats nothing: tests/place-session-cell C2.)
 *
 * Its control stands at the book (`@lararium/mesh` tests/place-anchor-seals A0): with no place standing (a floor, a
 * locked face), a place session's ask refuses and signs nothing, so its save waits, never written clear.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-store
 */
import { afterEach, describe, expect, test } from "vitest";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { holdLarRoot, withLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-built.js";
import { TEST_CUSTODY, TEST_SLOT } from "../found-route.js";
import { runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, seatFaceCard, seatFaceRoute, seatWardGatherer } from "../../dist/src/index.js";
import type { NodeVesselResult } from "../../dist/src/open-node-vessel.js";
import { houseFaceCard } from "../support/test-face-card.js";
import { computeRecipeFingerprint } from "@lararium/mesh/wiki-recipe";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));

const WIKI = "lararium";
const TITLE = "place-seal-note";
const leaving: Array<() => Promise<void>> = [];
afterEach(async () => { while (leaving.length) await leaving.pop()!(); });

/** Every file under `dir`, read whole. */
function tree(dir: string): Buffer[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? tree(path) : [readFileSync(path)];
  });
}
const restsClear = (dir: string, secret: string): boolean => tree(dir).some((bytes) => bytes.includes(Buffer.from(secret, "utf8")));

/** One founded node's root, its face founded, no dial. */
async function found(): Promise<{ root: string; storageDir: string; genesisDir: string }> {
  const root = mkdtempSync(join(tmpdir(), "place-seal-"));
  const genesisDir = join(root, "genesis");
  const storageDir = join(root, "hearth", "vessel");
  cpSync(join(import.meta.dirname, "..", "..", "..", "..", "genesis"), genesisDir, { recursive: true });
  leaving.push(async () => { rmSync(root, { recursive: true, force: true }); });
  await withLarRoot(root, () => direct(runInit)({ storageDir, genesisDir, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } }));
  await withLarRoot(root, () => foundSeedCharter({ name: "place seal founder", readBack: async () => {} }));
  await withLarRoot(root, () => direct(runFoundTheFace)({ storageDir, genesisDir }));
  return { root, storageDir, genesisDir };
}
/** Each vessel holds `LAR_ROOT` from its open to its teardown (islands spawn after `openNodeVessel` returns): `down` tears it down and releases the root. */
const releases = new WeakMap<NodeVesselResult, () => void>();
async function open(at: { root: string; storageDir: string; genesisDir: string }): Promise<NodeVesselResult> {
  const held = await holdLarRoot(at.root, () => openNodeVessel({ hostId: "place-seal", wikiId: WIKI, storageDir: at.storageDir, genesisDir: at.genesisDir, }));
  releases.set(held.value, held.release);
  await held.value.daemon.workerEa;
  return held.value;
}
async function down(vessel: NodeVesselResult): Promise<void> {
  try { await vessel.teardown(); } finally { releases.get(vessel)?.(); }
}
/** The worn face's daemon working document, as the island resolves it. */
async function saved(vessel: NodeVesselResult) {
  const trace = { wikiDocId: vessel.daemon.daemonHandle.url, libraryBagDocIds: [] as readonly string[] };
  const { workingUrl } = await vessel.daemon.resolveBinding(await computeRecipeFingerprint(trace), trace, "daemon");
  return vessel.repo.find(workingUrl as never);
}
/** Write one tiddler into that document and flush the Repo. */
async function write(vessel: NodeVesselResult, text: string): Promise<void> {
  const handle = await saved(vessel);
  await handle.change((d: { tiddlers: Record<string, unknown> }) => { d.tiddlers[TITLE] = { tiddler: { title: TITLE, text } }; });
  await vessel.repo.flush();
}
async function readBack(vessel: NodeVesselResult): Promise<string | null> {
  const handle = await saved(vessel);
  const record = (handle.doc() as { tiddlers?: Record<string, { tiddler?: { text?: unknown } }> }).tiddlers?.[TITLE];
  return typeof record?.tiddler?.text === "string" ? record.tiddler.text : null;
}

describe("a sovereign node with no Nexus seals under its place session", () => {
  test("P1 RED: the face's save books the place session, seals, reaches rest, and a restart reads it back", async () => {
    const at = await found();
    const SECRET = "the-heron-keeps-the-place-ledger";
    const first = await open(at);
    try {
      await write(first, SECRET);

    } finally { await down(first); }
    expect(tree(join(at.storageDir, "hives")).length, "the hives keep the saves of this house").toBeGreaterThan(0);
    expect(restsClear(at.storageDir, SECRET), "the vessel holds no clear byte of the face's save").toBe(false);
    const again = await open(at);
    try {
      expect(await readBack(again), "the restart reads the sealed save back").toBe(SECRET);
    } finally { await down(again); }
  });

  test("P2 RED: the lock drops the place session's signer; before it, the same signer signs", async () => {
    const at = await found();
    const vessel = await open(at);
    let gone = false;
    try {
      const place = vessel.sessionSigns.seated().find((s) => s.anchor.kind === "place");
      expect(place, "a sovereign node that dials nothing seats its worn face's place session").toBeDefined();
      const signer = place!.signer;
      // CONTROL: before the lock, the place session stands and signs.
      expect(signer.dropped).toBe(false);
      expect(await signer.sign("act", new Uint8Array([1, 2, 3]))).toHaveProperty("signature");
      // THE LOCK: the vessel recomposes through its teardown.
      await down(vessel);
      gone = true;
      expect(signer.dropped, "the lock drops the place session's signer").toBe(true);
      expect(await signer.sign("act", new Uint8Array([1, 2, 3])), "a dropped signer signs nothing").toHaveProperty("refusal");
      expect(vessel.sessionSigns.seated(), "no session stays seated").toEqual([]);
    } finally { if (!gone) await down(vessel); }
  });
});

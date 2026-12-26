/**
 * kahu-reach-founded-island — W26 slice 3's first red: no production path called `kahuCabalCanonAccess`. A one-seat
 * hearth's founded island now reads system canon through it, with each of its two facts read apart:
 *
 *   · the COUNTED ADMISSION: the shore's board (charter roster plus the acts its carriage board carries),
 *   · the SENTINEL MEMBERSHIP: this island's own Keyhive provider, over the REAL founded face.
 *
 * Proven: the founded face's group, admitted at the one seat, holds the reach; CONTROLS each lose one fact and refuse
 * by the reason the predicate names: a board with no admission (`joined-without-admission`), a provider that never
 * saw the group (`admitted-not-joined`), a vessel with no board reader or no charter (a stranger). The island's
 * group rides the one accessor (`kahuRealmGroup`), so the `0x` PersonaGroup id and the cabal's bare hex agree.
 */
import { afterEach, describe, expect, test } from "vitest";
import * as ed from "@noble/ed25519";
import { DaemonEventStore, KeyhiveProvider, kahuReachSourceOf } from "@lararium/keyhive";
import { hex, hexToBytes } from "@lararium/mesh/crypto";
import { ed25519DoorAsks } from "@lararium/mesh/ed25519-door";
import { kahuRealmGroup, kahuReachAccess, type KahuCabalBoard, type KahuCabalBoardReader } from "@lararium/mesh/kahu-canon-reach";
import { openKahuCabalAct, signKahuCabalAct } from "@lararium/mesh/kahu-cabal-admission";
import { type KahuQuorumSeats } from "@lararium/mesh/kapae-antigen";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { kahuCabalCanonAccess } from "@lararium/mesh/kahu-cabal-admission";
import { standFoundedIsland } from "./stand-founded-island.js";
import { foundHearthDirect } from "./found-route.js";
import { interpretAsDocumentId } from "@automerge/automerge-repo";
import { carriageDocUrl } from "@lararium/mesh/deterministic-doc";
import { nodeNexusIsland } from "../src/nexus-standing.js";
import { kahuCabalBoardReader, runCabalAct } from "../src/commands/nexus-cabal.js";
import { nexusCharterDocPath } from "../src/nexus-doc.js";
import { loadVesselVerifyingKey } from "../src/node-vessel-identity.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { holdStore as ownedStore } from "./direct-store.js";
import { larDataDir, larSealHome } from "../src/vessel-paths.js";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";
import { memorySecretStore } from "../../lararium-mesh/tests/secret-home-fixture.js";

const teardown: Array<() => void> = [];
afterEach(() => { while (teardown.length) { try { teardown.pop()!(); } catch { /* best-effort */ } } });

const NEXUS = "nexus-" + "ab".repeat(32);
const SEAT = new Uint8Array(32).fill(9);

async function boardFor(group: string | null): Promise<KahuCabalBoardReader> {
  const roster: KahuQuorumSeats = { keys: [hex(await ed.getPublicKeyAsync(SEAT))], threshold: 1, sealEpochCid: "epoch-founded-1" };
  const acts = group === null ? [] : [await signKahuCabalAct(
    openKahuCabalAct({ nexus: NEXUS, group, action: "admit", roster }),
    [{ signer: roster.keys[0]!, sign: (b) => ed.signAsync(b, SEAT).then(hex) }], roster)];
  return () => ({ nexus: NEXUS, roster, acts });
}

/** The face's own veil provider over its sealed archive: the one that created, and so can read, the sentinel. */
async function veilOf(st: Awaited<ReturnType<typeof standFoundedIsland>>): Promise<KeyhiveProvider> {
  const v = new KeyhiveProvider();
  await v.init({
    seed: hexToBytes(st.veil.atom.seed), eventStore: new DaemonEventStore({ ...memorySecretStore(st.secretHandle), face: st.daemonAuth.personaGroupId }),
    archiveBytes: st.veil.archive,
  } as never);
  await v.hydrateFromEventStore();
  return v;
}

describe("a one-seat founded island reads system canon through kahuCabalCanonAccess", () => {
  test("the founded face's group, admitted at the one seat, holds the reach", async () => {
    const st = await standFoundedIsland(teardown);
    const group = kahuRealmGroup(st.daemonAuth.personaGroupId);
    const veil = await veilOf(st);
    const source = kahuReachSourceOf({
      board: await boardFor(group), personaGroupId: st.daemonAuth.personaGroupId, meshCabalDocIdHex: st.daemonAuth.meshCabalDocIdHex,
      sentinelProvider: () => veil,
    });
    expect(await kahuReachAccess(source)).toMatchObject({ held: true, standing: "admitted", reason: "admitted-and-joined" });
  });

  test("CONTROLS: a board with no admission, a provider that never saw the group, and no shore at all each refuse", async () => {
    const st = await standFoundedIsland(teardown);
    const group = kahuRealmGroup(st.daemonAuth.personaGroupId);
    const veil = await veilOf(st);
    const base = { personaGroupId: st.daemonAuth.personaGroupId, meshCabalDocIdHex: st.daemonAuth.meshCabalDocIdHex };
    // the sentinel member nobody admitted
    expect(await kahuReachAccess(kahuReachSourceOf({ ...base, board: await boardFor(null), sentinelProvider: () => veil })))
      .toMatchObject({ held: false, reason: "joined-without-admission" });
    // admitted, yet this provider holds no membership of the group in the sentinel
    const stranger = new KeyhiveProvider();
    await stranger.init({ seed: new Uint8Array(32).fill(5) } as never);
    expect(await kahuReachAccess(kahuReachSourceOf({ ...base, board: await boardFor(group), sentinelProvider: () => stranger })))
      .toMatchObject({ held: false, reason: "admitted-not-joined" });
    // no board reader: the island composes no source, so every door reads a stranger
    expect(kahuReachSourceOf({ ...base, board: undefined, sentinelProvider: () => veil })).toBeUndefined();
    expect((await kahuReachAccess(undefined)).held).toBe(false);
    // a board that finds no charter
    expect((await kahuReachAccess(kahuReachSourceOf({ ...base, board: () => null, sentinelProvider: () => veil }))).held).toBe(false);
  });
});

describe("the shore's reader of a REAL one-seat founding", () => {
  test("the reading rests while the charter and the board stand, and each one's move shows at the very next read", async () => {
    const genesis = join(import.meta.dirname, "..", "..", "..", "genesis");
    const root = mkdtempSync(join(tmpdir(), "lar-kahu-board-"));
    const bare = mkdtempSync(join(tmpdir(), "lar-kahu-bare-"));
    cpSync(genesis, join(root, "genesis"), { recursive: true, filter: (src) => !src.endsWith("social-bootstrap.json") });
    try {
      const founded = await withLarRoot(root, () => foundHearthDirect({ storageDir: join(root, "hearth", "vessel"), genesisDir: join(root, "genesis") }));
      await withLarRoot(root, async () => {
        const vesselKey = await loadVesselVerifyingKey();
        const sealHome = larSealHome();
        const group = kahuRealmGroup(founded.face.personaGroupId);
        // The sentinel half is the island's own read; with it asserted, the board alone decides the rest.
        const access = (board: KahuCabalBoard | null, of = group) =>
          board === null ? null : kahuCabalCanonAccess({ group: of, nexus: board.nexus, roster: board.roster, acts: board.acts, sentinelMember: true });
        await ownedStore(larDataDir(), async (repo) => {
          const read = kahuCabalBoardReader(repo, sealHome, vesselKey);
          const first = await read();
          expect(first!.nexus).toBe(founded.nexusAid);
          expect(access(first)).toMatchObject({ held: true, standing: "admitted" });
          expect(access(first, "ab".repeat(32))).toMatchObject({ held: false, reason: "joined-without-admission" });

          // A STILL CHARTER AND A STILL BOARD: the next read asks the Ed25519 door nothing and hands back the same reading.
          const asked = ed25519DoorAsks();
          const again = await read();
          expect(ed25519DoorAsks()).toBe(asked);
          expect(again!.roster).toBe(first!.roster);
          expect(again!.acts).toBe(first!.acts);

          // THE BOARD MOVES: the seat removes the group, and the very next read refuses it.
          expect((await runCabalAct({ repo, sealHome, group, action: "remove" })).landed).toBe(true);
          expect(access(await read())).toMatchObject({ held: false, reason: "removed" });

          // THE REPO LETS THE BOARD GO, and a later act lands on the handle it opens next: the read follows it there.
          await repo.flush();
          await repo.removeFromCache(interpretAsDocumentId(carriageDocUrl(nodeNexusIsland({ ownVesselKey: vesselKey, sealHome }))));
          expect((await runCabalAct({ repo, sealHome, group, action: "admit" })).landed).toBe(true);
          expect(access(await read()), "a handle the repo let go keeps no standing").toMatchObject({ held: true, standing: "admitted" });
          expect((await runCabalAct({ repo, sealHome, group, action: "remove" })).landed).toBe(true);

          // THE CHARTER MOVES: torn text and a missing file each read null at the next read, and neither null rests.
          const path = nexusCharterDocPath(sealHome), whole = readFileSync(path, "utf8");
          writeFileSync(path, whole.slice(0, whole.length >> 1));
          expect(await read()).toBeNull();
          rmSync(path);
          expect(await read()).toBeNull();
          writeFileSync(path, whole);
          expect(access(await read())).toMatchObject({ held: false, reason: "removed" });
        });
      });
      await withLarRoot(bare, async () => {
        expect(await kahuCabalBoardReader(openRepo({ backend: new MemoryBackend() }), larSealHome(), "ab".repeat(32))()).toBeNull();
      });
    } finally { rmSync(root, { recursive: true, force: true }); rmSync(bare, { recursive: true, force: true }); }
  });
});

/**
 * kahu-reach-founded-island — W26 slice 3's first red: no production path called `kahuCabalCanonAccess`. A one-seat
 * hearth's founded island now reads system canon through it, with each of its two facts read apart:
 *
 *   · the COUNTED ADMISSION: the shore's board (charter roster plus the acts its carriage board carries),
 *   · the SENTINEL SEAT: the face's own hive, grown over the REAL founding's Archive.
 *
 * Proven: the founded face's group, admitted at the one seat, holds the reach; CONTROLS each lose one fact and refuse
 * by the reason the predicate names: a board with no admission (`joined-without-admission`), a hive that never
 * saw the group (`admitted-not-joined`), a vessel with no board reader or no charter (a stranger). The island's
 * group rides the one accessor (`kahuRealmGroup`), so the `0x` PersonaGroup id and the cabal's bare hex agree.
 */
import { afterEach, describe, expect, test } from "vitest";
import * as ed from "@noble/ed25519";
import { kahuReachSourceOf, sentinelSeat } from "@lararium/keyhive";
import { Hive } from "@lararium/keyhive/hive";
import { hiveRestKey, sealHiveArchive } from "@lararium/mesh/hive-rest";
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

/** The face's own hive over the Archive its founding left: the one that holds, and so can read, the sentinel's seats. */
async function hiveOf(st: Awaited<ReturnType<typeof standFoundedIsland>>): Promise<Hive> {
  const seed = hexToBytes(st.veil.atom.seed), key = hiveRestKey(seed);
  let sealed: Uint8Array;
  try { sealed = sealHiveArchive(key, st.veil.archive); } finally { key.fill(0); }
  const hive = await Hive.open({ seed: async () => Uint8Array.from(seed), rest: { read: async () => sealed, swap: async () => {} } } as never);
  teardown.push(() => { void hive.close(); });
  return hive;
}
/** The source's seat reader over one hive, as the daemon island composes it. */
const seatAt = (hive: Hive, st: Awaited<ReturnType<typeof standFoundedIsland>>) => () => sentinelSeat(hive, st.daemonAuth.personaGroupId, st.daemonAuth.meshCabalDocIdHex);

describe("a one-seat founded island reads system canon through kahuCabalCanonAccess", () => {
  test("the founded face's group, admitted at the one seat, holds the reach", async () => {
    const st = await standFoundedIsland(teardown);
    const group = kahuRealmGroup(st.daemonAuth.personaGroupId);
    const veil = seatAt(await hiveOf(st), st);
    const source = kahuReachSourceOf({
      board: await boardFor(group), personaGroupId: st.daemonAuth.personaGroupId, meshCabalDocIdHex: st.daemonAuth.meshCabalDocIdHex,
      sentinelMember: veil,
    });
    expect(await kahuReachAccess(source)).toMatchObject({ held: true, standing: "admitted", reason: "admitted-and-joined" });
  });

  test("CONTROLS: a board with no admission, a hive that never saw the group, and no shore at all each refuse", async () => {
    const st = await standFoundedIsland(teardown);
    const group = kahuRealmGroup(st.daemonAuth.personaGroupId);
    const veil = seatAt(await hiveOf(st), st);
    const base = { personaGroupId: st.daemonAuth.personaGroupId, meshCabalDocIdHex: st.daemonAuth.meshCabalDocIdHex };
    // the sentinel member nobody admitted
    expect(await kahuReachAccess(kahuReachSourceOf({ ...base, board: await boardFor(null), sentinelMember: veil })))
      .toMatchObject({ held: false, reason: "joined-without-admission" });
    // admitted, yet this hive holds no seat of the group on the sentinel
    const stranger = await Hive.open({ seed: async () => new Uint8Array(32).fill(5), rest: { read: async () => null, swap: async () => {} } } as never);
    teardown.push(() => { void stranger.close(); });
    expect(await kahuReachAccess(kahuReachSourceOf({ ...base, board: await boardFor(group), sentinelMember: seatAt(stranger, st) })))
      .toMatchObject({ held: false, reason: "admitted-not-joined" });
    // no board reader: the island composes no source, so every door reads a stranger
    expect(kahuReachSourceOf({ ...base, board: undefined, sentinelMember: veil })).toBeUndefined();
    expect((await kahuReachAccess(undefined)).held).toBe(false);
    // a board that finds no charter
    expect((await kahuReachAccess(kahuReachSourceOf({ ...base, board: () => null, sentinelMember: veil }))).held).toBe(false);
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

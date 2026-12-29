/**
 * persona-kel-ring.test — the node's persona-KEL ring hands the gate doors every event its board holds, and reads
 * heads through the one reader (`foldPersonaContests`).
 *
 *   · RED: a junk rotation planted on the board reaches the Binding Gate through the ring, and the boot door SAYS it
 *     set it aside (`unreadable`), on the production pipe the vessel boot runs (ring → `standFaceIdentity`);
 *   · RED: a junk inception copy the board holds beside the founding never leads the chain, in either write order,
 *     so a door that reads the inception off `chain[0]` reads the one that verifies;
 *   · RED: junk moves no head — the ring's head stays the lawful rotation's, and the revoked edge stays refused;
 *   · GUARD: two verified rotations at one seat fork, the ring reads NO head, and the gate names the fork;
 *   · CONTROL: a clean board hands the lineage alone, names nothing, and reads the lawful head.
 */
import { homeOnRepo } from "../../lararium-keyhive/tests/face-home-fixture.js";
import { afterEach, beforeAll, describe, test, expect } from "vitest";
import type { Repo } from "@automerge/automerge-repo";
import { type PersonaKelEvent, enrolmentDigestOf, personaEventCidOf, verifyEdgeAgainstPersonaKel } from "@lararium/mesh/persona-kel";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { personaKelChainForPrefix, writePersonaKelEvent } from "@lararium/mesh/persona-kel-board";
import { attestAndRotate } from "@lararium/mesh/recovery-keel-core";
import { rollEnrolments } from "@lararium/mesh/persona-group-secret";
import { sha256HexSync } from "@lararium/mesh/crypto";
import { mintFaceAnchor } from "@lararium/mesh/face-anchor";
import { runFoundingCeremony, standFaceIdentity, type FaceIdentityInput } from "@lararium/keyhive";
import { Hive } from "@lararium/keyhive/hive";
import * as ed25519 from "@noble/ed25519";
import { makePersonaKelRingHolder, personaKelIslandOf, type PersonaKelRingHolder } from "../src/persona-kel-ring.js";
import { SEEDS, pubOf, didOf, signerOf, founded, enrol, rotatedKeeping } from "../../lararium-mesh/tests/fixtures/sibling-fleet.js";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { memorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./support/test-face-card.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

const NEXUS = "7c".repeat(32);

/** A rotation no quorum signed, to a key of the planter's own: its cid recomputes, so only the one reader refuses it. */
function junkRotationOf(prev: PersonaKelEvent, n: number): PersonaKelEvent {
  const core = {
    seq: prev.seq + 1, prefix: prev.prefix, opKeyDid: `0x${sha256HexSync(`junk-${n}`)}`, recoverySetHash: prev.recoverySetHash,
    nextRecoverySetHash: prev.nextRecoverySetHash, prevEventCid: prev.eventCid, provisional: false, vetoOfCid: null,
    enrolmentDigest: enrolmentDigestOf([]),
  };
  return { ...core, eventCid: personaEventCidOf(core), recoveryRoster: [], recoveryThreshold: 0, rotationSigs: [] };
}

/** An inception under the persona's prefix that the prefix does not derive from: a junk copy at seq 0. */
function junkInceptionOf(inception: PersonaKelEvent): PersonaKelEvent {
  const core = {
    seq: 0, prefix: inception.prefix, opKeyDid: `0x${sha256HexSync("junk-inception")}`, recoverySetHash: inception.recoverySetHash,
    nextRecoverySetHash: inception.nextRecoverySetHash, prevEventCid: null, provisional: false, vetoOfCid: null,
    enrolmentDigest: enrolmentDigestOf([]),
  };
  return { ...core, eventCid: personaEventCidOf(core), recoveryRoster: [], recoveryThreshold: 0, rotationSigs: [] };
}

/** The inception rotated to `op` keeping `keep`: a lawful quorum-signed successor at seq 1. */
async function rotationTo(op: Uint8Array, keep: readonly Uint8Array[]): Promise<PersonaKelEvent> {
  const { inception, recoveryContactKeys, recoveryThreshold } = await founded();
  const recoveryContactSigners = await Promise.all([SEEDS.g1, SEEDS.g2].map(async (s) => ({ signer: await pubOf(s), sign: signerOf(s) })));
  const devices = await Promise.all(keep.map(async (d) => ({ deviceVerifyingKey: await pubOf(d), hearthTrueName: "", boundEpoch: 0 })));
  const enrolments = await rollEnrolments({ prefix: inception.prefix, opSeed: op, devices });
  const rot = await attestAndRotate({ head: inception, freshOpKeyDid: await didOf(op), recoveryContactKeys, recoveryThreshold, recoveryContactSigners, enrolments });
  if (!rot.ok) throw new Error(rot.reason);
  return rot.event;
}

const repos: Repo[] = [];
const holders: PersonaKelRingHolder[] = [];
afterEach(async () => {
  for (const h of holders.splice(0)) h.dispose();
  for (const r of repos.splice(0)) await r.shutdown();
});

/** A ring over a board written in exactly `events`' order. */
async function ringOver(events: readonly PersonaKelEvent[]): Promise<PersonaKelRingHolder> {
  const repo = openRepo({ backend: new MemoryBackend() });
  repos.push(repo);
  const board = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(NEXUS), "board:persona-kel");
  await board.change((d) => { for (const e of events) writePersonaKelEvent(d, e); });
  const holder = makePersonaKelRingHolder({ repo, nexusPubkey: NEXUS });
  holders.push(holder);
  await holder.ready;
  return holder;
}

describe("persona-kel ring — the doors meet every event the board holds", () => {
  const SEED = new Uint8Array(32).fill(7);
  const ATOM_SEED = new Uint8Array(32).fill(8);
  let boot: { repo: Repo; verifyingKey: string; prefix: string; args: FaceIdentityInput };

  beforeAll(async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const verifyingKey = Buffer.from(await ed25519.getPublicKeyAsync(SEED)).toString("hex");
    const cer = await runFoundingCeremony({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1), ...(await memorySecretHome(repo)), repo, atomSeed: ATOM_SEED, placeVerifyingKey: verifyingKey, vesselDisplayName: "Ring Operator",
      binding: { mode: "self-stood", signerSeed: SEED, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: "", nexusPubkey: verifyingKey,
    });
    // The face's own hive, as the vessel grows it from the atom seed: the gate reads its public id alone.
    const hive = await Hive.open({ seed: async () => Uint8Array.from(cer.atomSeed), rest: { read: async () => null, swap: async () => {} } } as never);
    const hiveId = hive.id;
    await hive.close();
    boot = {
      repo, verifyingKey, prefix: cer.personaKelPrefix,
      args: {
        hiveId,
        personaGroupId: cer.personaGroupId,
        faceAnchor: mintFaceAnchor({ personaGroup: cer.personaGroupId, personaKelPrefix: cer.personaKelPrefix,
          personaRootDid: cer.founderEdge.personaRootDid, edge: cer.founderEdge, leaseEpoch: 0 }),
        signerDid: cer.signerDid,
        personaKel: { prefix: cer.personaKelPrefix, chain: [] }, deviceEdge: cer.founderEdge, faceVerifyingKey: cer.founderEdge.deviceVerifyingKey, expectedEpoch: 0,
      },
    };
  });

  test("RED: a junk rotation on the board reaches the Binding Gate through the ring, and the identity gate says it set it aside; CONTROL: the clean board says nothing", async () => {
    const holder = makePersonaKelRingHolder({ repo: boot.repo, nexusPubkey: boot.verifyingKey });
    holders.push(holder);
    await holder.ready;
    const clean = holder.chainForPrefix(boot.prefix)!;
    const warn = console.warn;
    console.warn = () => {};
    try {
      const control = await standFaceIdentity({ ...boot.args, personaKel: { prefix: boot.prefix, chain: clean } });
      expect(control.unreadable, "CONTROL: a clean board names nothing").toBeNull();

      const head = clean[clean.length - 1]!;
      const junk = junkRotationOf(head, 1);
      const board = await materializeSharedLarDoc(boot.repo, personaKelBoardDocUrl(boot.verifyingKey), "board:persona-kel");
      await board.change((d) => writePersonaKelEvent(d, junk));
      const planted = holder.chainForPrefix(boot.prefix)!;
      expect(planted.map((e) => e.eventCid), "the ring hands the junk on, and the door judges it").toContain(junk.eventCid);
      const said = await standFaceIdentity({ ...boot.args, personaKel: { prefix: boot.prefix, chain: planted } });
      expect(said.unreadable).toMatch(new RegExp(`do not verify and move nothing.*${junk.eventCid.slice(0, 16)}`));
      expect(await holder.headOpKeyForPrefix(boot.prefix), "the junk moves no head").toBe(head.opKeyDid);
    } finally { console.warn = warn; }
  });

  test("RED: a junk inception copy never leads the chain, in either write order — `chain[0]` is the inception that verifies", async () => {
    const { inception } = await founded();
    const junk = junkInceptionOf(inception);
    for (const order of [[junk, inception], [inception, junk]]) {
      const holder = await ringOver(order);
      const chain = holder.chainForPrefix(inception.prefix)!;
      expect(chain[0]!.eventCid).toBe(inception.eventCid);
      expect(chain.map((e) => e.eventCid)).toContain(junk.eventCid);
      expect(await holder.headOpKeyForPrefix(inception.prefix)).toBe(inception.opKeyDid);
    }
  });

  test("RED: junk planted ahead of a lawful rotation moves no head, and the revoked edge stays refused with the junk named", async () => {
    const [inception, rot] = await rotatedKeeping([SEEDS.deviceX]) as [PersonaKelEvent, PersonaKelEvent];   // Y revoked
    const junk = junkRotationOf(inception, 2);
    const ey = await enrol(SEEDS.opA, SEEDS.deviceY, inception.prefix);
    const ex = await enrol(SEEDS.opB, SEEDS.deviceX, inception.prefix);
    for (const order of [[inception, junk, rot], [inception, rot, junk]]) {
      const holder = await ringOver(order);
      expect(await holder.headOpKeyForPrefix(inception.prefix)).toBe(await didOf(SEEDS.opB));
      const chain = holder.chainForPrefix(inception.prefix)!;
      const refused = await verifyEdgeAgainstPersonaKel(ey.edge, chain, { expectedEpoch: 0 });
      expect(refused.ok, "the rotation still revokes Y").toBe(false);
      expect(refused.unreadable).toMatch(new RegExp(junk.eventCid.slice(0, 16)));
      const stands = await verifyEdgeAgainstPersonaKel(ex.edge, chain, { expectedEpoch: 0 });
      expect(stands.ok, "the head's own edge stands").toBe(true);
      expect(stands.unreadable).toMatch(new RegExp(junk.eventCid.slice(0, 16)));
    }
  });

  test("GUARD: two verified rotations at one seat fork — the ring reads no head and the gate names the fork; CONTROL: one rotation alone reads its head", async () => {
    const { inception } = await founded();
    const b = await rotationTo(SEEDS.opB, [SEEDS.deviceX]);
    const c = await rotationTo(SEEDS.opC, [SEEDS.deviceX]);
    const exB = await enrol(SEEDS.opB, SEEDS.deviceX, inception.prefix);
    for (const order of [[inception, b, c], [inception, c, b]]) {
      const holder = await ringOver(order);
      expect(await holder.headOpKeyForPrefix(inception.prefix), "a fork leaves the head in doubt").toBeNull();
      const v = await verifyEdgeAgainstPersonaKel(exB.edge, holder.chainForPrefix(inception.prefix)!, { expectedEpoch: 0 });
      expect(v.ok).toBe(false);
      expect(v.fork).toMatch(/forks at seq 1/);
    }
    const lawful = await ringOver([inception, b]);
    expect(lawful.chainForPrefix(inception.prefix)!.map((e) => e.eventCid)).toEqual([inception.eventCid, b.eventCid]);
    expect(await lawful.headOpKeyForPrefix(inception.prefix)).toBe(await didOf(SEEDS.opB));
    const v = await verifyEdgeAgainstPersonaKel(exB.edge, lawful.chainForPrefix(inception.prefix)!, { expectedEpoch: 0 });
    expect(v).toMatchObject({ ok: true });
    expect(v.unreadable).toBeUndefined();
  });
});

test("RED: a face that joined from another Nexus reads its log off that Nexus's board, and this vessel's own board never shows it", async () => {
  const repo = await openRepo({ backend: new MemoryBackend() }); repos.push(repo);
  const { inception } = await founded(), far = "3b".repeat(32), prefix = inception.prefix;
  expect(await personaKelIslandOf(repo, prefix, far, NEXUS), "a board that holds no log of it names nothing").toBe(NEXUS);
  const board = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(far), "board:persona-kel");
  await board.change((d) => { writePersonaKelEvent(d, inception); });
  expect(await personaKelIslandOf(repo, prefix, far, NEXUS)).toBe(far);
  expect(await personaKelIslandOf(repo, prefix, null, NEXUS)).toBe(NEXUS);
  expect(personaKelChainForPrefix((await materializeSharedLarDoc(repo, personaKelBoardDocUrl(NEXUS), "board:persona-kel")).doc(), prefix)).toBeNull();
});

/**
 * contracted-founding — a vessel that founds under a root it does not hold.
 *
 * A Herm holds no human key, so it cannot sign its own binding. A trusted operator signs the edge on THEIR
 * vessel and the Herm carries it — bind-by-edge in its purest case, since such a vessel cannot cheat by
 * holding a seed. What matters here: the carried bundle FOUNDS, the founded vessel holds NO persona root of
 * its own, and every way the bundle could belong to somebody else REFUSES before anything stands.
 *
 * The refusals carry the weight. A contracted founding trusts a hand that is not present, so it verifies what
 * it carries rather than the hand that carried it.
 */
import { homeOnRepo } from "../../lararium-keyhive/tests/face-home-fixture.js";
import { describe, expect, it } from "vitest";
import type { DocHandle, Repo } from "@automerge/automerge-repo";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import * as ed from "@noble/ed25519";
import { buildDeviceDelegationRootHalf } from "@lararium/mesh/device-delegation";
import { hex } from "@lararium/mesh/crypto";
import { sealGroupSecret, groupSecretSealTitle, groupSecretOpenerFromSeed, personaGroupSecret } from "@lararium/mesh/persona-group-secret";
import { provisionThresholdRecoveryAtFounding } from "@lararium/mesh/recovery-keel-core";
import { recoveryContactRegistrationCard } from "@lararium/mesh/recovery-registration";
import { tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { mintFaceAnchor, faceRootCommitment, edgeBodyDigest } from "@lararium/mesh/face-anchor";
import { personaActRecordsOfGroup, signFoundingLog, writePersonaAct } from "@lararium/mesh/persona-act-board";
import { proveFaceFromLog } from "@lararium/mesh/face-boot-proof";
import { ed25519SignerFromSeed } from "@lararium/mesh/ed25519-door";
import { type PersonaKelEvent } from "@lararium/mesh/persona-kel";
import { runFoundingCeremony } from "@lararium/keyhive";
import { testVesselTag, testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { memorySecretHome as standSecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";

import { groupSecretSealOf } from "./fixtures/group-secret-seal.js";
import { testFaceCard } from "./support/test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

const OPERATOR_SEED = new Uint8Array(32).fill(11);   // the CONTRACTING operator's persona root
const HERM_SEED     = new Uint8Array(32).fill(22);   // the face atom the operator delegates to
const PLACE_SEED    = new Uint8Array(32).fill(44);   // the faceless vessel's own place key
const HEARTH        = "bafyHermHearth";

const pubOf = (s: Uint8Array) => ed.getPublicKeyAsync(s).then(hex);

/** What the contracting operator hands over: the signed edge, the pinned prefix, and their KEL. */
async function bundleFor(deviceVerifyingKey: string, hearthTrueName = HEARTH) {
  const edge = await buildDeviceDelegationRootHalf({
    personaRootSeed:       OPERATOR_SEED,          // the OPERATOR signs, elsewhere
    deviceVerifyingKey,
    hearthTrueName,
    boundEpoch: 0,
  });
  // NO PREFIX INCEPTS UNARMED — the carried chain arms exactly as a self-stood founding does: the
  // contracting operator's own 1-of-1 self-recovery digest, pre-committed at inception.
  const selfRecovery = (await testFaceCard(200)).recovery;
  const inception: PersonaKelEvent = provisionThresholdRecoveryAtFounding({
    foundingOpKeyDid: edge.personaRootDid,
    recoveryContacts: [recoveryContactRegistrationCard("mine", selfRecovery.verifyingKey, null)],
    recoveryThreshold: 1,
  }).inception;
  // The same act seals the operator's PersonaGroup secret to this device, beside the edge.
  const groupSecretSeal = await sealGroupSecret({ opSeed: OPERATOR_SEED, prefix: inception.prefix, deviceVerifyingKey });
  return { edge, personaKelPrefix: inception.prefix, personaKelChain: [inception] as const, groupSecretSeal };
}

/** A vessel's Repo with its secret home stood ahead, for a founding to read by that Repo. */
const stood = new WeakMap<Repo, DocHandle<LarDoc>>();
async function openVessel(): Promise<Repo> {
  const repo = openRepo({ backend: new MemoryBackend() });
  stood.set(repo, (await standSecretHome(repo)).secretHandle);
  return repo;
}
const memorySecretHome = (repo: Repo) => ({ secretHandle: stood.get(repo)! });

async function found(binding: Parameters<typeof runFoundingCeremony>[0]["binding"], _atomKey: string, repo?: Repo) {
  repo ??= await openVessel();
  const placeKey = await pubOf(PLACE_SEED);
  return runFoundingCeremony({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1), ...memorySecretHome(repo), repo,
    placeVerifyingKey: placeKey,
    vesselDisplayName: "herm",
    binding,
    hearthTrueName: HEARTH,
    nexusPubkey: placeKey,
    atomSeed: HERM_SEED,
  });
}

describe("a contracted founding carries its binding instead of signing it", () => {
  it("FOUNDS under the operator's root, pinning THEIR prefix — this vessel signs nothing", async () => {
    const deviceKey = await pubOf(HERM_SEED);
    const b = await bundleFor(deviceKey);

    const f = await found({ mode: "contracted", ...b }, deviceKey);

    // the pin names the CONTRACTING operator, never this faceless vessel
    expect(f.personaKelPrefix).toBe(b.personaKelPrefix);
    expect(f.signerDid).toBe(b.edge.personaRootDid);
    expect(f.signerDid).not.toBe(`0x${deviceKey}`);
    expect(f.founderEdge.deviceVerifyingKey).toBe(deviceKey);
    expect(f.founderEdge.deviceVerifyingKey).not.toBe(await pubOf(PLACE_SEED));
  });

  // The identifier derives DETERMINISTICALLY from the founding op-key, so one root yields one prefix in
  // either mode — that is the continuity anchor working, not a collision. The modes differ in what they can
  // SEAT: a self-stood founding mints exactly one inception, while a contracted one carries whatever chain
  // its operator has already walked, rotations and all. A vessel founding under a ROTATED operator is
  // precisely the case a fresh inception could never express.
  it("the prefix derives from the root either way; only CONTRACTED can seat a chain past inception", async () => {
    const deviceKey = await pubOf(HERM_SEED);
    const carried   = await bundleFor(deviceKey);

    const self = await found({ mode: "self-stood", signerSeed: OPERATOR_SEED, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, deviceKey);
    expect(self.signerDid).toBe(carried.edge.personaRootDid);
    expect(self.personaKelPrefix).toBe(carried.personaKelPrefix);   // one root, one identifier

    // a carried chain of TWO events founds and keeps the same pinned prefix
    const rotated: PersonaKelEvent[] = [
      carried.personaKelChain[0]!,
      { ...carried.personaKelChain[0]!, seq: 1, eventCid: `${carried.personaKelChain[0]!.eventCid}-rot` },
    ];
    const contracted = await found({ mode: "contracted", ...carried, personaKelChain: rotated }, deviceKey);
    expect(contracted.personaKelPrefix).toBe(carried.personaKelPrefix);
  });

  // ── The refusals: a carried bundle must not found somebody else's vessel, or somebody else's hearth ──
  it("REFUSES an edge that delegates to a DIFFERENT device", async () => {
    const otherKey = await pubOf(new Uint8Array(32).fill(33));
    const b = await bundleFor(otherKey);                       // signed for a vessel that is not this one
    await expect(found({ mode: "contracted", ...b }, await pubOf(HERM_SEED)))
      .rejects.toThrow(/names a different device/);
  });

  it("REFUSES an edge that binds a DIFFERENT hearth true-name", async () => {
    const deviceKey = await pubOf(HERM_SEED);
    const b = await bundleFor(deviceKey, "bafySomeOtherHearth");
    await expect(found({ mode: "contracted", ...b }, deviceKey))
      .rejects.toThrow(/different hearth true-name/);
  });

  it("lands the PersonaGroup secret the operator sealed beside the edge — and it opens for this device alone", async () => {
    const deviceKey = await pubOf(HERM_SEED);
    const b = await bundleFor(deviceKey);
    const repo = await openVessel();
    const f = await found({ mode: "contracted", ...b }, deviceKey, repo);
    expect(groupSecretSealOf(f)).toEqual(b.groupSecretSeal);
    const secret = await repo.find<LarDoc>(f.secretUrl as never);
    const rested = JSON.parse(tiddlerText(secret.doc()?.tiddlers?.[groupSecretSealTitle(f.personaGroupId)]) ?? "null");
    expect(rested).toEqual(b.groupSecretSeal);
    expect(groupSecretOpenerFromSeed(HERM_SEED).seal(rested)).toEqual(personaGroupSecret(OPERATOR_SEED, b.personaKelPrefix));
    expect(groupSecretOpenerFromSeed(OPERATOR_SEED).seal(rested)).toBeNull();
  });

  it("REFUSES an enrolment whose secret is sealed to ANOTHER device, or that carries none", async () => {
    const deviceKey = await pubOf(HERM_SEED);
    const b = await bundleFor(deviceKey);
    const elsewhere = await sealGroupSecret({ opSeed: OPERATOR_SEED, prefix: b.personaKelPrefix, deviceVerifyingKey: await pubOf(new Uint8Array(32).fill(33)) });
    await expect(found({ mode: "contracted", ...b, groupSecretSeal: elsewhere }, deviceKey)).rejects.toThrow(/no PersonaGroup secret sealed to this device/);
    await expect(found({ mode: "contracted", ...b, groupSecretSeal: undefined as never }, deviceKey)).rejects.toThrow(/no PersonaGroup secret sealed to this device/);
  });

  it("REFUSES an EMPTY chain, and one whose prefix disagrees with the pin", async () => {
    const deviceKey = await pubOf(HERM_SEED);
    const b = await bundleFor(deviceKey);

    await expect(found({ mode: "contracted", ...b, personaKelChain: [] }, deviceKey))
      .rejects.toThrow(/Binding Gate could not walk/);

    // a chain that walks to a DIFFERENT identifier than the one pinned would leave the gate reaching
    // for a head it can never find — refuse at founding, where it still costs nothing.
    await expect(found({ mode: "contracted", ...b, personaKelPrefix: "prefix-nobody-carries" }, deviceKey))
      .rejects.toThrow(/other than the pinned one/);
  });

  // A CONTRACTED FACE PROVES NOTHING UNTIL ITS OPERATOR'S RECORDS ARRIVE. This vessel holds no root seed, so its founding
  // signs no `@persona` acts; the boot's proof refuses by name (never by stall) and accepts the operator's own signed log.
  it("RED: the founded face's boot proof refuses `no-founding` by name; CONTROL: the operator's signed records, arriving with the edge, prove it", async () => {
    const deviceKey = await pubOf(HERM_SEED);
    const b = await bundleFor(deviceKey);
    const repo = await openVessel();
    const f = await found({ mode: "contracted", ...b }, deviceKey, repo);
    const anchor = mintFaceAnchor({ personaGroup: f.personaGroupId, personaKelPrefix: f.personaKelPrefix, personaRootDid: f.founderEdge.personaRootDid, edge: f.founderEdge, leaseEpoch: 0 });
    const plane = await repo.find<LarDoc>(f.personaUrl as never);
    const proof = (records: unknown[]) => proveFaceFromLog({ records, chain: b.personaKelChain, group: f.personaGroupId, anchor, deviceKey, planes: { persona: f.personaUrl, intents: f.intentsUrl } });
    expect(proof(personaActRecordsOfGroup(plane.doc(), f.personaGroupId))).toEqual({ ok: false, refusal: { why: "no-founding" } });
    const operatorKey = f.founderEdge.personaRootDid.replace(/^0x/, "");
    const log = await signFoundingLog({
      group: f.personaGroupId, personaKelPrefix: f.personaKelPrefix, rootCommitment: faceRootCommitment(f.founderEdge.personaRootDid), epoch: 0,
      planes: { persona: f.personaUrl, intents: f.intentsUrl }, deviceKey, edgeDigest: edgeBodyDigest(f.founderEdge), vesselTag: await testVesselTag(1, f.personaGroupId, deviceKey),
    }, { key: operatorKey, sign: ed25519SignerFromSeed(OPERATOR_SEED) });
    plane.change((d) => { for (const a of log) writePersonaAct(d, a); });
    expect(proof(personaActRecordsOfGroup(plane.doc(), f.personaGroupId)).ok).toBe(true);
  });
});

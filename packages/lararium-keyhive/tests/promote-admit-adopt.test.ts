/**
 * promote-admit-adopt — a joinee adopts the founder's promote board url from the VERIFIED admit bundle, the way it adopts
 * the intents plane: the url reads off the projection of the signed log the bundle carries, never a raw record.
 *
 * SECURITY CLASS (authority input: the bundle's acts). Red: the founder's root pins the board with a `plane` act and the
 * joinee's admit names that url. Controls: a stranger's promote plane act names nothing; a bundle with no promote act
 * names none (the layer stands absent).
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage
 */
import { homeOnRepo } from "./face-home-fixture.js";
import { memoryRepo } from "./memory-repo.js";
import { describe, expect, test } from "vitest";
import { groupSecretOpenerFromSeed } from "@lararium/mesh/persona-group-secret";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { seedDaemonDoc } from "@lararium/mesh/social-seed";
import { signPersonaAct } from "@lararium/mesh/persona-act-board";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { actCid } from "@lararium/mesh/signed-act";
import { PROMOTE_PLANE, promoteBoardDocUrl } from "@lararium/mesh/promote-board";
import { foundTheFace, foundThePlace, runApplyAdmitPayload, runDeviceAdmitEdge } from "../src/index.js";
import { founderAndJoineeActs, frontierFromFoundingSeed } from "./admit-acts.js";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { withMemorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

const key = (seed: Uint8Array) => groupSecretOpenerFromSeed(seed).deviceKey;
const repo = () => memoryRepo();

type Act = { body: { seq: number } };

async function admitWith(extra: (head: { seq: number; cid: string }, group: string, epoch: number, signerSeed: Uint8Array) => Promise<unknown[]>, pinned?: (group: string) => Record<string, string>) {
  const founderRepo = repo();
  const founderSeed = new Uint8Array(32).fill(61), signerSeed = new Uint8Array(32).fill(62);
  const atomSeed = new Uint8Array(32).fill(63), joineeAtom = new Uint8Array(32).fill(64);
  const founder = await withMemorySecretHome(await foundThePlace({ repo: founderRepo }), founderRepo);
  const face = await foundTheFace({ lightHome: homeOnRepo(founderRepo), vesselTag: testVesselTagDoor(1),
    repo: founderRepo, daemonHandle: founder.daemonHandle, secretHandle: founder.secretHandle, placeVerifyingKey: key(founderSeed), vesselDisplayName: "founder",
    binding: { mode: "self-stood", signerSeed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: "hearth", nexusPubkey: key(founderSeed), atomSeed,
  });
  const board = await materializeSharedLarDoc(founderRepo, personaKelBoardDocUrl(key(founderSeed)), "board:persona-kel");
  const chain = personaKelChainForPrefix(board.doc(), face.personaKelPrefix)!;
  const base = await founderAndJoineeActs({ face, signerSeed, founderAtomSeed: atomSeed, joineeKey: key(joineeAtom), chain, ...(pinned ? { extraPlanes: pinned(face.personaGroupId) } : {}) }) as Act[];
  const last = base.reduce((m, a) => (a.body.seq > m.body.seq ? a : m));
  const personaActs = [...base, ...await extra({ seq: last.body.seq, cid: actCid(last.body as never) }, face.personaGroupId, chain[chain.length - 1]!.seq, signerSeed)];
  const payload = await runDeviceAdmitEdge({
    signerSeed, joineeVerifyingKey: key(joineeAtom), personaKelPrefix: face.personaKelPrefix, personaKelChain: chain, personaActs,
    edgeFrontier: await frontierFromFoundingSeed(signerSeed), hearthTrueName: "hearth", personaGroupId: face.personaGroupId,
    meshCabalDocIdHex: face.meshCabalDocIdHex, syncUrl: null, hearthDaemonUrl: founder.daemonUrl, personaUrl: face.personaUrl,
  });
  const joineeRepo = repo();
  const applied = await runApplyAdmitPayload({ lightHome: homeOnRepo(joineeRepo), repo: joineeRepo, daemonHandle: await seedDaemonDoc(joineeRepo), secretHandle: await seedDaemonDoc(joineeRepo), atomSeed: joineeAtom, vesselDisplayName: "joinee", payload, nexusPubkey: key(founderSeed) });
  return { ...applied, group: face.personaGroupId };
}

const promoteAct = async (head: { seq: number; cid: string }, group: string, epoch: number, seed: Uint8Array) =>
  signPersonaAct(head, { group, act: "plane", epoch, fields: { plane: PROMOTE_PLANE, url: promoteBoardDocUrl(group) } },
    { key: await ed25519VerifyingKeyFromSeed(seed), sign: ed25519SignerFromSeed(seed) });

describe("a joinee adopts the founder's promote board from the verified admit bundle", () => {
  test("RED: the root's promote plane pinned inside the founding span rides the bundle and the admit names the founder's url", async () => {
    const applied = await admitWith(async () => [], (group) => ({ [PROMOTE_PLANE]: promoteBoardDocUrl(group) }));
    expect(applied.promoteUrl).toBe(promoteBoardDocUrl(applied.group));
  });

  test("CONTROL: the root's promote plane act made AFTER the founding span (a late first pin) names nothing", async () => {
    const applied = await admitWith(async (head, group, epoch, signerSeed) => [await promoteAct(head, group, epoch, signerSeed)]);
    expect(applied.promoteUrl).toBeNull();
  });

  test("CONTROL: a stranger's promote plane act names no board", async () => {
    const applied = await admitWith(async (head, group, epoch) => [await promoteAct(head, group, epoch, new Uint8Array(32).fill(99))]);
    expect(applied.promoteUrl).toBeNull();
  });

  test("CONTROL: a bundle with no promote act names none, and the admit stands", async () => {
    const applied = await admitWith(async () => []);
    expect(applied.promoteUrl).toBeNull();
    expect(applied.intentsUrl).toBeTruthy();
  });
});

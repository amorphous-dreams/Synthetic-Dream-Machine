/**
 * host-command.test.ts — the hearth's three hosting doors, end to end on a temp LAR_ROOT: a real vessel
 * identity, real persona roots held beneath faces with their seat keys seated in a real charter, a real Automerge board on disk.
 *
 * Proven:
 *   · `runHostRoll` signs the hosting act with the face's per-Nexus leaf, keeps the state, and LANDS the act on
 *     this hearth's hosting doc in the Nexus — the doc a walker reads — and never on the carriage board; a second
 *     roll chains from the first;
 *   · RED: with a running vessel's Repo handed in, the act lands on THAT replica at once, the replica its walkers
 *     sync — no second Repo, no restart; CONTROL: with none, the door opens the store itself and the act is on
 *     disk for the next opener;
 *   · `runHostInvite` mints a `host-invite` token at the current epoch: the carried string decodes, names this
 *     vessel's gate key and the Nexus, and REDEEMS through the vessel's own sorter, after which `runHostState`
 *     counts one redemption;
 *   · REFUSALS write nothing: no charter, a Nexus this hearth does not carry, an invite before any roll.
 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { HOSTING_ACT_DOMAIN } from "@lararium/mesh/domains";
import { writeHostingAct, mintHostingAct } from "@lararium/mesh/hosting";
import { afterEach, describe, expect } from "vitest";
import { seatedCustody } from "../src/custody-seat.js";
import { holdSealsUntilBothArrive } from "./custody-seat-fixture.js";
import { rmSync, existsSync } from "node:fs";
import * as ed from "@noble/ed25519";
import { hex } from "@lararium/mesh/crypto";
import { carriageDocUrl, hostingDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { hostingActsFromBoard, hostingActCid, decodeInvite, tokenVerifiesAt, redeemClaim, claimDigest } from "@lararium/mesh/hosting";
import { type NexusDoc } from "@lararium/mesh/nexus-seal-seed";
import { restEvery, restingRepo } from "./resting-repo.js";
import { generateOrLoadVesselIdentity, loadVesselVerifyingKey } from "../src/node-vessel-identity.js";
import { landTestRoot } from "./support/test-face-root.js";
import { larDataDir, larSealHome } from "../src/vessel-paths.js";
import { writeNexusDoc } from "../src/nexus-doc.js";
import { heldNexusLeaves, mintNexusLeaf, mintFaceNexusLeaf, nexusLeafFor } from "../src/nexus-leaf.js";
import { runHostRoll, runHostInvite, runHostState, landEveryHostingAct, HostRefusal } from "../src/commands/host.js";
import { holdStore as ownedStore } from "./direct-store.js";
import { runSealedAct, type SealedActContext } from "../src/sealed-acts.js";
import { readHostingState, rollHosting, liveEpochs, spendToken } from "../src/hosting-store.js";
import { hostingDirPath } from "../src/hosting-face.js";
import { direct } from "./direct-store.js";
import { FaceNotNamed } from "../src/face-selector.js";
import { heldCharter } from "../../lararium-mesh/tests/charter-fixture.js";
import { seatChairs } from "./seat-fixture.js";
import { it } from "./support/scratch-fixture.js";

// The seal home the vessel's own resolver names: the custody door's host acts read the charter there.
const sealHome = (): string => larSealHome();

afterEach(async () => {
  // Every Repo this suite opened rests (its adapter closed) before the directory leaves: no save of theirs can land after.
  await restEvery();
});

/** Seat a charter whose founding kahu are this vessel's held seat keys — so the vessel carries it. */
async function seatOwnCharter(): Promise<{ aid: string; doc: NexusDoc }> {
  await generateOrLoadVesselIdentity({ placeFoundingCard: { readBack: async () => {} } });
  await Promise.all([0, 1, 2].map((i) => landTestRoot(i)));
  const keys = (await seatChairs([0, 1, 2])).keys;
  const doc: NexusDoc = heldCharter({ keys, threshold: 2 }).doc({ labels: keys.map((_, i) => `Kahu ${i}`) });
  writeNexusDoc(sealHome(), doc);
  return { aid: doc.sealEpochCid!, doc };
}
/** The vessel holds three faces: every act names the one that hosts, as `--face N` does. h0 hosts unless a test names another. */
const HOST = 0;

/** The hosting acts a doc carries, read by a fresh opener of the vessel's store. */
async function docActs(url: Parameters<typeof materializeSharedLarDoc>[1]): Promise<ReturnType<typeof hostingActsFromBoard>> {
  const repo = await restingRepo(larDataDir());
  try { return hostingActsFromBoard((await materializeSharedLarDoc(repo, url, "hosting")).doc()); }
  finally { await repo.rest(); }
}

describe("lares host — roll, invite, state", () => {
  it("CONTROL: a single host rolls cleanly — the act lands on this hearth's hosting doc, never the carriage board; a second roll chains from the first", async () => {
    const { aid } = await seatOwnCharter();
    const doc = hostingDocUrl(aid, await loadVesselVerifyingKey());
    const first = await direct(runHostRoll)({ sealHome: sealHome(), face: HOST });
    expect(first).toMatchObject({ nexusAid: aid, previous: null, docUrl: doc });
    const leaf = (await heldNexusLeaves(aid))[0]!;
    expect(first.act.hearthLeaf).toBe(leaf.verifyingKey);
    expect((await docActs(doc)).map(hostingActCid)).toEqual([first.epoch]);
    expect(await docActs(carriageDocUrl(aid))).toEqual([]);
    const second = await direct(runHostRoll)({ sealHome: sealHome(), face: HOST, cap: 2 });
    expect(second.act.prev).toBe(first.epoch);
    expect(second.cap).toBe(2);
    expect((await docActs(doc)).map(hostingActCid).sort()).toEqual([first.epoch, second.epoch].sort());
  });

  it("RED: the act served inside a running vessel lands on its live replica at once and tells the refold; CONTROL: a command's own act lands it on disk", async () => {
    const { aid } = await seatOwnCharter();
    const doc = hostingDocUrl(aid, await loadVesselVerifyingKey());
    // The running vessel holds its store and already carries its hosting doc in its replica.
    const live = await restingRepo(larDataDir());
    const told: string[] = [];
    const beside = (hosting: SealedActContext["hosting"]): SealedActContext => ({ kelHead: null, island: null, personaSelves: null, walk: null, hosting, backup: null });
    try {
      const held = await materializeSharedLarDoc(live, doc, "hosting");
      const rolled = await runSealedAct("host.roll", { face: HOST }, beside({ withRepo: (act) => act(live), rolled: async (nexusAid) => { told.push(nexusAid); } }));
      expect(hostingActsFromBoard(held.doc()).map(hostingActCid)).toEqual([rolled["epoch"]]);
      expect(told).toEqual([aid]);
      // The state and the invite answer off the sealed records through the same door.
      expect(await runSealedAct("host.state", {}, beside(null))).toEqual({ nexuses: [expect.objectContaining({ nexusAid: aid, epoch: rolled["epoch"], redeemed: 0 })] });
      const minted = await runSealedAct("host.invite", { relay: "ws://hearth:8080/ws" }, beside(null));
      expect(decodeInvite(String(minted["invite"]))).toMatchObject({ nexusAid: aid, relay: "ws://hearth:8080/ws" });
    } finally { await live.rest(); }
    // No store lent: the roll refuses before any record moves. A hosting door's own refusal crosses with its words.
    const reason = async (act: Promise<unknown>): Promise<string> => act.then(() => "ran", (e: { reason?: string; message?: string }) => `${e.reason}: ${e.message}`);
    expect(await reason(runSealedAct("host.roll", { face: HOST }, beside(null)))).toMatch(/^act-refused: no store stands here/);
    expect(await reason(runSealedAct("host.roll", { face: HOST, nexusAid: "nexus-" + "b".repeat(64) }, beside({ withRepo: (act) => ownedStore(larDataDir(), act), rolled: async () => {} })))).toMatch(/^act-refused: .*does not carry/);
    expect(await reason(runSealedAct("host.roll", { face: HOST, storageDir: "/elsewhere" }, beside(null)))).toMatch(/^bad-args/);   // no frame names a directory
    // CONTROL: no vessel stands — the command's own act holds the store for the roll, and the next opener reads both acts.
    const ran = await runSealedAct("host.roll", { face: HOST }, beside({ withRepo: (act) => ownedStore(larDataDir(), act), rolled: async () => {} }));
    expect((await docActs(doc)).map(hostingActCid)).toContain(ran["epoch"]);
    expect(ran["previous"]).toBe((await docActs(doc)).map(hostingActCid).find((cid) => cid !== ran["epoch"]));
  });

  it("RED: a roll that sealed its state and stopped before its act reached the doc lands that act at the next roll, and at a stand", async () => {
    const { aid } = await seatOwnCharter();
    const doc = hostingDocUrl(aid, await loadVesselVerifyingKey());
    const leaf = (await mintFaceNexusLeaf(aid, HOST))!;
    // The state record commits; the process stops before the hosting doc carries the act. Twice over: the state
    // then holds a previous act and a current one, and the doc carries neither.
    const first = await rollHosting({ nexusAid: aid, leafSeed: leaf.seed, face: HOST });
    const stranded = await rollHosting({ nexusAid: aid, leafSeed: leaf.seed, face: HOST });
    expect(await docActs(doc)).toEqual([]);
    // A sovereign composition lands what the sealed state holds as it stands; a second pass lands nothing.
    expect(await direct(landEveryHostingAct)({})).toBe(2);
    expect((await docActs(doc)).map(hostingActCid).sort()).toEqual([first.act, stranded.act].map(hostingActCid).sort());
    expect(await direct(landEveryHostingAct)({})).toBe(0);
    // Stranded again, one epoch on: the next roll lands the stranded act first and chains from it.
    const strandedAgain = await rollHosting({ nexusAid: aid, leafSeed: leaf.seed, face: HOST });
    expect((await docActs(doc)).map(hostingActCid)).not.toContain(hostingActCid(strandedAgain.act));
    const next = await direct(runHostRoll)({ face: HOST });
    expect(next.previous).toBe(hostingActCid(strandedAgain.act));
    expect((await docActs(doc)).map(hostingActCid).sort()).toEqual([first.act, stranded.act, strandedAgain.act, next.act].map(hostingActCid).sort());
    // Two rolls on one store that read ONE state: the roll that seals second met a state the first moved, and
    // refuses as the door's own refusal. The handshake holds the overlap (neither seals until both have read); on a
    // slow machine two rolls merely started together may run one after the other, and the second then lawfully
    // stands as the next roll.
    const gate = holdSealsUntilBothArrive(seatedCustody()!, /state\.json$/);
    let together: PromiseSettledResult<Awaited<ReturnType<typeof runHostRoll>>>[];
    try { together = await ownedStore(larDataDir(), (repo) => Promise.allSettled([runHostRoll({ sealHome: sealHome(), face: HOST, repo }), runHostRoll({ sealHome: sealHome(), face: HOST, repo })])); }
    finally { gate.release(); }
    expect(together.map((o) => o.status).sort()).toEqual(["fulfilled", "rejected"]);
    const overtaken = together.find((o): o is PromiseRejectedResult => o.status === "rejected")!;
    expect(overtaken.reason).toBeInstanceOf(HostRefusal);
    expect(String(overtaken.reason.message)).toMatch(/moved under this roll/);
  });

  it("an invite the hearth mints counts once its token is spent at the store (the walker route ships shut)", async () => {
    const { aid } = await seatOwnCharter();
    await direct(runHostRoll)({ sealHome: sealHome(), face: HOST });
    const { invite, epoch } = await runHostInvite({ sealHome: sealHome(), relay: "ws://hearth:8080/ws" });
    const carried = decodeInvite(invite)!;
    expect(carried).toMatchObject({ nexusAid: aid, gatePubKey: await loadVesselVerifyingKey(), relay: "ws://hearth:8080/ws" });
    expect(carried.token.purpose).toBe("host-invite");
    const leaf = (await heldNexusLeaves(aid))[0]!;
    const live = liveEpochs((await readHostingState(aid))!, leaf.seed)!;
    expect(live.current.cid).toBe(epoch);
    expect(tokenVerifiesAt(live.current, carried.token)).toBe(true);

    // A newcomer's redemption burns the token's nonce at the store. The walker ROUTE that carried it to the store ships
    // SHUT (the shut-routes house ruling, stable-founding-road #/rulings: the gate sorts a claim as no walker); the store's own count is what stays true.
    const guestSeed = new Uint8Array(32).fill(7);
    const guestLeaf = hex(await ed.getPublicKeyAsync(guestSeed));
    const claim = redeemClaim(guestSeed, carried.token.n);
    expect(await spendToken({ nexusAid: aid, epochCid: epoch, n: carried.token.n, claimDigest: claimDigest(claim, guestLeaf) })).toBe("fresh");
    // The same claim again is the same burn; a different claim on the burned nonce is a different one.
    expect(await spendToken({ nexusAid: aid, epochCid: epoch, n: carried.token.n, claimDigest: claimDigest(claim, guestLeaf) })).toBe("retry");
    expect(await runHostState({ sealHome: sealHome() })).toEqual([{
      nexusAid: aid, epoch, previousEpoch: null, cap: 3, redeemed: 1, redeemedPrevious: 0,
    }]);
  });

  it("RED: the NAMED face hosts, never the roster's first: h1 named, the act signs as h1's leaf", async () => {
    const { aid } = await seatOwnCharter();
    const rolled = await direct(runHostRoll)({ sealHome: sealHome(), face: 1 });
    expect(rolled.act.hearthLeaf).toBe((await nexusLeafFor(1, aid))!.verifyingKey);
    expect(rolled.act.hearthLeaf).not.toBe((await mintNexusLeaf(0, aid)).verifyingKey);
  });

  it("RED: a roll that names no face on a vessel of several hosts no one — it refuses by name and writes nothing", async () => {
    const { aid } = await seatOwnCharter();
    await expect(direct(runHostRoll)({ sealHome: sealHome() })).rejects.toBeInstanceOf(FaceNotNamed);
    expect(existsSync((hostingDirPath(0, aid)!))).toBe(false);
  });

  it("★ a FORGED act naming this face blocks nothing: only an act the face's own leaf signed counts as hosting elsewhere ★", async () => {
    const { aid } = await seatOwnCharter();
    const url = hostingDocUrl(aid, await loadVesselVerifyingKey());
    const leaf = (await mintFaceNexusLeaf(aid, HOST))!.verifyingKey;
    // A board writer plants a well-shaped act under this face's leaf, with a signature nobody made.
    const forged = { kind: HOSTING_ACT_DOMAIN, nexusAid: aid, hearthLeaf: leaf, prev: null, oprfPub: "e2f2ae0a6abc4e71a884a961c500515f58e30b6aa582dd8db6a65945e08d2d76", cap: 3, sig: "00".repeat(64) };
    const repo = await restingRepo(larDataDir());
    try {
      const handle = await materializeSharedLarDoc(repo, url, "hosting");
      handle.change((d) => writeHostingAct(d, forged as never));
      await repo.flush();
      expect(hostingActsFromBoard(handle.doc(), leaf).length, "KNOWN POSITIVE: the planted act reads by shape").toBe(1);
    } finally { await repo.rest(); }
    const rolled = await direct(runHostRoll)({ sealHome: sealHome(), face: HOST });
    expect(rolled.act.hearthLeaf).toBe(leaf);
  });

  it("an act this leaf signed for ANOTHER Nexus, copied onto this doc, blocks nothing", async () => {
    const { aid } = await seatOwnCharter();
    const url = hostingDocUrl(aid, await loadVesselVerifyingKey());
    const held = (await mintFaceNexusLeaf(aid, HOST))!;
    // A genuine act, signed by this very leaf, naming another Nexus: the signature verifies and the Nexus does not match.
    const elsewhere = await mintHostingAct({ leafSeed: held.seed, nexusAid: `nexus-${"e7".repeat(32)}`, prev: null, cap: 3 });
    const repo = await restingRepo(larDataDir());
    try {
      const handle = await materializeSharedLarDoc(repo, url, "hosting");
      handle.change((d) => writeHostingAct(d, elsewhere.act));
      await repo.flush();
      expect(hostingActsFromBoard(handle.doc(), held.verifyingKey).length, "KNOWN POSITIVE: the copied act reads by shape and by leaf").toBe(1);
    } finally { await repo.rest(); }
    const rolled = await direct(runHostRoll)({ sealHome: sealHome(), face: HOST });
    expect(rolled.act.nexusAid).toBe(aid);
  });

  it("RED: an act this face signed on the hosting doc that no local state holds refuses the first roll, writing nothing", async () => {
    const { aid } = await seatOwnCharter();
    const doc = hostingDocUrl(aid, await loadVesselVerifyingKey());
    const first = await direct(runHostRoll)({ sealHome: sealHome(), face: HOST });
    // The local hosting state is gone — as on a second store hosting under the same face — while the doc keeps the act.
    rmSync((hostingDirPath(0, aid)!), { recursive: true, force: true });
    await expect(direct(runHostRoll)({ sealHome: sealHome(), face: HOST })).rejects.toThrow(/already hosts in this Nexus from another store/);
    expect(existsSync((hostingDirPath(0, aid)!))).toBe(false);
    expect((await docActs(doc)).map(hostingActCid)).toEqual([first.epoch]);
  });

  it("REFUSALS write nothing: no charter, an uncarried Nexus, an invite before any roll", async () => {
    await generateOrLoadVesselIdentity({ placeFoundingCard: { readBack: async () => {} } });
    await expect(direct(runHostRoll)({ sealHome: sealHome(), face: HOST })).rejects.toBeInstanceOf(HostRefusal);
    const { aid } = await seatOwnCharter();
    await expect(direct(runHostRoll)({ sealHome: sealHome(), face: HOST, nexusAid: "nexus-" + "b".repeat(64) })).rejects.toThrow(/does not carry/);
    await expect(runHostInvite({ sealHome: sealHome() })).rejects.toThrow(/hosts no one here yet/);
    expect(existsSync((hostingDirPath(0, aid)!))).toBe(false);
  });
});

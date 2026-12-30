/**
 * nexus-contract-two-vault — an admit or revoke of a two-founder Nexus crosses its two vaults as a PARTIAL, judged
 * before every signature, and lands on each vault's own board once both seats signed. Each vault stands under its
 * own scratch root, custody and Repo; the joint Nexus founds through the cofound door, and every file crosses as
 * JSON text.
 *
 *   V1  THE SELF-CONTRACT: A opens an admit of its own per-Nexus leaf (A's seat signs, A's leaf consents); B judges it
 *       `ready`, cosigns with B's seat and lands it (`complete`); A lands the completed partial too. Both boards read
 *       A's leaf a member, and neither vault ever held the other's seat.
 *   V2  RED: nothing signs or lands on a partial the judge refuses: the same act again (`replay`), a revoke A opened
 *       before its own board held the admit (`stale`), a partial under another Nexus, a torn file, a partial its own
 *       vault cannot advance, and an uncarry; the board B holds keeps its count through every refusal.
 *   V3  RED: the board moves while B's seat signs (a handshake inside the signer lands another act for the same
 *       nym first): the act B just cosigned reads stale at the write, and nothing lands.
 *   V6  RED: the board moves while A's seat signs an open (the handshake lands the completed admit first): the
 *       revoke A signed reads stale on A's own judge, and no partial leaves.
 *   V4  RED: an admit whose supplied contract-in does not verify refuses before any seat signs.
 *   V5  The store door's records carry the same act (the path `lares nexus contract out=true` and `--partial` take), and
 *       a refusal answers under the record's own name.
 *   V7  THE JOINER'S SEAT: the card behind a contract-in crosses with the partial, and the vault whose gate the admit names
 *       seats it. The other vault lands the same act and seats nobody, since the joiner never dials its gate. The register's
 *       own seat stands stubbed here: `nexus-home.test.ts` proves it.
 * A 2-of-3 control and the whole-quorum and no-seat open refusals wait on a fixture that seats such a roster beside
 * a joint Nexus (train N step 5's add-a-chair roll); the cofound door founds two of two.
 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { afterEach, describe, expect, test, vi } from "vitest";

/** A handshake inside every seat signature: a vector may run one step before the next signature completes. */
const signing = vi.hoisted(() => ({ calls: 0, before: null as null | (() => Promise<void>) }));
vi.mock("../src/seat-key-store.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/seat-key-store.js")>();
  return {
    ...real,
    signAsSeat: async (key: string, image: Uint8Array): Promise<Uint8Array> => {
      signing.calls += 1;
      const before = signing.before;
      signing.before = null;
      if (before) await before();
      return real.signAsSeat(key, image);
    },
  };
});
const seated = vi.hoisted(() => ({ asks: [] as string[][] }));
vi.mock("../src/nexus-seats.js", async (importOriginal) => ({
  ...await importOriginal<typeof import("../src/nexus-seats.js")>(),
  seatJoiner: async (_repo: unknown, ...ask: string[]): Promise<string> => { seated.asks.push(ask); return "the keeper's answer"; },
}));
import { hex, cidV1Sha256 } from "@lararium/mesh/crypto";
import { admitCarriageCommit, foldCarriageDetails, holdsCarriage } from "@lararium/mesh/carriage-registry";
import { mintColdKey } from "@lararium/mesh/cold-key-card";
import { seatFingerprint, foundingRoster } from "@lararium/mesh/nexus-seal-seed";
import { carriageEntriesFromBoard } from "@lararium/mesh/carriage-board";
import { carriageDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { KAPAE_ANTIGEN_DOMAIN } from "@lararium/mesh/domains";
import { antigenActCid, type KapaeAntigenEntry } from "@lararium/mesh/kapae-antigen";
import { nexusActPartial } from "@lararium/mesh/nexus-partial";
import { type CofoundOffer } from "@lararium/mesh/cofound";
import { charterHomeFor } from "../src/carried-set.js";
import { NexusContractError, runNexusContractOpen, runNexusContractPartial } from "../src/commands/nexus-contract.js";
import { runNexusAcceptCarriage } from "../src/commands/nexus-contract.js";
import { contractInText, signsForCircle } from "@lararium/keyhive/nexus-papers";
import { nexusCardText } from "@lararium/keyhive/nexus-home";
import { takeAdmitBundle } from "../src/admit-bundle.js";
import { hearthSovereignPin } from "../src/hearth-sovereign-pin.js";
import { readNexusDoc } from "../src/nexus-doc.js";
import { generateOrLoadVesselIdentity, loadVesselVerifyingKey } from "../src/node-vessel-identity.js";
import { landTestRoot } from "./support/test-face-root.js";
import { mintNexusLeaf } from "../src/nexus-leaf.js";
import { nodeNexusIsland } from "../src/nexus-standing.js";
import { runSealedAct, type SealedActContext } from "../src/sealed-acts.js";
import { storeDoorReactors } from "../src/store-door-verbs.js";
import { heldSeatKey } from "../src/seat-key-store.js";
import { larDataDir, larSealHome } from "../src/vessel-paths.js";
import { seatScratchCustody, type SeatedScratchCustody } from "./custody-seat-fixture.js";
import { restEvery, restingRepo, type RestingRepo } from "./resting-repo.js";

const ctx: SealedActContext = { kelHead: null, island: null, personaSelves: null, walk: null, hosting: null, backup: null };
const drops: SeatedScratchCustody[] = [];
afterEach(async () => {
  await restEvery();
  for (const c of drops.splice(0).reverse()) await c.drop();
});

const cidOf = (text: string): string => cidV1Sha256(new TextEncoder().encode(text));
const MANIFEST = { image: `sha256:${"ab".repeat(32)}`, genesis: cidOf("genesis"), engine: cidOf("engine") };
const LAW = "lar:///ha.ka.ba/lararium/mesh/kahu#/seed-and-nexus";
const courier = <T>(v: T): Record<string, unknown> => JSON.parse(JSON.stringify(v)) as Record<string, unknown>;
const act = (name: string, args: Record<string, unknown>) => runSealedAct(name, args, ctx);
const nextDigest = async (): Promise<string> => { const k = await mintColdKey(); k.seed.fill(0); return k.digest; };

interface Vault { readonly c: SeatedScratchCustody; readonly repo: RestingRepo }
async function vault(label: string): Promise<Vault> {
  const c = await seatScratchCustody(label);
  drops.push(c);
  await generateOrLoadVesselIdentity({ placeFoundingCard: { readBack: async () => {} } });
  await landTestRoot(0);
  return { c, repo: await restingRepo(larDataDir()) };
}
const at = (v: Vault): void => { process.env["LAR_ROOT"] = v.c.root; };

/** Found one joint Nexus across A and B through the cofound door; answers its AID and both seats. */
async function jointNexus(A: Vault, B: Vault): Promise<{ aid: string; aSeat: string; bSeat: string }> {
  at(A);
  const opened = await act("cofound.open", { face: 0, next: await nextDigest(), charterLaw: LAW, manifest: MANIFEST }) as { offer: CofoundOffer };
  at(B);
  const joined = await act("cofound.join", { face: 0, offer: courier(opened.offer), heard: seatFingerprint(opened.offer.seat), next: await nextDigest() }) as { join: { seat: string } };
  at(A);
  const sealed = await act("cofound.seal", { join: courier(joined.join), heard: seatFingerprint(joined.join.seat) }) as { inception: unknown; charter: { aid: string } };
  at(B);
  await act("cofound.accept", { inception: courier(sealed.inception) });
  return { aid: sealed.charter.aid, aSeat: opened.offer.seat, bSeat: joined.join.seat };
}

/** Whether `nym` stands a member on this vault's own board for the joint Nexus. */
async function memberHere(v: Vault, aid: string, nym: string): Promise<boolean> {
  at(v);
  const home = charterHomeFor(larSealHome(), aid)!;
  const roster = foundingRoster(readNexusDoc(home));
  const handle = await materializeSharedLarDoc(v.repo, carriageDocUrl(nodeNexusIsland({ ownVesselKey: await loadVesselVerifyingKey(), sealHome: home })), "board:carriage-contracts");
  return holdsCarriage(nym, (await foldCarriageDetails(carriageEntriesFromBoard(handle.doc()), roster)).members);
}

/** How many entries this vault's own board holds for the joint Nexus. */
async function boardCount(v: Vault, aid: string): Promise<number> {
  at(v);
  const home = charterHomeFor(larSealHome(), aid)!;
  const handle = await materializeSharedLarDoc(v.repo, carriageDocUrl(nodeNexusIsland({ ownVesselKey: await loadVesselVerifyingKey(), sealHome: home })), "board:carriage-contracts");
  return carriageEntriesFromBoard(handle.doc()).length;
}

const refusal = async (run: Promise<unknown>): Promise<string> =>
  run.then(() => "ran", (e: unknown) => (e instanceof NexusContractError ? e.message : `${(e as Error).constructor.name}: ${(e as Error).message}`));

describe("a two-founder Nexus contracts across its two vaults", () => {
  test("V1 — A's self-contract: A opens, B judges and cosigns and lands, A lands the completed act", async () => {
    const A = await vault("two-a"), B = await vault("two-b");
    const { aid, aSeat, bSeat } = await jointNexus(A, B);
    at(A);
    expect(heldSeatKey(bSeat)).toBeNull();
    const leaf = await mintNexusLeaf(0, aid);
    const opened = await runNexusContractOpen({ action: "admit", nym: leaf.verifyingKey, sealHome: larSealHome(), repo: A.repo, aid });
    expect(opened.verdict).toBe("ready");
    expect(opened.signed).toEqual([aSeat]);
    // The admit's quorum signs a commitment to the opening hearth's FULL sovereign sync pin at this Nexus and canon list
    // (face-proof#/the-gate-exchange, step 5); the opening crosses with the partial, never onto a board.
    const opening = opened.partial.act.family === "admit" ? opened.partial.act.opening : undefined;
    const aPin = opening!.carriage.gatePin;
    const aGate = aPin.signingKey;
    expect(aPin).toEqual(hearthSovereignPin(aid));
    expect([aPin.tier, aPin.route, aPin.nexus]).toEqual(["sovereign", "/ws", hex(new TextEncoder().encode(aid))]);
    expect(opened.partial.act.family === "admit" && opened.partial.act.entry.carriageCommit).toBe(admitCarriageCommit(opening!));
    expect(opened.landed).toBeNull();
    expect(await memberHere(A, aid, leaf.verifyingKey)).toBe(false);

    at(B);
    expect(heldSeatKey(aSeat)).toBeNull();
    const cosigned = await runNexusContractPartial({ partial: courier(opened.partial), sealHome: larSealHome(), repo: B.repo });
    expect(cosigned.verdict).toBe("complete");
    expect(cosigned.signed).toEqual([aSeat, bSeat].sort());
    expect(cosigned.landed?.memberHeld).toBe(true);
    expect(cosigned.landed?.contractIn).toBe("supplied");
    // B lands A's act, so B's bundle names the pin the admit signed, never B's own gate key.
    const bGate = hearthSovereignPin(aid).signingKey;
    expect(bGate).not.toBe(aGate);
    expect(cosigned.landed?.bundle?.gatePubKey).toBe(aGate);

    at(A);
    const landed = await runNexusContractPartial({ partial: courier(cosigned.partial), sealHome: larSealHome(), repo: A.repo });
    expect(landed.verdict).toBe("complete");
    expect(landed.landed?.evidenceCid).toBe(cosigned.landed?.evidenceCid);
    expect(await memberHere(A, aid, leaf.verifyingKey)).toBe(true);
    expect(await memberHere(B, aid, leaf.verifyingKey)).toBe(true);

    // The bundle B landed takes on A, and hands out the canon list the quorum signed.
    at(A);
    const taken = await takeAdmitBundle({ sealHome: larSealHome(), raw: JSON.stringify(cosigned.landed!.bundle) });
    expect(taken.gatePubKey).toBe(aGate);
    expect(taken.canon).toEqual(opening?.carriage.canon);
  });

  test("V2 — nothing signs or lands where the judge refuses", async () => {
    const A = await vault("two-ra"), B = await vault("two-rb");
    const { aid } = await jointNexus(A, B);
    at(A);
    const leaf = await mintNexusLeaf(0, aid);
    const opened = await runNexusContractOpen({ action: "admit", nym: leaf.verifyingKey, sealHome: larSealHome(), repo: A.repo, aid });
    // A holds one seat of two: its own partial waits on B's, and A's door says so rather than signing twice.
    expect(await refusal(runNexusContractPartial({ partial: courier(opened.partial), sealHome: larSealHome(), repo: A.repo }))).toMatch(/waits on a seat this vessel does not hold/);
    // A revoke A opens now cites A's board, where the admit has not landed.
    const revoke = await runNexusContractOpen({ action: "revoke", nym: leaf.verifyingKey, sealHome: larSealHome(), repo: A.repo, aid });

    at(B);
    const cosigned = await runNexusContractPartial({ partial: courier(opened.partial), sealHome: larSealHome(), repo: B.repo });
    expect(cosigned.verdict).toBe("complete");
    const held = await boardCount(B, aid);
    at(B);
    // The same act again reads replay on B, and nothing signs.
    expect(await refusal(runNexusContractPartial({ partial: courier(opened.partial), sealHome: larSealHome(), repo: B.repo }))).toMatch(/reads replay/);
    expect(await refusal(runNexusContractPartial({ partial: courier(cosigned.partial), sealHome: larSealHome(), repo: B.repo }))).toMatch(/reads replay/);
    // The revoke A opened before its board held the admit names a line B's board moved past: stale, and the member stands.
    expect(await refusal(runNexusContractPartial({ partial: courier(revoke.partial), sealHome: larSealHome(), repo: B.repo }))).toMatch(/reads stale/);
    expect(await memberHere(B, aid, leaf.verifyingKey)).toBe(true);
    // A partial under a Nexus B never carried refuses before any read of a board.
    const foreign = { ...courier(opened.partial), aid: `nexus-${"cd".repeat(32)}` };
    expect(await refusal(runNexusContractPartial({ partial: foreign, sealHome: larSealHome(), repo: B.repo }))).toMatch(/holds no charter/);
    // A torn file reads as no partial.
    expect(await refusal(runNexusContractPartial({ partial: { ...courier(opened.partial), extra: 1 }, sealHome: larSealHome(), repo: B.repo }))).toMatch(/reads as no admit, revoke or carry partial/);
    // A kapae partial reads well at its own family, and the contract door still takes it as no admit or revoke.
    const ban = { kind: KAPAE_ANTIGEN_DOMAIN, nym: leaf.verifyingKey, action: "kapae", actCid: "", parents: [], sealEpochCid: opened.partial.act.family === "admit" ? opened.partial.act.entry.sealEpochCid : "",
      signatures: [{ signer: "ab".repeat(32), sig: "cd".repeat(64) }] } as KapaeAntigenEntry;
    const kapae = nexusActPartial(aid, { family: "kapae", entry: { ...ban, actCid: antigenActCid(ban) } });
    expect(await refusal(runNexusContractPartial({ partial: courier(kapae), sealHome: larSealHome(), repo: B.repo }))).toMatch(/reads as no admit, revoke or carry partial/);
    // An uncarry crosses no vaults as a partial (a carry does, with its claim: `nexus-carry-two-vault`).
    expect(await refusal(runNexusContractOpen({ action: "uncarry", nym: leaf.verifyingKey, sealHome: larSealHome(), repo: B.repo, aid }))).toMatch(/crosses no vaults/);
    expect(await boardCount(B, aid)).toBe(held);
  });

  test("V3 — a board that moves while B's seat signs takes no stale act", async () => {
    const A = await vault("two-ma"), B = await vault("two-mb");
    const { aid } = await jointNexus(A, B);
    at(A);
    const leaf = await mintNexusLeaf(0, aid);
    // Both acts cite A's empty line for the nym.
    const admit = await runNexusContractOpen({ action: "admit", nym: leaf.verifyingKey, sealHome: larSealHome(), repo: A.repo, aid });
    const revoke = await runNexusContractOpen({ action: "revoke", nym: leaf.verifyingKey, sealHome: larSealHome(), repo: A.repo, aid });
    at(B);
    // CONTROL: the revoke reads ready on B's board as it stands before the handshake.
    // HANDSHAKE: B's seat signs the revoke only after the admit lands on B's board.
    signing.before = async () => {
      const first = await runNexusContractPartial({ partial: courier(admit.partial), sealHome: larSealHome(), repo: B.repo });
      expect(first.landed?.memberHeld).toBe(true);
    };
    expect(await refusal(runNexusContractPartial({ partial: courier(revoke.partial), sealHome: larSealHome(), repo: B.repo }))).toMatch(/reads stale on this vessel at the write/);
    expect(signing.before).toBeNull();
    expect(await boardCount(B, aid)).toBe(1);
    expect(await memberHere(B, aid, leaf.verifyingKey)).toBe(true);
  });

  test("V6 — an open whose board moves while its seat signs hands back no stale partial", async () => {
    const A = await vault("two-oa"), B = await vault("two-ob");
    const { aid } = await jointNexus(A, B);
    at(A);
    const leaf = await mintNexusLeaf(0, aid);
    const admit = await runNexusContractOpen({ action: "admit", nym: leaf.verifyingKey, sealHome: larSealHome(), repo: A.repo, aid });
    at(B);
    const done = await runNexusContractPartial({ partial: courier(admit.partial), sealHome: larSealHome(), repo: B.repo });
    expect(done.verdict).toBe("complete");
    at(A);
    expect(await boardCount(A, aid)).toBe(0);
    // HANDSHAKE: A's seat signs the revoke only after the completed admit lands on A's board.
    signing.before = async () => {
      const landed = await runNexusContractPartial({ partial: courier(done.partial), sealHome: larSealHome(), repo: A.repo });
      expect(landed.landed?.memberHeld).toBe(true);
    };
    at(A);
    expect(await refusal(runNexusContractOpen({ action: "revoke", nym: leaf.verifyingKey, sealHome: larSealHome(), repo: A.repo, aid }))).toMatch(/the partial this vessel signed reads stale here/);
    expect(signing.before).toBeNull();
    // CONTROL: opened now, the revoke cites the admit and reads ready.
    at(A);
    expect((await runNexusContractOpen({ action: "revoke", nym: leaf.verifyingKey, sealHome: larSealHome(), repo: A.repo, aid })).verdict).toBe("ready");
  });

  test("V4 — an admit whose contract-in does not verify refuses before any seat signs", async () => {
    const A = await vault("two-ca"), B = await vault("two-cb");
    const { aid } = await jointNexus(A, B);
    at(A);
    const leaf = await mintNexusLeaf(0, aid);
    const before = signing.calls;
    expect(await refusal(runNexusContractOpen({ action: "admit", nym: leaf.verifyingKey, contractSig: "ab".repeat(64), sealHome: larSealHome(), repo: A.repo, aid })))
      .toMatch(/the supplied contract-in does not verify/);
    expect(signing.calls).toBe(before);
    // CONTROL: the leaf's own consent opens, and A's one seat signs once.
    const opened = await runNexusContractOpen({ action: "admit", nym: leaf.verifyingKey, sealHome: larSealHome(), repo: A.repo, aid });
    expect(opened.verdict).toBe("ready");
    expect(signing.calls).toBe(before + 1);
  });

  test("V7 — the card behind the contract-in crosses, and the vault the joiner dials seats it", async () => {
    const A = await vault("seat-a"), B = await vault("seat-b");
    const { aid } = await jointNexus(A, B);
    at(A);
    const { nym, contractSig } = await runNexusAcceptCarriage({ handleIndex: 0, sealHome: larSealHome(), aid });
    seated.asks.length = 0;
    const circle = "c1".repeat(32), signs = signsForCircle(aid, await mintNexusLeaf(0, aid)), named = (sig: string): string => nexusCardText({ circle, card: new Uint8Array([1]), records: [], sig });
    const card = named(await signs(circle)), before = signing.calls;
    // A card the key never signed refuses ahead of every seat, here and at the vault a partial reaches.
    for (const forged of [named(await signs("c2".repeat(32))), named(""), "the-card"]) {
      expect(await refusal(runNexusContractOpen({ action: "admit", nym, contractSig: contractInText(contractSig, forged), sealHome: larSealHome(), repo: A.repo, aid }))).toMatch(/nexus-card-unsigned: .*accept again/);
    }
    expect(signing.calls).toBe(before);
    const opened = await runNexusContractOpen({ action: "admit", nym, contractSig: contractInText(contractSig, card), sealHome: larSealHome(), repo: A.repo, aid });
    at(B);
    const swapped = JSON.parse(JSON.stringify(opened.partial).replace(card, named(""))) as unknown;
    expect(await refusal(runNexusContractPartial({ partial: swapped, sealHome: larSealHome(), repo: B.repo }))).toMatch(/nexus-card-unsigned/);
    const cosigned = await runNexusContractPartial({ partial: courier(opened.partial), sealHome: larSealHome(), repo: B.repo });
    expect(cosigned.landed?.memberHeld).toBe(true);
    expect([seated.asks, cosigned.landed?.bundle?.seat]).toEqual([[], undefined]);
    at(A);
    const landed = await runNexusContractPartial({ partial: courier(cosigned.partial), sealHome: larSealHome(), repo: A.repo, syncUrl: "ws://ford.example/ws" });
    expect(seated.asks).toEqual([[larSealHome(), aid, nym, card]]);
    expect(landed.landed?.bundle).toMatchObject({ seat: "the keeper's answer", syncUrl: "ws://ford.example/ws" });
    // The act reached A's board before its file came home: A lands nothing twice, and the guest still gets the bundle and the seat.
    const home = await runNexusContractPartial({ partial: courier(cosigned.partial), sealHome: larSealHome(), repo: A.repo, syncUrl: "ws://ford.example/ws" });
    expect([home.verdict, home.signed.length, home.landed?.bundle]).toEqual(["replay", 2, landed.landed?.bundle]);
  });

  test("V5 — the store door's records open, cosign and land the act, and a refusal answers by the record's name", async () => {
    const A = await vault("two-da"), B = await vault("two-db");
    const { aid } = await jointNexus(A, B);
    const records = (v: Vault) => { at(v); return storeDoorReactors({ storageDir: larDataDir(), sealHome: larSealHome(), repo: v.repo }); };
    at(A);
    const leaf = await mintNexusLeaf(0, aid);
    const opened = await records(A)["nexus-contract-open"]({ action: "admit", nym: leaf.verifyingKey, aid }, {} as never);
    expect(opened["verdict"]).toBe("ready");
    const cosigned = await records(B)["nexus-contract-partial"]({ partial: courier(opened["partial"]) }, {} as never);
    expect(cosigned["verdict"]).toBe("complete");
    expect((cosigned["landed"] as { memberHeld: boolean }).memberHeld).toBe(true);
    const again = await records(B)["nexus-contract-partial"]({ partial: courier(opened["partial"]) }, {} as never);
    expect(again["refusal"]).toBe("nexus-contract-partial-refused");
    expect(String(again["refused"])).toMatch(/reads replay/);
    const landed = await records(A)["nexus-contract-partial"]({ partial: courier(cosigned["partial"]) }, {} as never);
    expect(landed["verdict"]).toBe("complete");
    expect(await memberHere(A, aid, leaf.verifyingKey)).toBe(true);
  });
});

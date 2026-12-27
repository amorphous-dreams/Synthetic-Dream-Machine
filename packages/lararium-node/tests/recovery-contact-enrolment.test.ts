/**
 * recovery-contact-enrolment (node) — a face on this vessel enrols its first recovery contacts, on the real doors.
 *
 * A hearth founds (place, seed charter, persona zero) and lights a second face; recovery contacts mint their halves; the
 * face's own key and its card's recovery key sign the typed first enrolment; the record lands sealed and the event lands on the board.
 *
 *   G1  CONTROL: a fresh key per face enrols; the board's lineage reads the typed event under the same prefix and
 *       key, and the record holds the set.
 *   G2  RED: a key face 0 already holds, offered to face 1, refuses recovery-contact-key-serves-another-face; nothing moves.
 *   G3  a second enrolment refuses face-holds-recovery contacts; an offer for another face refuses possession-unproven; a
 *       malformed line refuses offer-malformed; each before any write.
 *   G4  a run that stopped after the record lands the event when the same offers run again; other offers refuse
 *       record-names-another-set.
 *
 *   G7  RED: another key's signature, and the card's signature over other offers, each refuse recovery-key-did-not-sign.
 *
 * Scratch roots, synthetic keys. Canon: lar:///ha.ka.ba/lararium/mesh/persona-kel#/the-enrolment
 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import * as ed from "@noble/ed25519";
import { RECOVERY_CONTACT_ENROLMENT_KIND, foldPersonaContests, recoverySetCommitment } from "@lararium/mesh/persona-kel";
import { coldKeySeedFromCode } from "@lararium/mesh/cold-key-card";
import { recoveryContactPossessionBytes } from "@lararium/mesh/recovery-keel-core";
import { hex } from "@lararium/mesh/crypto";
import * as init from "../src/commands/init.js";
import { seatedCustody, unseatCustody, writeCustodyRecord } from "../src/custody-seat.js";
import {
  RecoveryContactEnrolmentRefused, recoveryContactOffer, recoveryContactSetFile, recoveryContactStanding, readRecoveryContactSet, readRecoveryContactOffer, runRecoveryContactEnrolment, signRecoveryContactEnrolment,
} from "../src/recovery-contact-enrolment.js";
import { loadIdentityAnchors } from "../src/identity-anchors.js";
import { holdStore as ownedStore } from "./direct-store.js";
import { readLocalPersonaKelEvents } from "../src/local-persona-kel.js";
import { larDataDir } from "../src/vessel-paths.js";
import { direct } from "./direct-store.js";
import { foundDirect, seatSeedCharter } from "./found-route.js";
import { grownFace, houseFaceCard } from "./support/test-face-card.js";

const REPO_GENESIS = join(import.meta.dirname, "..", "..", "..", "genesis");
const foundFace = direct(init.runFoundTheFace);
const withRepo = <T>(act: Parameters<typeof ownedStore<T>>[1]): Promise<T> => ownedStore(larDataDir(), act);

const roots: string[] = [];
const priorRoot = process.env["LAR_ROOT"];
async function leave(): Promise<void> {
  const holder = seatedCustody();
  if (holder) { await holder.lock(); unseatCustody(holder); }
}
/** A hearth with two faces lit: h0 and h1. */
async function twoFaces(): Promise<{ prefix0: string; prefix1: string }> {
  await leave();
  const root = mkdtempSync(join(tmpdir(), "lar-recovery-contact-"));
  roots.push(root);
  process.env["LAR_ROOT"] = root;
  cpSync(REPO_GENESIS, join(root, "genesis"), { recursive: true });
  await foundDirect({ storageDir: larDataDir(), genesisDir: join(root, "genesis") });
  await seatSeedCharter({ name: "recovery-contact-keeper" });
  await foundFace({ genesisDir: join(root, "genesis"), handleIndex: 0 });
  await foundFace({ genesisDir: join(root, "genesis"), handleIndex: 1 });
  return {
    prefix0: (await loadIdentityAnchors(0))!.personaKelPrefix!,
    prefix1: (await loadIdentityAnchors(1))!.personaKelPrefix!,
  };
}
afterEach(async () => {
  await leave();
  if (priorRoot === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = priorRoot;
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** The house card's recovery key signs `signed`, the offers the person brought, as the terminal does; a test may hand other `offers`. */
const enrol = async (handleIndex: number, offers: readonly string[], threshold: number, signed = offers, seed?: Uint8Array) => {
  const own = grownFace((await houseFaceCard({ index: handleIndex, stands: true })).root.verifyingKey).recovery;
  return withRepo(async (repo) => {
    const head = (await recoveryContactStanding(repo, handleIndex)).head!;
    const recovery = await signRecoveryContactEnrolment({ head, offers: signed, threshold, recoverySeed: seed ?? own.seed });
    return runRecoveryContactEnrolment({ repo, handleIndex, offers, threshold, recovery });
  });
};
const refusalOf = async (p: Promise<unknown>): Promise<string> => {
  try { await p; return "LANDED"; } catch (err) { return err instanceof RecoveryContactEnrolmentRefused ? err.refusal : `THREW ${String(err)}`; }
};
const lineage = (prefix: string) => withRepo(async (repo) => foldPersonaContests(await readLocalPersonaKelEvents(repo, prefix)).kel);

describe("a face enrols its first recovery contacts on this vessel", () => {
  test("G1 + G2 — a fresh key per face enrols; a key another face holds refuses recovery-contact-key-serves-another-face", async () => {
    const { prefix0, prefix1 } = await twoFaces();
    const a = await recoveryContactOffer(prefix0), b = await recoveryContactOffer(prefix0), c = await recoveryContactOffer(prefix0);
    const done = await enrol(0, [a.offer, b.offer, c.offer], 2);
    expect(done).toMatchObject({ handleIndex: 0, prefix: prefix0, threshold: 2, recoveryContacts: 3, seq: 1 });
    expect(done.recoveryContactSetHash).toBe(recoverySetCommitment(prefix0, [a.recoveryPubKey, b.recoveryPubKey, c.recoveryPubKey], 2));
    const kel = await lineage(prefix0);
    expect(kel).toHaveLength(2);
    expect(kel[1]!.kind).toBe(RECOVERY_CONTACT_ENROLMENT_KIND);
    expect(kel[1]!.opKeyDid).toBe(kel[0]!.opKeyDid);
    expect((await readRecoveryContactSet(0))?.recoveryContacts.map((g) => g.recoveryPubKey)).toEqual([a.recoveryPubKey, b.recoveryPubKey, c.recoveryPubKey]);

    // The same person guards face 1 with the key it already holds for face 0: the vessel refuses, naming face 0.
    // Its proof over face 1 comes from the card the recovery contact keeps.
    const proof = hex(await ed.signAsync(recoveryContactPossessionBytes(prefix1, a.recoveryPubKey), coldKeySeedFromCode(a.code)));
    const shared = `lar-recovery-contact-offer:${a.recoveryPubKey}:${proof}`;
    expect(await refusalOf(enrol(1, [shared, (await recoveryContactOffer(prefix1)).offer, (await recoveryContactOffer(prefix1)).offer], 2))).toBe("recovery-contact-key-serves-another-face");
    expect(await lineage(prefix1)).toHaveLength(1);
    expect(await readRecoveryContactSet(1)).toBeNull();
    // CONTROL: a fresh key for face 1 enrols.
    const fresh = [await recoveryContactOffer(prefix1), await recoveryContactOffer(prefix1), await recoveryContactOffer(prefix1)];
    expect((await enrol(1, fresh.map((o) => o.offer), 2)).seq).toBe(1);
  });

  test("G3 — a second enrolment, an offer for another face and a malformed line each refuse before any write", async () => {
    const { prefix0, prefix1 } = await twoFaces();
    const mine = async () => (await recoveryContactOffer(prefix0)).offer;
    expect(await refusalOf(enrol(0, [(await recoveryContactOffer(prefix1)).offer, await mine(), await mine()], 2))).toBe("possession-unproven");
    expect(await refusalOf(enrol(0, ["lar-recovery-contact-offer:zz", await mine(), await mine()], 2, [await mine()]))).toBe("offer-malformed");
    expect(await readRecoveryContactSet(0)).toBeNull();
    expect(await lineage(prefix0)).toHaveLength(1);
    await enrol(0, [await mine(), await mine(), await mine()], 2);
    expect(await refusalOf(enrol(0, [await mine(), await mine(), await mine()], 2))).toBe("face-holds-recovery-contacts");
    expect(await lineage(prefix0)).toHaveLength(2);
  });

  test("G5 — the door takes three recovery contacts at a threshold of two and nothing else, each refusal before any write", async () => {
    const { prefix0 } = await twoFaces();
    const three = [await recoveryContactOffer(prefix0), await recoveryContactOffer(prefix0), await recoveryContactOffer(prefix0)];
    const offers = three.map((o) => o.offer);
    expect(await refusalOf(enrol(0, offers.slice(0, 2), 2))).toBe("recovery-contacts-not-three");
    expect(await refusalOf(enrol(0, offers, 1))).toBe("threshold-not-two");
    expect(await refusalOf(enrol(0, offers, 3))).toBe("threshold-not-two");
    expect(await readRecoveryContactSet(0)).toBeNull();
    expect(await lineage(prefix0)).toHaveLength(1);
    // CONTROL: two of three enrols.
    expect(await enrol(0, offers, 2)).toMatchObject({ threshold: 2, recoveryContacts: 3, seq: 1 });
  });

  test("G7 — another key's signature, or the card's over other offers, refuses recovery-key-did-not-sign before any write", async () => {
    const { prefix0 } = await twoFaces();
    const offers = [await recoveryContactOffer(prefix0), await recoveryContactOffer(prefix0), await recoveryContactOffer(prefix0)].map((o) => o.offer);
    const other = (await recoveryContactOffer(prefix0)).offer;
    expect(await refusalOf(enrol(0, offers, 2, offers, new Uint8Array(32).fill(77)))).toBe("recovery-key-did-not-sign");
    expect(await refusalOf(enrol(0, offers, 2, [offers[0]!, offers[1]!, other]))).toBe("recovery-key-did-not-sign");
    expect(await readRecoveryContactSet(0)).toBeNull();
    expect(await lineage(prefix0)).toHaveLength(1);
    expect((await enrol(0, offers, 2)).seq).toBe(1);
  });

  test("G6 — the three offers read as three distinct contacts, each with its own slot and label", async () => {
    const { prefix0 } = await twoFaces();
    const lines = [await recoveryContactOffer(prefix0), await recoveryContactOffer(prefix0), await recoveryContactOffer(prefix0)].map((o) => o.offer);
    const read = lines.map((l, i) => readRecoveryContactOffer(l, i).registration);
    expect(new Set(read.map((r) => r.slot)).size).toBe(3);
    expect(new Set(read.map((r) => r.label)).size).toBe(3);
  });

  test("G4 — a stopped run completes with the same offers; other offers refuse record-names-another-set", async () => {
    const { prefix0 } = await twoFaces();
    const trio = [await recoveryContactOffer(prefix0), await recoveryContactOffer(prefix0), await recoveryContactOffer(prefix0)];
    // The record landed and the event did not: write the record a stopped run leaves.
    const record = { prefix: prefix0, recoveryContactSetHash: recoverySetCommitment(prefix0, trio.map((o) => o.recoveryPubKey), 2), threshold: 2,
      recoveryContacts: trio.map((o, i) => ({ slot: i === 0 ? "contact-a" : "contact-b", label: "Recovery-contact-A (unassigned)", recoveryPubKey: o.recoveryPubKey, confirmPhrase: "" })) };
    await writeCustodyRecord("identity", recoveryContactSetFile(0), new TextEncoder().encode(JSON.stringify(record)));
    expect(await refusalOf(enrol(0, [(await recoveryContactOffer(prefix0)).offer, (await recoveryContactOffer(prefix0)).offer, (await recoveryContactOffer(prefix0)).offer], 2))).toBe("record-names-another-set");
    expect(await lineage(prefix0)).toHaveLength(1);
    expect(await withRepo((repo) => recoveryContactStanding(repo, 0))).toMatchObject({ committed: false, headSet: null, recoveryContactSetHash: record.recoveryContactSetHash });
    expect((await enrol(0, trio.map((o) => o.offer), 2)).seq).toBe(1);
    expect(await lineage(prefix0)).toHaveLength(2);
    expect(await withRepo((repo) => recoveryContactStanding(repo, 0))).toMatchObject({ committed: true, headSet: record.recoveryContactSetHash });
  });
});

/**
 * lease-current-signer — one predicate answers "may this key sign a lease now": the KEL's CURRENT roster (`currentSignerOf`).
 * Reds: a key the KEL rotated past raises no lease at the roll writer (and cannot launder a forged high slot into a current
 * signer's effective+1); every lease consumer asks the one door and none flattens the lineage to "any epoch". Control: an honest
 * current-epoch advance still lands and rolls.
 */
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { describe, expect, test } from "vitest";
import { currentSignerOf, makeHandLineage } from "@lararium/mesh/hand-lineage";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { leaseEpochSlotUri } from "@lararium/mesh/epoch-lease";
import { personaLineageFromKel } from "@lararium/mesh/persona-act-board";
import { signLeaseAdvance } from "@lararium/mesh/lease-advance";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { realKel } from "../../lararium-mesh/tests/kel-fixture.js";
import { rollSignedLeaseEpochOnBoard } from "../src/lease-rekey.js";

const mk = async (n: number) => ({ key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(n)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(n)) });
const GROUP = "g1";

describe("the one current-signer predicate", () => {
  test("RED: the lineage's earlier epochs are not current; CONTROL: its newest roster is", async () => {
    const oldK = await mk(1), newK = await mk(2);
    const lineage = makeHandLineage([{ epoch: 0, signers: [oldK.key], threshold: 1 }, { epoch: 1, signers: [newK.key], threshold: 1 }])!;
    expect(currentSignerOf(lineage)(oldK.key)).toBe(false);
    expect(currentSignerOf(lineage)(newK.key)).toBe(true);
    expect(currentSignerOf(null)(newK.key), "no lineage reads no signer").toBe(false);
  });

  test("RED (laundering): a current signer reads a forged high slot from a retired key and does NOT sign effective+1 of it; CONTROL: an honest current advance rolls", async () => {
    const oldK = await mk(1), newK = await mk(2);
    const kel = (await realKel([oldK.key, newK.key])).chain;
    const seated = currentSignerOf(personaLineageFromKel(kel));
    const repo = openRepo({ backend: new MemoryBackend() });
    const handle = await repo.create<LarDoc>(emptyLarDoc() as LarDoc);
    const retiredSlot = leaseEpochSlotUri(GROUP, oldK.key);
    await handle.change((doc) => { doc.tiddlers[retiredSlot] = storedLarRecord(retiredSlot, { text: "" }, "test"); });
    const forged = await signLeaseAdvance({ resource: GROUP, epoch: 900 }, oldK);
    await handle.change((doc) => { doc.tiddlers[retiredSlot] = storedLarRecord(retiredSlot, { text: forged }, "test"); });
    const first = await rollSignedLeaseEpochOnBoard(handle, GROUP, newK, seated, (o) => o, () => {});
    expect(first.effective, "the retired key's 900 is not read").toBe(0);
    expect(first.rolled).toBe(1);
    const second = await rollSignedLeaseEpochOnBoard(handle, GROUP, newK, seated, (o) => o, () => {});
    expect(second.effective, "the honest current advance lands").toBe(1);
    await expect(rollSignedLeaseEpochOnBoard(handle, GROUP, oldK, seated, (o) => o, () => {})).rejects.toThrow(/no PersonaGroup KEL seat/);
  });

  test("RED (guard non-optional): the exported roll refuses without the stranding guard and writes nothing", async () => {
    const k = await mk(3);
    const seated = currentSignerOf(personaLineageFromKel((await realKel([k.key])).chain));
    const handle = await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc() as LarDoc);
    const roll = rollSignedLeaseEpochOnBoard as unknown as (...a: unknown[]) => Promise<unknown>;
    await expect(roll(handle, GROUP, k, seated, (o: number) => o)).rejects.toThrow(/lease-roll-guard-missing/);
    expect(Object.keys(handle.doc()?.tiddlers ?? {}).filter((t) => t.includes("/lease-epoch/"))).toEqual([]);
  });
});

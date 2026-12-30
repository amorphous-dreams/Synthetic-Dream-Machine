/**
 * A device that founded a face from its card alone gets invited to the same face by another device. The two foundings named two groups,
 * and every record of a join rests by its group, so the join's records land beside the standing face's under the one address secret.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, expect, test } from "vitest";
import { faceFromCard } from "@lararium/mesh/face-card";
import { hexToBytes } from "@lararium/mesh/crypto";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";
import { seatedCustody, unseatCustody } from "../src/custody-seat.js";
import { keepPendingFleetJoin, landFaceAddressSecret, readFaceAddressSecret, readPendingFleetJoin } from "../src/fleet-join-custody.js";
import { sealTestCustody } from "./found-route.js";

const root = mkdtempSync(join(tmpdir(), "lar-one-card-join-")), ALONE = "aa".repeat(32), INVITED = "bb".repeat(32);
afterAll(async () => {
  await withLarRoot(root, async () => { const h = seatedCustody(); if (h) { await h.lock(); unseatCustody(h); } });
  rmSync(root, { recursive: true, force: true });
});

test("a join's records land beside a face the card founded alone; neither refuses the other, and nothing says they name one person's face", async () => {
  await withLarRoot(root, async () => {
    await sealTestCustody();
    const secret = async (): Promise<Uint8Array> => hexToBytes((await faceFromCard(new Uint8Array(32).fill(0x5a), 0)).name.replace(/^0x/, ""));
    await landFaceAddressSecret(ALONE, await secret());
    await keepPendingFleetJoin(INVITED, { request: { nonce: "n" }, offer: { personaGroup: INVITED }, sealSecret: "11".repeat(32), archive: "a2VwdA==" });
    await landFaceAddressSecret(INVITED, await secret());
    expect([await readFaceAddressSecret(ALONE), await readFaceAddressSecret(INVITED)]).toEqual([await secret(), await secret()]);
    expect([await readPendingFleetJoin(ALONE), (await readPendingFleetJoin(INVITED))?.request]).toEqual([null, { nonce: "n" }]);
    // CONTROL: the door does refuse, where one group meets another secret.
    await expect(landFaceAddressSecret(INVITED, new Uint8Array(32).fill(9))).rejects.toThrow();
  });
});

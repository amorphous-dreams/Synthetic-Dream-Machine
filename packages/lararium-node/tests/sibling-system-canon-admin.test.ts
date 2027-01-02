import { afterEach, expect, test } from "vitest";
import { operatorDaemonOptions } from "@lararium/keyhive/operator-daemon-behavior";
import { BAG_IDS } from "@lararium/mesh/lar-uris";
import * as ed from "@noble/ed25519";
import { hex } from "@lararium/mesh/crypto";
import { kahuRealmGroup, type KahuCabalBoardReader } from "@lararium/mesh/kahu-canon-reach";
import { openKahuCabalAct, signKahuCabalAct } from "@lararium/mesh/kahu-cabal-admission";
import { standFoundedIsland, foundedHivePort } from "./stand-founded-island.js";

const teardown: Array<() => void> = [];
afterEach(() => { while (teardown.length) teardown.pop()!(); });
const B_BAG = "lar:///ha.ka.ba/@test/bags/face-b";

// EDIT PARTS FROM PUBLISH (operator ruling 2026-12-03, work/edit-not-publish): every face this vessel lit, the mounted one and each
// sibling, stands in the household realm and edits house canon; a shape act (a new bag, a removed bag) asks the Kahu chair of the face
// that asks, and no face borrows another's; a presenter the vessel never lit holds nothing here.
test("house canon admin takes every lit face's household edit; a shape act refuses each face that holds no Kahu chair", async () => {
  const a = await standFoundedIsland(teardown);
  const b = await standFoundedIsland(teardown, { seedOffset: 10 });
  const { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid,
    meshCabalDocIdHex, faceAddressSecret } = b.daemonAuth;
  const daemonAuth = { ...a.daemonAuth, joinedFaces: [{ atom, personaGroupId, faceAnchor, personaKel, deviceEdge,
    signerDid, meshCabalDocIdHex, faceAddressSecret, registerBags: [BAG_IDS.lararium, B_BAG] }] };
  try {
    const stand = operatorDaemonOptions({ daemonAuth } as never, { dyadReading: () => "clear", hivePort: await foundedHivePort() });
    const verifier = await stand.verifierFactory!(a.ctx);
    await stand.facesSettled();
    expect(await verifier.verify({ presenter: `0x${atom.key}`, bagUrl: BAG_IDS.lararium, access: "edit", channel: "local" }))
      .toEqual({ ok: true, reason: "household-edit" });
    expect(await verifier.verify({ presenter: `0x${a.daemonAuth.atom.key}`, bagUrl: BAG_IDS.lararium, access: "edit", channel: "local" }))
      .toEqual({ ok: true, reason: "household-edit" });
    expect(await verifier.verify({ presenter: `0x${"ef".repeat(32)}`, bagUrl: BAG_IDS.lararium, access: "edit", channel: "local" }))
      .toMatchObject({ ok: false, reason: expect.stringContaining("never lit") });
    await expect(verifier.kahuReach!(BAG_IDS.lararium, "MOVE", `0x${atom.key}`)).rejects.toMatchObject({ reason: "canon-rests-in-git" });
    await expect(verifier.kahuReach!(BAG_IDS.lararium, "DROP", `0x${atom.key}`)).rejects.toThrow("house canon takes a hand in the Kahu cabal");
    await expect(verifier.kahuReach!(BAG_IDS.lararium, "DROP", `0x${a.daemonAuth.atom.key}`)).rejects.toThrow("house canon takes a hand in the Kahu cabal");
    expect(await verifier.verify({ presenter: `0x${atom.key}`, bagUrl: B_BAG, access: "read", channel: "local" }))
      .toMatchObject({ ok: true });
  } finally { /* each hive stays at the vessel; nothing here holds a key */ }
});

/** A board whose one seat admitted `group` to the cabal. */
async function boardAdmitting(group: string): Promise<KahuCabalBoardReader> {
  const seat = new Uint8Array(32).fill(9), nexus = "nexus-" + "ab".repeat(32);
  const roster = { keys: [hex(await ed.getPublicKeyAsync(seat))], threshold: 1, sealEpochCid: "epoch-founded-1" };
  const act = await signKahuCabalAct(openKahuCabalAct({ nexus, group: kahuRealmGroup(group), action: "admit", roster }),
    [{ signer: roster.keys[0]!, sign: (bytes) => ed.signAsync(bytes, seat).then(hex) }], roster);
  return () => ({ nexus, roster, acts: [act] });
}

// THE CHAIR ANSWERS FOR THE FACE THAT ASKS: the board admits the joined face alone, so that face shapes canon and the mounted one
// refuses; the other way round, the mounted face shapes it and the joined one refuses.
test.each(["joined", "mounted"] as const)("the %s face alone holds the Kahu chair: it removes a canon bag, and the other face refuses", async (chair) => {
  const a = await standFoundedIsland(teardown), b = await standFoundedIsland(teardown, { seedOffset: 10 });
  const { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex, faceAddressSecret } = b.daemonAuth;
  const daemonAuth = { ...a.daemonAuth, joinedFaces: [{ atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex, faceAddressSecret, registerBags: [B_BAG] }] };
  const board = await boardAdmitting(chair === "joined" ? personaGroupId : a.daemonAuth.personaGroupId);
  const stand = operatorDaemonOptions({ daemonAuth } as never, { dyadReading: () => "clear", hivePort: await foundedHivePort(), kahuCabal: () => board });
  const verifier = await stand.verifierFactory!(a.ctx);
  await stand.facesSettled();
  const joined = `0x${atom.key}`, mounted = `0x${a.daemonAuth.atom.key}`, [holds, lacks] = chair === "joined" ? [joined, mounted] : [mounted, joined];
  for (const act of ["CREATE", "DROP"]) {
    await expect(verifier.kahuReach!(BAG_IDS.lararium, act, holds), act).resolves.toBeUndefined();
    await expect(verifier.kahuReach!(BAG_IDS.lararium, act, lacks), act).rejects.toThrow("house canon takes a hand in the Kahu cabal (joined-without-admission)");
  }
  await expect(verifier.kahuReach!(BAG_IDS.lararium, "DROP", `0x${"ef".repeat(32)}`)).rejects.toThrow("never lit");
  await expect(verifier.kahuReach!(BAG_IDS.lararium, "DROP")).rejects.toThrow("names no presenter");
});

import { memoryEventRest } from "./memory-event-rest.js";
import { afterEach, expect, test, vi } from "vitest";
import { KeyhiveProvider } from "@lararium/keyhive";
import { operatorDaemonOptions } from "@lararium/keyhive/operator-daemon-behavior";
import { BAG_IDS } from "@lararium/mesh/lar-uris";
import { standFoundedIsland } from "./stand-founded-island.js";

const teardown: Array<() => void> = [];
afterEach(() => { while (teardown.length) teardown.pop()!(); });
const B_BAG = "lar:///ha.ka.ba/@test/bags/face-b";

// EDIT PARTS FROM PUBLISH (operator ruling 2026-12-03, work/edit-not-publish): every face this vessel lit, the mounted one and each
// sibling, stands in the household realm and edits house canon; a shape act (a new bag, a removed bag) keeps the Kahu chair, which a
// sibling never borrows from the mounted face; a presenter the vessel never lit holds nothing here.
test("house canon admin takes every lit face's household edit; shape keeps the mounted face's Kahu hand", async () => {
  const a = await standFoundedIsland(teardown);
  const b = await standFoundedIsland(teardown, { seedOffset: 10 });
  const { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid,
    meshCabalDocIdHex, faceAddressSecret } = b.daemonAuth;
  const daemonAuth = { ...a.daemonAuth, joinedFaces: [{ atom, personaGroupId, faceAnchor, personaKel, deviceEdge,
    signerDid, meshCabalDocIdHex, faceAddressSecret, registerBags: [BAG_IDS.lararium, B_BAG] }] };
  const providers: KeyhiveProvider[] = [];
  const init = KeyhiveProvider.prototype.init;
  const spy = vi.spyOn(KeyhiveProvider.prototype, "init").mockImplementation(function (this: KeyhiveProvider, ...args) {
    providers.push(this);
    return init.apply(this, args);
  });
  try {
    const stand = operatorDaemonOptions({ daemonAuth } as never, { dyadReading: () => "clear", eventRest: memoryEventRest() });
    const verifier = await stand.verifierFactory!(a.ctx);
    await stand.facesSettled();
    const siblingVerify = vi.spyOn(providers[1]!, "verify");
    expect(await verifier.verify({ presenter: `0x${atom.key}`, bagUrl: BAG_IDS.lararium, access: "admin", channel: "local" }))
      .toEqual({ ok: true, reason: "household-edit" });
    expect(siblingVerify).not.toHaveBeenCalled();
    expect(await verifier.verify({ presenter: `0x${a.daemonAuth.atom.key}`, bagUrl: BAG_IDS.lararium, access: "admin", channel: "local" }))
      .toEqual({ ok: true, reason: "household-edit" });
    expect(await verifier.verify({ presenter: `0x${"ef".repeat(32)}`, bagUrl: BAG_IDS.lararium, access: "admin", channel: "local" }))
      .toMatchObject({ ok: false, reason: expect.stringContaining("never lit") });
    await expect(verifier.kahuReach!(BAG_IDS.lararium, "MOVE", `0x${atom.key}`)).rejects.toMatchObject({ reason: "canon-rests-in-git" });
    await expect(verifier.kahuReach!(BAG_IDS.lararium, "DROP", `0x${atom.key}`)).rejects.toThrow("a sibling face edits and holds none here");
    await expect(verifier.kahuReach!(BAG_IDS.lararium, "DROP", `0x${a.daemonAuth.atom.key}`)).rejects.toThrow("house canon takes a hand in the Kahu cabal");
    expect(await verifier.verify({ presenter: `0x${atom.key}`, bagUrl: B_BAG, access: "read", channel: "local" }))
      .toMatchObject({ ok: true });
  } finally {
    spy.mockRestore();
    await Promise.all(providers.map((provider) => provider.dispose()));
  }
});

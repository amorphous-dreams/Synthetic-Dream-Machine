import { afterEach, expect, test, vi } from "vitest";
import { KeyhiveProvider } from "@lararium/keyhive";
import { operatorDaemonOptions } from "@lararium/keyhive/operator-daemon-behavior";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { standFoundedIsland, veilShore } from "./stand-founded-island.js";
vi.setConfig({ testTimeout: 900_000, hookTimeout: 900_000 });
const teardown: Array<() => void> = [];
afterEach(() => { while (teardown.length) teardown.pop()!(); });

test("mounted and sibling retain separate vessel bag documents across reboot", async () => {
  const a = await standFoundedIsland(teardown);
  const b = await standFoundedIsland(teardown, { seedOffset: 10 });
  const { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex, faceAddressSecret } = b.daemonAuth;
  const daemonAuth = { ...a.daemonAuth, joinedFaces: [{ atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex, faceAddressSecret, registerBags: [DAEMON_BAG_ID] }] };
  // Each face's Archive rests in the island's custody, and each boot restores from there.
  const { shore } = await veilShore(teardown, a, b);
  const providers: KeyhiveProvider[] = [];
  const init = KeyhiveProvider.prototype.init;
  const spy = vi.spyOn(KeyhiveProvider.prototype, "init").mockImplementation(function (this: KeyhiveProvider, ...args) { providers.push(this); return init.apply(this, args); });
  const standWhole = async (): Promise<void> => {
    const stand = operatorDaemonOptions({ daemonAuth } as never, { dyadReading: () => "clear", sealedStore: shore });
    await stand.verifierFactory!(a.ctx);
    await stand.facesSettled();
  };
  try {
    await standWhole();
    // The faces' stands: a transient stand the sealed store opens and disposes holds no vessel bag.
    const live = async () => (await Promise.all(providers.map(async (p) => { try { await p.whoami(); return p; } catch { return null; } }))).filter((p): p is KeyhiveProvider => p !== null);
    const ids = (await live()).map(p => p.docIdOfBag(DAEMON_BAG_ID));
    expect(ids).toHaveLength(2); expect(ids[0]).toBeTruthy(); expect(ids[1]).toBeTruthy(); expect(ids[0]).not.toBe(ids[1]);
    await Promise.all(providers.map(p => p.dispose())); providers.length = 0;
    await standWhole();
    expect((await live()).map(p => p.docIdOfBag(DAEMON_BAG_ID))).toEqual(ids);
  } finally { spy.mockRestore(); await Promise.all(providers.map(p => p.dispose())); }
});

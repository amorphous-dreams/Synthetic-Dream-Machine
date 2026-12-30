/**
 * a-torn-making-leaves-no-name — a browser that dies while it makes a face shows no such face afterwards, and the same card finishes it.
 *
 * The making's last act lays the face's line in the index. Each story stops the making at one place, forgets what the thread held (a dead
 * browser remembers nothing), and boots again over the same store.
 */
import { afterAll, beforeAll, expect, test } from "vitest";
import { FACE_INDEX_RECORD, faceCustodyHeld, faceTreeStands, lockFaceCustody, readFaceIndexEntries } from "../src/browser-face-custody.js";
import { keptOverlays } from "../src/browser-fleet-root.js";
import { browserKeystoreCustodyIo } from "../src/browser-custody.js";
import { makeBrowserPersonaPetnameStore } from "../src/browser-vessel-identity.js";
import { openBrowserVessel, readBrowserVesselFaces } from "../src/open-browser-vessel.js";
import { bindSyntheticBrowserCustodySlot, fixtureWardDialog } from "./browser-custody-fixture.js";
import { testCardAsk } from "./test-face-card.js";
import { vesselLockName } from "../src/vessel-lock.js";
import { vesselOptions } from "./vessel-options.js";
import { BootHalted } from "./wire-vessel-rig.js";

/** The object store that rests each face's mount (`browser-vessel-identity`). */
const ANCHORS_STORE = "anchors";
/** Where the next making dies: the write of its mount, or the write of its index line. The store itself throws, as a dying browser's would. */
const stop = { at: null as "mount" | "line" | null };
const put = IDBObjectStore.prototype.put;
beforeAll(() => {
  IDBObjectStore.prototype.put = function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
    const at = key === FACE_INDEX_RECORD ? "line" : this.name === ANCHORS_STORE ? "mount" : null;
    if (at !== null && at === stop.at) { stop.at = null; throw new Error("the browser died"); }
    return put.call(this, value, key);
  };
});
afterAll(() => { IDBObjectStore.prototype.put = put; });

/** A dead browser holds no lock: the stopped start's page hands the vessel's lock back, and the next start's slot opens afresh. */
const wakeAgain = async (idbName: string): Promise<void> => {
  await navigator.locks.request(vesselLockName(idbName), { steal: true }, async () => { /* released at once */ });
  await bindSyntheticBrowserCustodySlot(idbName);
};
const halt = { onPhase: (phase: string) => { if (phase === "bootstrap-kept") throw new BootHalted(); } };
const make = (idbName: string, name: string, beside: readonly string[]) => openBrowserVessel(vesselOptions({
  idbName, foundFace: beside.length ? { beside: [...beside] } : true, faceCard: testCardAsk, faceName: name, askWardRoute: fixtureWardDialog, ...halt,
}));
const listed = async (idbName: string): Promise<number> => (await readFaceIndexEntries(idbName)).filter((e) => e !== null).length;
const names = async (idbName: string): Promise<string[]> => [...await (await makeBrowserPersonaPetnameStore(idbName)).entries()].map(([h, n]) => `h${h} ${n}`);
const roots = async (idbName: string): Promise<Set<string>> => new Set((await browserKeystoreCustodyIo(idbName).list()).filter((r) => r.startsWith("ward/root/")).map((r) => r.split("/")[2]!));
const signer = async (idbName: string, group: string): Promise<string | undefined> => (await keptOverlays(idbName))[group]?.signerDid;

for (const at of ["mount", "line"] as const) {
  test(`RED a later face whose browser died at the ${at} leaves no name, and the same card grows the same root on the next try`, async () => {
    const idbName = `torn-later-${at}-${crypto.randomUUID()}`;
    await bindSyntheticBrowserCustodySlot(idbName);
    await expect(make(idbName, "gecko", [])).rejects.toBeInstanceOf(BootHalted);
    const [gecko] = await readBrowserVesselFaces(idbName) as [string];
    await wakeAgain(idbName);
    stop.at = at;
    await expect(make(idbName, "moth", [gecko])).rejects.toThrow("the browser died");
    expect(await listed(idbName), "the list names the first face alone").toBe(1);
    const half = (await readBrowserVesselFaces(idbName)).find((f) => f !== gecko), halfRoot = half && await signer(idbName, half);
    expect(half !== undefined).toBe(at === "line");

    // The next start of the face that stands lets the half one go.
    await wakeAgain(idbName);
    await expect(openBrowserVessel(vesselOptions({ idbName, face: gecko, askWardRoute: fixtureWardDialog, ...halt }))).rejects.toBeInstanceOf(BootHalted);
    expect(await readBrowserVesselFaces(idbName)).toEqual([gecko]);

    await wakeAgain(idbName);
    await expect(make(idbName, "moth", [gecko])).rejects.toBeInstanceOf(BootHalted);
    const faces = await readBrowserVesselFaces(idbName), moth = faces.find((f) => f !== gecko)!;
    expect([faces.length, await listed(idbName), await names(idbName)]).toEqual([2, 2, ["h0 gecko", "h1 moth"]]);
    if (halfRoot) expect(await signer(idbName, moth), "one card, one number, one root").toBe(halfRoot);
    expect((await roots(idbName)).size, "no root stays from the torn try").toBe(2);
  });

  test(`RED a first face whose browser died at the ${at} leaves a browser that founds afresh`, async () => {
    const idbName = `torn-first-${at}-${crypto.randomUUID()}`;
    await bindSyntheticBrowserCustodySlot(idbName);
    stop.at = at;
    await expect(make(idbName, "gecko", [])).rejects.toThrow("the browser died");
    expect(await listed(idbName)).toBe(0);
    await wakeAgain(idbName);
    await expect(make(idbName, "gecko", [])).rejects.toBeInstanceOf(BootHalted);
    expect([(await readBrowserVesselFaces(idbName)).length, await listed(idbName), await names(idbName), (await roots(idbName)).size]).toEqual([1, 1, ["h0 gecko"], 1]);
  });
}

test("RED a face whose vessel died before the line, while a keeper held its key, takes its line at the next start and opens by its passphrase after", async () => {
  const idbName = `torn-kept-${crypto.randomUUID()}`;
  await bindSyntheticBrowserCustodySlot(idbName);
  await expect(make(idbName, "gecko", [])).rejects.toBeInstanceOf(BootHalted);
  const [gecko] = await readBrowserVesselFaces(idbName) as [string];
  // The line never landed; the key the making seated stands on this thread, as a keeper would hold it.
  await browserKeystoreCustodyIo(idbName).remove(FACE_INDEX_RECORD);
  expect([await listed(idbName), faceCustodyHeld(idbName, gecko)]).toEqual([0, true]);
  await wakeAgain(idbName);
  await expect(openBrowserVessel(vesselOptions({ idbName, face: gecko, askWardRoute: fixtureWardDialog, ...halt }))).rejects.toBeInstanceOf(BootHalted);
  expect([await listed(idbName), await names(idbName)]).toEqual([1, ["h0 gecko"]]);
  lockFaceCustody(idbName, gecko);
  expect(await faceTreeStands(idbName, gecko), "the list leads to the face once its key has gone").toBe(true);
});

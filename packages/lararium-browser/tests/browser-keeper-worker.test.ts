/**
 * THE BROWSER KEEPER STANDS APART (keeper.stands.apart K3): a keeper worker holds the store's custody beside the vessel, and the
 * vessel's custody doors reach it through the seat (`keeper-seat.ts`, `browser-keeper-client.ts`) with no key on the vessel's
 * thread. Chromium (IndexedDB, Web Locks, real workers); this page plays the vessel worker.
 *
 *   KW1 THE KEYS REST AT THE KEEPER: seated, a locked keeper's face row refuses `face-locked` and the place reads locked; the
 *       unlock and the face's unlock ride the act door, and then the place row and the face row read over the session, a write
 *       lands and reads back, and a records act reads and writes inside the keeper's claim.
 *   KW2 CUSTODY SURVIVES THE VESSEL'S RESTART: the vessel leaves its keeper (its seat and session go), and THIS thread, unseated,
 *       reads the sealed place row locked, so no key ever rested here; a fresh dial (a new vessel life) reads both rows with no
 *       second unlock. CONTROL: a fresh keeper worker (the page reloaded) holds nothing, and the same read refuses.
 *   KW3 THE LOCK RIDES THE ACT DOOR: the vessel's sync lock darkens its mirror at once and the keeper locks, so a later dial
 *       reads the place locked.
 *   KW4 THE ROUTE RESTS AT THE KEEPER: a ceremony's port crosses to the keeper, which reads the answer; this thread holds a
 *       ticket naming the route's kind and no byte of the passphrase, and the unlock it carries opens. A newer vessel's open lets
 *       the older vessel's tickets go, so the same ticket then refuses `needs-the-human`; a declined ask answers null.
 *   KW5 A FACE ROW BY ITS FACE AND ROW RIDES THE SESSION (`face-row/<G>/<row>`): locked, it refuses `face-locked`; unlocked, a
 *       write, read and remove land at the keeper and an empty row reads back; the act door holds no `face.read` act, so no row
 *       passes outside the lit-set law. CONTROL: unseated, this thread holds no face key and the same read refuses.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-custody
 */
import { afterEach, describe, expect, it } from "vitest";
import { readyWorker } from "./fixtures/ready-worker.js";
import { bindSyntheticBrowserCustodySlot } from "./browser-custody-fixture.js";
import {
  browserCustodyUnlocked, lockBrowserCustody, readKeystoreRecord, unlockBrowserCustody, withCustodyRecords, writeKeystoreRecord,
} from "../src/browser-custody.js";
import {
  heldFaceIds, overwriteEveryFaceCustody, readFaceIndexEntries, readFaceRecord, removeFaceRecord, unlockFaceCustody, writeFaceRecord,
} from "../src/browser-face-custody.js";
import { dialBrowserKeeper, type BrowserKeeperClient } from "../src/browser-keeper-client.js";

const SLOW = 120_000;
const ROUTE = { kind: "passphrase", passphrase: "browser fixture custody slot" } as const;
const KEY = { verifyingKey: "ab".repeat(32), signingKey: "cd".repeat(32) };
const workers: Worker[] = [];
const clients: BrowserKeeperClient[] = [];
afterEach(() => { for (const c of clients.splice(0)) c.dispose(); for (const w of workers.splice(0)) w.terminate(); });

const keeperWorker = async (): Promise<Worker> => {
  const w = await readyWorker(new URL("./fixtures/keeper.worker.ts", import.meta.url));
  workers.push(w);
  return w;
};
/** One vessel's dial: a fresh act door, its far end handed to the keeper. */
const dial = (keeper: Worker, idbName: string): BrowserKeeperClient => {
  const { port1, port2 } = new MessageChannel();
  keeper.postMessage({ t: "vessel" }, [port2]);
  const client = dialBrowserKeeper({ idbName, port: port1 });
  clients.push(client);
  return client;
};
const refusal = (p: Promise<unknown>): Promise<string> => p.then(() => "landed", (e: unknown) => (e as { reading?: string }).reading ?? String(e));

/** A store with a sealed place row and one face's row, every key then dropped from this thread. */
async function foundedStore(): Promise<{ idbName: string; fcid: string }> {
  const idbName = `keeper-worker-${crypto.randomUUID()}`;
  await bindSyntheticBrowserCustodySlot(idbName, "group-a");
  await writeKeystoreRecord(idbName, "vessel-key", KEY);
  await writeKeystoreRecord(idbName, "face-atom/group-a", new Uint8Array(32).fill(7));
  const fcid = (await readFaceIndexEntries(idbName)).find((e) => e !== null)!.fcid;
  overwriteEveryFaceCustody(idbName);
  lockBrowserCustody(idbName);
  expect(await refusal(readKeystoreRecord(idbName, "vessel-key")), "this thread holds no place key").toBe("sealed-locked");
  return { idbName, fcid };
}

describe("the browser keeper worker", () => {
  it("KW1 + KW2: the keys rest at the keeper, and survive the vessel's restart", async () => {
    const { idbName, fcid } = await foundedStore();
    const keeper = await keeperWorker();
    const first = dial(keeper, idbName);

    expect(await refusal(readKeystoreRecord(idbName, "face-atom/group-a")), "a locked keeper's face row").toBe("face-locked");
    expect(await refusal(readKeystoreRecord(idbName, "vessel-key")), "a locked keeper's place row").toBe("sealed-locked");
    expect(browserCustodyUnlocked(idbName)).toBe(false);

    expect(await unlockBrowserCustody(idbName, [ROUTE])).toMatchObject({ reading: "opens" });
    expect(await unlockFaceCustody(idbName, "group-a", [ROUTE])).toMatchObject({ reading: "opens" });
    expect(browserCustodyUnlocked(idbName), "the mirror reads the keeper's unlock").toBe(true);
    expect(heldFaceIds(idbName), "the mirror names the face the keeper holds").toEqual([fcid]);

    expect(await readKeystoreRecord(idbName, "vessel-key")).toEqual(KEY);
    expect(await readKeystoreRecord(idbName, "face-atom/group-a")).toEqual(new Uint8Array(32).fill(7));
    await writeKeystoreRecord(idbName, "face-atom/group-a", new Uint8Array(32).fill(3));
    expect(await readKeystoreRecord(idbName, "face-atom/group-a")).toEqual(new Uint8Array(32).fill(3));
    const swapped = await withCustodyRecords(idbName, async (rows) => {
      const before = await rows.read("face-atom/group-a");
      await rows.write("face-atom/group-a", new Uint8Array(32).fill(5));
      return before;
    });
    expect(swapped, "the claim read the row it then rewrote").toEqual(new Uint8Array(32).fill(3));

    // THE VESSEL RESTARTS: its seat and session go. This thread, unseated, never held a key.
    first.dispose();
    expect(await refusal(readKeystoreRecord(idbName, "vessel-key")), "unseated, this thread reads the place locked").toBe("sealed-locked");

    const second = dial(keeper, idbName);
    expect(second.life).not.toBe(first.life);
    expect(await readKeystoreRecord(idbName, "vessel-key"), "the re-dial reads the place with no second unlock").toEqual(KEY);
    expect(await readKeystoreRecord(idbName, "face-atom/group-a"), "and the face's row").toEqual(new Uint8Array(32).fill(5));
    second.dispose();

    // CONTROL: a fresh keeper (the page reloaded) holds no key, so the same read refuses.
    const fresh = await keeperWorker();
    dial(fresh, idbName);
    expect(await refusal(readKeystoreRecord(idbName, "vessel-key"))).toBe("sealed-locked");
    expect(await refusal(readKeystoreRecord(idbName, "face-atom/group-a"))).toBe("face-locked");
  }, SLOW);

  it("KW3: the vessel's sync lock darkens its mirror at once and locks the keeper", async () => {
    const { idbName } = await foundedStore();
    const keeper = await keeperWorker();
    const first = dial(keeper, idbName);
    await unlockBrowserCustody(idbName, [ROUTE]);
    expect(await readKeystoreRecord(idbName, "vessel-key")).toEqual(KEY);
    lockBrowserCustody(idbName);
    expect(browserCustodyUnlocked(idbName), "the mirror darkens before the keeper answers").toBe(false);
    first.dispose();
    const second = dial(keeper, idbName);
    expect(await refusal(readKeystoreRecord(idbName, "vessel-key")), "the keeper locked").toBe("sealed-locked");
    expect(second.mirror().place).toBe(false);
  }, SLOW);

  it("KW4: a ceremony's route rests at the keeper, and the vessel holds its ticket alone", async () => {
    const { idbName } = await foundedStore();
    const keeper = await keeperWorker();
    const first = dial(keeper, idbName);
    const ceremony = (say: string | null): MessagePort => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => { port1.postMessage(say === null ? {} : { passphrase: say }); };
      return port2;
    };
    expect(await first.route({ askId: "declined" }, ceremony(null)), "a declined ask").toBeNull();
    const ticket = await first.route({ askId: "a" }, ceremony(ROUTE.passphrase));
    expect(ticket).toMatchObject({ kind: "passphrase", store: idbName });
    expect(JSON.stringify(ticket), "no byte of the passphrase rides the ticket").not.toContain(ROUTE.passphrase);
    expect(await unlockBrowserCustody(idbName, [ticket!])).toMatchObject({ reading: "opens" });
    lockBrowserCustody(idbName);
    first.dispose();
    dial(keeper, idbName);
    expect(await refusal(unlockBrowserCustody(idbName, [ticket!])), "the older vessel's ticket went with its life").toBe("needs-the-human");
  }, SLOW);

  it("KW5: a face row by its face and row rides the session, and the act door serves none", async () => {
    const { idbName } = await foundedStore();
    const keeper = await keeperWorker();
    const first = dial(keeper, idbName);
    const said = new TextEncoder().encode("A's recipe");
    expect(await refusal(readFaceRecord(idbName, "group-a", "recipe/1")), "a locked keeper's face row").toBe("face-locked");
    await unlockBrowserCustody(idbName, [ROUTE]);
    await unlockFaceCustody(idbName, "group-a", [ROUTE]);
    await writeFaceRecord(idbName, "group-a", "recipe/1", said);
    expect(await readFaceRecord(idbName, "group-a", "recipe/1")).toEqual(said);
    await writeFaceRecord(idbName, "group-a", "empty/1", new Uint8Array(0));
    expect(await readFaceRecord(idbName, "group-a", "empty/1"), "an empty row reads back empty").toEqual(new Uint8Array(0));
    expect(await removeFaceRecord(idbName, "group-a", "recipe/1")).toBe(true);
    expect(await readFaceRecord(idbName, "group-a", "recipe/1"), "removed").toBeNull();
    expect(await removeFaceRecord(idbName, "group-a", "recipe/1"), "nothing stood").toBe(false);
    expect(await refusal(first.act("face.read", ["group-a", "empty/1"])), "the act door holds no face row act").toBe("needs-the-human");
    first.dispose();
    expect(await refusal(readFaceRecord(idbName, "group-a", "empty/1")), "CONTROL: unseated, no face key rests here").toBe("face-locked");
  }, SLOW);
});

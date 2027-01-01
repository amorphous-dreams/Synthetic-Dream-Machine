/**
 * THE BROWSER KEEPER STANDS APART (keeper.stands.apart K3): a keeper worker holds the store's custody beside the vessel, and the
 * vessel's custody doors reach it through the seat (`keeper-seat.ts`, `browser-keeper-client.ts`) with no key on the vessel's
 * thread. Chromium (IndexedDB, Web Locks, real workers); this page plays the vessel worker.
 *
 *   KW1 THE KEYS REST AT THE KEEPER: seated, a locked keeper's face record refuses `face-locked` and the place reads locked; the
 *       unlock and the face's unlock ride the act door, and then the place record and the face record read over the session, a write
 *       lands and reads back, and a records act reads and writes inside the keeper's claim.
 *   KW2 CUSTODY SURVIVES THE VESSEL'S RESTART: the vessel leaves its keeper (its seat and session go), and THIS thread, unseated,
 *       reads the sealed place record locked, so no key ever rested here; a fresh dial (a new vessel life) reads both records with no
 *       second unlock. CONTROL: a fresh keeper worker (the page reloaded) holds nothing, and the same read refuses.
 *   KW2b WHICH TAB OPENED A FACE rests beside its key: a rebuilt vessel at the same keeper reads it, and it leaves with the key.
 *   KW3 THE LOCK RIDES THE ACT DOOR: the vessel's sync lock darkens its mirror at once and the keeper locks, so a later dial
 *       reads the place locked.
 *   KW4 THE ROUTE RESTS AT THE KEEPER: a ceremony's port crosses to the keeper, which reads the answer; this thread holds a
 *       ticket naming the route's kind and no byte of the passphrase, and the unlock it carries opens. A newer vessel's open lets
 *       the older vessel's tickets go, so the same ticket then refuses `needs-the-human`; a declined ask answers null.
 *   KW5 A FACE RECORD BY ITS FACE AND RECORD RIDES THE SESSION (`face-record/<G>/<record>`): locked, it refuses `face-locked`; unlocked, a
 *       write, read and remove land at the keeper and an empty record reads back; the act door holds no `face.read` act, so no record
 *       passes outside the lit-set law. CONTROL: unseated, this thread holds no face key and the same read refuses.
 *   KW6 THE VESSEL KEY RESTS APART: it rests outside custody and reads while the place stands locked.
 *   KW10b THE MOUNTED FLOOR GATES: a floor accept's pass admits the floor a canon take names, at the surface's own pin, and the next
 *       door that mounts it opens; a door that mounts the floor before the take, whose pin the take replaced, refuses by code.
 *   KW12 THE HAND PASS (glass-hands; rulings/2026-12-10-hand-acts-at-terminal-or-glass): a route read through a `hand` ask proves at
 *       the keeper against the slot trees and mints ONE pass bound to the act its window painted; a wrong passphrase mints nothing
 *       and spends the ticket; a route a non-hand ask read, or an ask whose digest disagrees with its words, mints none; a pass spends
 *       once, on its own act, from its own door; a `floor accept` pass admits the floor pin the accept landed (`floor.admit`, act
 *       `accept`) in that one act; a newer vessel's open lets an older vessel's passes go. At a bare floor (no slot tree yet) the
 *       typed words must name the act itself.
 *   KW13 THE GLASS'S REKEY (`hand.rekey`): three routes painted `vault rekey` (the current passphrase, the new one twice) move every
 *       custody tree the current one opens; the old passphrase then opens nothing and the new one opens the place. A mismatched
 *       retype, a wrong current passphrase and a route painted for another act move nothing, and every ticket spends.
 *   KW14 THE FACE LAST WORN RESTS AT THE KEEPER, ON THIS DEVICE (B4; `browser-worn-home.ts`): a vessel's `face.worn` writes the
 *       keeper's own worn record (the ordinal and its group digest, no secret), and a fresh keeper worker (the page reloaded, its
 *       place locked) answers the vessel's open with that face in its mirror, ahead of any unlock. CONTROL: a store no wear ever
 *       landed on answers none, and a record whose digest the face index no longer names at its ordinal answers none.
 *   KW15 A STORE THAT WILL NOT OPEN SAYS WHY: the keeper's first answer carries the reason, so the vessel's open rejects with it, and
 *       an act asked before or after that answer rejects with the same words; nothing waits unheard.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-custody
 */
import { afterEach, describe, expect, it } from "vitest";
import { readyWorker } from "./fixtures/ready-worker.js";
import { bindSyntheticBrowserCustodySlot } from "./browser-custody-fixture.js";
import {
  browserCustodyUnlocked, lockBrowserCustody, onBrowserCustodyLock, readKeystoreRecord, unlockBrowserCustody, withCustodyRecords, writeKeystoreRecord,
} from "../src/browser-custody.js";
import {
  faceOpenedBy, heldFaceIds, lockFaceCustody, noteFaceOpenedBy, onFaceSeat, overwriteEveryFaceCustody, readFaceIndexEntries, readFaceRecord, removeFaceRecord, unlockFaceCustody, writeFaceRecord,
} from "../src/browser-face-custody.js";
import { dialBrowserKeeper, type BrowserKeeperClient } from "../src/browser-keeper-client.js";
import { generateOrLoadBrowserVesselIdentity } from "../src/browser-vessel-identity.js";
import { placeSeed } from "./browser-place-seed.fixture.js";
import { buildTakeAct, FLOOR_ACCEPT_ACT, floorAdmitAct, inviteAct, VAULT_REKEY_ACT, type HandPass, type KeeperRoute } from "../src/keeper-seat.js";
import { proveCustodyRoute } from "../src/browser-custody-proof.js";
import { BROWSER_WORN_HOME_DB, readBrowserWornRecord, writeBrowserWornRecord } from "../src/browser-worn-home.js";
import { faceGroupDigest } from "../src/browser-face-custody.js";

const ROUTE = { kind: "passphrase", passphrase: "browser fixture custody slot" } as const;
const KEY = new Uint8Array([4, 5, 6]);   // the secret home's address bytes stand in for a place record
const workers: Worker[] = [];
const clients: BrowserKeeperClient[] = [];
afterEach(() => { for (const c of clients.splice(0)) c.dispose(); for (const w of workers.splice(0)) w.terminate(); });

const keeperWorker = async (): Promise<Worker> => {
  const w = await readyWorker(new URL("./fixtures/keeper.worker.ts", import.meta.url));
  workers.push(w);
  return w;
};
/** Hold the worn record's store under one readwrite transaction, so every later write to it waits; the answer releases it. */
const holdWornStore = async (): Promise<() => void> => {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open(BROWSER_WORN_HOME_DB, 1);
    open.onupgradeneeded = () => { open.result.createObjectStore("worn"); };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  let held = true;
  const store = db.transaction("worn", "readwrite").objectStore("worn");
  const spin = (): void => { store.get("held").onsuccess = () => { if (held) spin(); }; };
  spin();
  return () => { held = false; db.close(); };
};
/** The image the keeper worker read for the bundle its vessels run (`browser-bundle-closure.ts`); the fixture takes it per door. */
const IMAGE = "a".repeat(64);
/** The floor manifest the origin's seed names, as the keeper worker read it; the fixture takes it per door too. */
const FLOOR = "f".repeat(64);
/** One vessel's dial: a fresh act door, its far end handed to the keeper with the roots bound to it. */
const dial = (keeper: Worker, idbName: string, image: string | null = IMAGE, floor: string | null = FLOOR): BrowserKeeperClient => {
  const { port1, port2 } = new MessageChannel();
  keeper.postMessage({ t: "vessel", image, floor }, [port2]);
  const client = dialBrowserKeeper({ idbName, port: port1 });
  clients.push(client);
  return client;
};
/** The page's hand at the keeper: one verb, its answer, or its refusal's reading thrown. */
const hand = (keeper: Worker, verb: string, args: Record<string, unknown> = {}): Promise<unknown> => {
  const { port1, port2 } = new MessageChannel();
  const answer = new Promise<unknown>((resolve, reject) => {
    port1.onmessage = (e: MessageEvent) => { port1.close(); const r = e.data as { ok: boolean; v?: unknown; reading?: string }; if (r.ok) resolve(r.v); else reject(Object.assign(new Error(r.reading), { reading: r.reading })); };
  });
  keeper.postMessage({ t: "hand", verb, args }, [port2]);
  return answer;
};
/** One hand act's pass at `client`: the keeper's own painted ask, answered with `say`, proved against the slot trees. */
const passAt = async (client: BrowserKeeperClient, act: string, say: string = ROUTE.passphrase): Promise<string> => {
  const askId = crypto.randomUUID();
  const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([askId, "hand", act]))))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => { port1.postMessage({ passphrase: say }); port1.close(); };
  const ticket = await client.route({ t: "ask", askId, kind: "hand", act, digest }, port2);
  return (await client.act<HandPass>("hand.prove", [ticket])).pass;
};
const refusal = (p: Promise<unknown>): Promise<string> => p.then(() => "landed", (e: unknown) => (e as { reading?: string }).reading ?? String(e));

/** A store with a sealed place record and one face's record, every key then dropped from this thread. */
async function foundedStore(): Promise<{ idbName: string; custodyId: string }> {
  const idbName = `keeper-worker-${crypto.randomUUID()}`;
  await bindSyntheticBrowserCustodySlot(idbName, "group-a");
  await writeKeystoreRecord(idbName, "secret-home", KEY);
  await writeKeystoreRecord(idbName, "face-atom/group-a", new Uint8Array(32).fill(7));
  const custodyId = (await readFaceIndexEntries(idbName)).find((e) => e !== null)!.custodyId;
  overwriteEveryFaceCustody(idbName);
  lockBrowserCustody(idbName);
  expect(await refusal(readKeystoreRecord(idbName, "secret-home")), "this thread holds no place key").toBe("sealed-locked");
  return { idbName, custodyId };
}

describe("the browser keeper worker", () => {
  it("KW1 + KW2: the keys rest at the keeper, and survive the vessel's restart", async () => {
    const { idbName, custodyId } = await foundedStore();
    const keeper = await keeperWorker();
    const first = dial(keeper, idbName);

    expect(await refusal(readKeystoreRecord(idbName, "face-atom/group-a")), "a locked keeper's face record").toBe("face-locked");
    expect(await refusal(readKeystoreRecord(idbName, "secret-home")), "a locked keeper's place record").toBe("sealed-locked");
    expect(browserCustodyUnlocked(idbName)).toBe(false);

    expect(await unlockBrowserCustody(idbName, [ROUTE])).toMatchObject({ reading: "opens" });
    expect(await unlockFaceCustody(idbName, "group-a", [ROUTE])).toMatchObject({ reading: "opens" });
    expect(browserCustodyUnlocked(idbName), "the mirror reads the keeper's unlock").toBe(true);
    expect(heldFaceIds(idbName), "the mirror names the face the keeper holds").toEqual([custodyId]);

    expect(await readKeystoreRecord(idbName, "secret-home")).toEqual(KEY);
    expect(await readKeystoreRecord(idbName, "face-atom/group-a")).toEqual(new Uint8Array(32).fill(7));
    await writeKeystoreRecord(idbName, "face-atom/group-a", new Uint8Array(32).fill(3));
    expect(await readKeystoreRecord(idbName, "face-atom/group-a")).toEqual(new Uint8Array(32).fill(3));
    const swapped = await withCustodyRecords(idbName, async (records) => {
      const before = await records.read("face-atom/group-a");
      await records.write("face-atom/group-a", new Uint8Array(32).fill(5));
      return before;
    });
    expect(swapped, "the claim read the record it then rewrote").toEqual(new Uint8Array(32).fill(3));

    // THE VESSEL RESTARTS: its seat and session go. This thread, unseated, never held a key.
    first.dispose();
    expect(await refusal(readKeystoreRecord(idbName, "secret-home")), "unseated, this thread reads the place locked").toBe("sealed-locked");

    const second = dial(keeper, idbName);
    expect(second.life).not.toBe(first.life);
    expect(await readKeystoreRecord(idbName, "secret-home"), "the re-dial reads the place with no second unlock").toEqual(KEY);
    expect(await readKeystoreRecord(idbName, "face-atom/group-a"), "and the face's record").toEqual(new Uint8Array(32).fill(5));
    second.dispose();

    // CONTROL: a fresh keeper (the page reloaded) holds no key, so the same read refuses.
    const fresh = await keeperWorker();
    dial(fresh, idbName);
    expect(await refusal(readKeystoreRecord(idbName, "secret-home"))).toBe("sealed-locked");
    expect(await refusal(readKeystoreRecord(idbName, "face-atom/group-a"))).toBe("face-locked");
  });

  it("KW2b: a new vessel at the same keeper knows the tab that opened a face; a key put out forgets it, and another tab stays unknown", async () => {
    const { idbName } = await foundedStore();
    const keeper = await keeperWorker();
    const first = dial(keeper, idbName);
    await unlockBrowserCustody(idbName, [ROUTE]);
    await noteFaceOpenedBy(idbName, "group-a", "early");
    expect(faceOpenedBy(idbName, "group-a", "early"), "a face whose key stands nowhere takes no name").toBe(false);
    await unlockFaceCustody(idbName, "group-a", [ROUTE]);
    await noteFaceOpenedBy(idbName, "group-a", "tab-one");
    // A sibling tab proves its own unlock of the same face: the key seats again and keeps the names beside it.
    await unlockFaceCustody(idbName, "group-a", [ROUTE]);
    first.dispose();

    const second = dial(keeper, idbName);
    await second.opened;
    expect(["tab-one", "tab-two", "early"].map((tab) => faceOpenedBy(idbName, "group-a", tab))).toEqual([true, false, false]);

    lockFaceCustody(idbName, "group-a");
    expect(faceOpenedBy(idbName, "group-a", "tab-one"), "the names leave with the key").toBe(false);
    await unlockFaceCustody(idbName, "group-a", [ROUTE]);
    expect(faceOpenedBy(idbName, "group-a", "tab-one"), "a key opened afresh starts with no names").toBe(false);
  });

  it("KW3: the vessel's sync lock darkens its mirror at once and locks the keeper", async () => {
    const { idbName } = await foundedStore();
    const keeper = await keeperWorker();
    const first = dial(keeper, idbName);
    await unlockBrowserCustody(idbName, [ROUTE]);
    expect(await readKeystoreRecord(idbName, "secret-home")).toEqual(KEY);
    lockBrowserCustody(idbName);
    expect(browserCustodyUnlocked(idbName), "the mirror darkens before the keeper answers").toBe(false);
    first.dispose();
    const second = dial(keeper, idbName);
    expect(await refusal(readKeystoreRecord(idbName, "secret-home")), "the keeper locked").toBe("sealed-locked");
    expect(second.mirror().place).toBe(false);
  });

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
  });

  it("KW5: a face record by its face and record rides the session, and the act door serves none", async () => {
    const { idbName } = await foundedStore();
    const keeper = await keeperWorker();
    const first = dial(keeper, idbName);
    const said = new TextEncoder().encode("A's recipe");
    expect(await refusal(readFaceRecord(idbName, "group-a", "recipe/1")), "a locked keeper's face record").toBe("face-locked");
    await unlockBrowserCustody(idbName, [ROUTE]);
    await unlockFaceCustody(idbName, "group-a", [ROUTE]);
    await writeFaceRecord(idbName, "group-a", "recipe/1", said);
    expect(await readFaceRecord(idbName, "group-a", "recipe/1")).toEqual(said);
    await writeFaceRecord(idbName, "group-a", "empty/1", new Uint8Array(0));
    expect(await readFaceRecord(idbName, "group-a", "empty/1"), "an empty record reads back empty").toEqual(new Uint8Array(0));
    expect(await removeFaceRecord(idbName, "group-a", "recipe/1")).toBe(true);
    expect(await readFaceRecord(idbName, "group-a", "recipe/1"), "removed").toBeNull();
    expect(await removeFaceRecord(idbName, "group-a", "recipe/1"), "nothing stood").toBe(false);
    expect(await refusal(first.act("face.read", ["group-a", "empty/1"])), "the act door holds no face record act").toBe("needs-the-human");
    first.dispose();
    expect(await refusal(readFaceRecord(idbName, "group-a", "empty/1")), "CONTROL: unseated, no face key rests here").toBe("face-locked");
  });

  it("KW6: the vessel key rests apart and reads while the place stands locked", async () => {
    const idbName = `keeper-worker-${crypto.randomUUID()}`;
    await generateOrLoadBrowserVesselIdentity(idbName);
    await bindSyntheticBrowserCustodySlot(idbName, "group-a");
    const vesselSeed = await placeSeed(idbName);
    overwriteEveryFaceCustody(idbName);
    lockBrowserCustody(idbName);
    const keeper = await keeperWorker();
    const first = dial(keeper, idbName);
    expect(await first.session(), "CONTROL: locked, the keeper holds the hello pending").toBeNull();
    expect([...await placeSeed(idbName)], "the vessel key reads while the place stands locked").toEqual([...vesselSeed]);
  });

  it("KW7: the page's hand closes a lit face LIVE in two phases — the vessel stops serving it, answers, and only then the key locks", async () => {
    const { idbName, custodyId } = await foundedStore();
    const keeper = await keeperWorker();
    const client = dial(keeper, idbName);
    await unlockBrowserCustody(idbName, [ROUTE]);
    await unlockFaceCustody(idbName, "group-a", [ROUTE]);
    expect(await readKeystoreRecord(idbName, "face-atom/group-a"), "a live session serves the lit face").toEqual(new Uint8Array(32).fill(7));
    expect(await hand(keeper, "status")).toMatchObject({ place: true, faces: [{ face: 0, custodyId, lit: true }], closing: [], sessions: 1 });

    // THE VESSEL'S HALF: the listener holds the close open (its flush) until the test lets it land.
    let flush!: () => void;
    const flushed = new Promise<void>((r) => { flush = r; });
    const told: string[] = [];
    const unhear = client.onClosing(async (closing) => { told.push(closing); await flushed; });
    const locked = new Promise<void>((resolve) => { const off = onFaceSeat(idbName, (id, opened) => { if (id === custodyId && !opened) { off(); resolve(); } }); });

    expect(await hand(keeper, "lock", { faces: [0] }), "the close waits on the one lit session").toEqual([{ reading: "closing", face: 0, unanswered: 1 }]);
    await new Promise<void>((r) => { const off = client.onClosing(() => { off(); r(); }); if (told.length) { off(); r(); } });
    expect(told, "the keeper told the vessel which face closes").toEqual([custodyId]);
    expect(heldFaceIds(idbName), "the key stands while the vessel flushes").toEqual([custodyId]);
    expect(await hand(keeper, "status")).toMatchObject({ faces: [{ face: 0, lit: true }], closing: [{ face: 0, unanswered: 1 }] });
    flush();
    await locked;
    expect(heldFaceIds(idbName), "the vessel answered, and the key locked").toEqual([]);
    expect(await refusal(readKeystoreRecord(idbName, "face-atom/group-a"))).toBe("face-locked");
    expect(browserCustodyUnlocked(idbName), "the place stays open: one face closed").toBe(true);
    unhear();

    // CONTROL: with no listener serving it, a face answers its close at once.
    await unlockFaceCustody(idbName, "group-a", [ROUTE]);
    expect(await readKeystoreRecord(idbName, "face-atom/group-a")).toEqual(new Uint8Array(32).fill(7));
    const lockedAgain = new Promise<void>((resolve) => { const off = onFaceSeat(idbName, (id, opened) => { if (id === custodyId && !opened) { off(); resolve(); } }); });
    await hand(keeper, "lock", { faces: [0] });
    await lockedAgain;
    expect(heldFaceIds(idbName)).toEqual([]);

    // THE WHOLE LOCK: no face named drops every session and shuts the place.
    const shut = new Promise<void>((resolve) => { const off = onBrowserCustodyLock(idbName, () => { off(); resolve(); }); });
    expect(await hand(keeper, "lock")).toEqual({ reading: "locked", place: true });
    await shut;
    expect(browserCustodyUnlocked(idbName)).toBe(false);
    expect(await refusal(hand(keeper, "light")), "the hand names no verb it holds none of").toBe("needs-the-human");
  });

  it("KW8: the vessel's sync mirror carries every custody change the keeper answered, in the same tick", async () => {
    const { idbName, custodyId } = await foundedStore();
    const keeper = await keeperWorker();
    dial(keeper, idbName);
    // THE VESSEL'S OWN ACT: its answer carries the keeper's mirror, set before the act resolves.
    await unlockBrowserCustody(idbName, [ROUTE]);
    expect(browserCustodyUnlocked(idbName), "same tick as the unlock's answer").toBe(true);
    await unlockFaceCustody(idbName, "group-a", [ROUTE]);
    expect(heldFaceIds(idbName), "same tick as the face's unlock").toEqual([custodyId]);
    // ANOTHER DOOR'S CHANGE (the page's hand): its answer lands only once every vessel's mirror carries it.
    await hand(keeper, "lock", { faces: [0], force: true });
    expect(heldFaceIds(idbName), "same tick as the hand's forced close").toEqual([]);
    await hand(keeper, "lock");
    expect(browserCustodyUnlocked(idbName), "same tick as the hand's whole lock").toBe(false);
    await Promise.resolve();
    expect(browserCustodyUnlocked(idbName), "and the next").toBe(false);
  });

  it("KW9: the keeper serves keys only to an admitted image — the founding admits the first, the hand admits and ends the rest", async () => {
    const { idbName } = await foundedStore();
    const keeper = await keeperWorker();
    const OTHER = "b".repeat(64);
    // THE FOUNDING ADMITS: the first image a place's keeper serves while it admits none stands admitted.
    const first = dial(keeper, idbName);
    await unlockBrowserCustody(idbName, [ROUTE]);
    expect(await readKeystoreRecord(idbName, "secret-home"), "the founding image reads its place").toEqual(KEY);
    first.dispose();
    // ANOTHER BUNDLE gets no session: its reads refuse as an unseated thread's do, since no key rests here.
    const other = dial(keeper, idbName, OTHER);
    expect(await refusal(readKeystoreRecord(idbName, "secret-home")), "an unadmitted image").toBe("sealed-locked");
    other.dispose();
    // NO VERIFIED IMAGE gets no session either.
    const unverified = dial(keeper, idbName, null);
    expect(await refusal(readKeystoreRecord(idbName, "secret-home")), "an unverified closure").toBe("sealed-locked");
    unverified.dispose();
    // THE PAGE'S HAND ADMITS NOTHING: its door carries no proof of the person, and the place stands unlocked here.
    const asked = dial(keeper, idbName, OTHER);
    await asked.opened;
    expect(await refusal(hand(keeper, "admit")), "an admission with no passphrase").toBe("needs-the-human");
    expect(await refusal(readKeystoreRecord(idbName, "secret-home")), "and nothing got admitted").toBe("sealed-locked");
    // THE PASSPHRASE ADMITS the build the keeper read for this door, and a pass for another build admits nothing.
    expect(await asked.act("roots.served", [])).toEqual({ image: OTHER, floor: FLOOR });
    expect(await refusal(asked.act("bundle.admit", [await passAt(asked, buildTakeAct(IMAGE)), OTHER])), "a pass for another build").toBe("hand-pass-other-act");
    expect(await asked.act("bundle.admit", [await passAt(asked, buildTakeAct(OTHER)), OTHER])).toMatchObject({ reading: "admitted", image: OTHER });
    asked.dispose();
    const admitted = dial(keeper, idbName, OTHER);
    expect(await readKeystoreRecord(idbName, "secret-home"), "the admission serves the bundle").toEqual(KEY);
    admitted.dispose();
    // THE BUILD NO TAB RUNS AND NO SHELF KEEPS LEFT with that admission.
    const left = dial(keeper, idbName);
    expect(await refusal(readKeystoreRecord(idbName, "secret-home")), "the build left behind").toBe("sealed-locked");
    left.dispose();
    // NO SESSION REACHES THE ADMISSIONS: a vessel that could write them would admit itself.
    const vessel = dial(keeper, idbName, OTHER);
    expect(await refusal(readKeystoreRecord(idbName, "admitted-roots")), "the session refuses the keeper's own record").toBe("needs-the-human");
    vessel.dispose();
    // THE HAND ENDS AN ADMISSION: the bundle's next dial gets no session.
    expect(await hand(keeper, "unadmit", { image: OTHER })).toMatchObject({ reading: "unadmitted", image: OTHER });
    const ended = dial(keeper, idbName, OTHER);
    expect(await refusal(readKeystoreRecord(idbName, "secret-home")), "an ended admission").toBe("sealed-locked");
    ended.dispose();
    // CONTROL: locked, a true pass admits nothing.
    const locked = dial(keeper, idbName);
    const pass = await passAt(locked, buildTakeAct(IMAGE));
    expect(await hand(keeper, "lock")).toEqual({ reading: "locked", place: true });
    expect(await refusal(locked.act("bundle.admit", [pass, IMAGE])), "a locked place").toBe("pulama-locked");
  });

  it("KW10: the floor stands admission's second root — the founding pins the served floor innermost, Nexus pins stack outward, the mirror carries them", async () => {
    const { idbName } = await foundedStore();
    const keeper = await keeperWorker();
    const NEXT = "e".repeat(64);
    const NEXUS_A = `nexus-${"1".repeat(64)}`, NEXUS_B = `nexus-${"2".repeat(64)}`;
    // THE FOUNDING ADMITS BOTH ROOTS: the image and the served floor, as the anon pin.
    const first = dial(keeper, idbName);
    await unlockBrowserCustody(idbName, [ROUTE]);
    expect(await readKeystoreRecord(idbName, "secret-home"), "the founding roots read the place").toEqual(KEY);
    expect(first.mirror().floors, "the mirror carries the admitted pins").toEqual([{ nexus: null, manifest: FLOOR }]);
    first.dispose();
    // ANOTHER SERVED FLOOR under the admitted image gets no session.
    const moved = dial(keeper, idbName, IMAGE, NEXT);
    expect(await refusal(readKeystoreRecord(idbName, "secret-home")), "an unadmitted floor").toBe("sealed-locked");
    moved.dispose();
    const unread = dial(keeper, idbName, IMAGE, null);
    expect(await refusal(readKeystoreRecord(idbName, "secret-home")), "no floor read").toBe("sealed-locked");
    unread.dispose();
    // A NEXUS PIN naming that floor admits it; the pins stack innermost-first, one per Nexus, a second at one Nexus in place.
    expect(await refusal(hand(keeper, "admit", { floor: NEXT, nexus: NEXUS_A })), "a floor with no passphrase").toBe("needs-the-human");
    const pinner = dial(keeper, idbName);
    const pin = async (floor: string, nexus: string | null): Promise<unknown> => pinner.act("floor.admit", [await passAt(pinner, FLOOR_ACCEPT_ACT), nexus, floor]);
    expect(await pin(NEXT, NEXUS_A)).toMatchObject({ reading: "admitted", nexus: NEXUS_A, floor: NEXT });
    const pinned = await pin(FLOOR, NEXUS_B) as { admitted: { floors: unknown[] } };
    expect(pinned.admitted.floors.map((f) => (f as { nexus: string | null }).nexus)).toEqual([null, NEXUS_A, NEXUS_B]);
    const replaced = await pin(NEXT, NEXUS_B) as { admitted: { floors: Array<{ nexus: string | null; manifest: string }> } };
    expect(replaced.admitted.floors.map((f) => [f.nexus, f.manifest])).toEqual([[null, FLOOR], [NEXUS_A, NEXT], [NEXUS_B, NEXT]]);
    const served = dial(keeper, idbName, IMAGE, NEXT);
    expect(await readKeystoreRecord(idbName, "secret-home"), "a Nexus pin's floor serves").toEqual(KEY);
    expect(served.mirror().floors?.length, "the dial's mirror carries every pin").toBe(3);
    // THE MIRROR MOVES LIVE: an unadmit tells the standing door, and its floor listener hears it.
    const heard = new Promise<void>((resolve) => { const off = served.onFloors(() => { off(); resolve(); }); });
    expect(await hand(keeper, "unadmit", { nexus: NEXUS_A })).toMatchObject({ reading: "unadmitted", nexus: NEXUS_A });
    await heard;
    expect(served.mirror().floors, "the pin left the mirror").toEqual([{ nexus: null, manifest: FLOOR }, { nexus: NEXUS_B, manifest: NEXT }]);
    served.dispose();
    // THE STATUS READS THE ROOTS while the place stands unlocked; a malformed Nexus refuses by name.
    expect((await hand(keeper, "status") as { roots?: { floors: unknown[] } }).roots?.floors.length).toBe(2);
    expect(await refusal(hand(keeper, "unadmit", { nexus: "not-a-nexus" })), "a malformed Nexus").toBe("pulama-frame-malformed");
    // THE ANON PIN ENDS by hand; the served floor then stands among no pin, and its dial gets no session.
    expect(await hand(keeper, "unadmit", { nexus: null })).toMatchObject({ reading: "unadmitted", nexus: null });
    const bare = dial(keeper, idbName, IMAGE, FLOOR);
    expect(await refusal(readKeystoreRecord(idbName, "secret-home")), "an ended anon pin").toBe("sealed-locked");
    bare.dispose();
  });

  it("KW11: an invite carried in asks the passphrase, then admits its Nexus floor pin and bundle; the anon pin stands first and stays; a link refuses", async () => {
    const { idbName } = await foundedStore();
    const keeper = await keeperWorker();
    const NEXUS = `nexus-${"3".repeat(64)}`, NEXT = "d".repeat(64), BUNDLE = "c".repeat(64);
    const first = dial(keeper, idbName);
    await unlockBrowserCustody(idbName, [ROUTE]);
    expect(await readKeystoreRecord(idbName, "secret-home"), "the founding hello admits the anon roots").toEqual(KEY);
    first.dispose();
    // BEFORE THE INVITE the Nexus's bundle and floor get no session.
    const before = dial(keeper, idbName, BUNDLE, NEXT);
    expect(await refusal(readKeystoreRecord(idbName, "secret-home")), "uninvited").toBe("sealed-locked");
    before.dispose();
    const seed = JSON.stringify({ schema: "lararium-invite-seed", nexus: NEXUS, floor: NEXT, bundle: BUNDLE });
    expect(await refusal(hand(keeper, "invite", { seed })), "an invite with no passphrase").toBe("needs-the-human");
    const at = dial(keeper, idbName);
    const act = inviteAct({ nexus: NEXUS, floor: NEXT, bundle: BUNDLE });
    expect(await refusal(at.act("invite.take", ["no pass", seed])), "a seed with no pass").toBe("hand-pass-unknown");
    expect(await refusal(at.act("invite.take", [await passAt(at, inviteAct({ nexus: NEXUS, floor: NEXT, bundle: "b".repeat(64) })), seed])), "a pass for another invite").toBe("hand-pass-other-act");
    expect(await refusal(at.act("invite.take", ["no pass", `https://elyncia.app/?invite=${encodeURIComponent(seed)}`])), "a link").toBe("invite-seed-url");
    expect(await refusal(at.act("invite.take", ["no pass", "{}"])), "a record naming no invite").toBe("invite-seed-malformed");
    const invited = await at.act("invite.take", [await passAt(at, act), seed]) as { reading: string; admitted: { images: Array<{ image: string; act: string }>; floors: Array<{ nexus: string | null; act: string }> } };
    expect(invited.reading).toBe("invited");
    expect(invited.admitted.floors.map((f) => [f.nexus, f.act]), "the anon pin stands first").toEqual([[null, "founding"], [NEXUS, "invite"]]);
    expect(invited.admitted.images.find((i) => i.image === BUNDLE)?.act).toBe("invite");
    const after = dial(keeper, idbName, BUNDLE, NEXT);
    expect(await readKeystoreRecord(idbName, "secret-home"), "the invited roots serve").toEqual(KEY);
    after.dispose();
    // CONTROL: locked, an invite admits nothing.
    const locked = dial(keeper, idbName);
    const pass = await passAt(locked, act);
    await hand(keeper, "lock");
    expect(await refusal(locked.act("invite.take", [pass, seed])), "a locked place").toBe("pulama-locked");
  });

  it("KW12: a hand ask's password proves at the keeper and mints one pass for its painted act; the pass spends once; a floor accept's pass admits its pin", async () => {
    const { idbName } = await foundedStore();
    const keeper = await keeperWorker();
    const first = dial(keeper, idbName);
    await unlockBrowserCustody(idbName, [ROUTE]);
    const ceremony = (say: string | null): MessagePort => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => { port1.postMessage(say === null ? {} : { passphrase: say }); };
      return port2;
    };
    const hex = async (words: unknown): Promise<string> => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(words))))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const ask = async (act: string, kind = "hand", digest?: string): Promise<Record<string, unknown>> => {
      const askId = crypto.randomUUID();
      return { t: "ask", askId, kind, act, digest: digest ?? await hex([askId, kind, act]) };
    };
    const ticketFor = async (client: BrowserKeeperClient, act: string, say: string, kind = "hand", digest?: string): Promise<KeeperRoute> =>
      (await client.route(await ask(act, kind, digest), ceremony(say)))!;

    // A WRONG PASSWORD mints nothing, and its ticket spent on that one proof.
    const wrong = await ticketFor(first, "shore remove", "not the passphrase");
    expect(await refusal(first.act("hand.prove", [wrong])), "a wrong passphrase").toBe("no-slot-opens");
    expect(await refusal(first.act("hand.prove", [wrong])), "the ticket spent on its one proof").toBe("needs-the-human");
    // NO PAINTED HAND ASK, NO PASS: a route an unlock ask read, and an ask whose digest disagrees with its words.
    expect(await refusal(first.act("hand.prove", [await ticketFor(first, "boot", ROUTE.passphrase, "unlock")])), "an unlock ask's route").toBe("hand-ask-unpainted");
    expect(await refusal(first.act("hand.prove", [await ticketFor(first, "shore remove", ROUTE.passphrase, "hand", "0".repeat(64))])), "a digest its words disagree with").toBe("hand-ask-unpainted");

    // THE RIGHT PASSWORD mints one pass for the painted act, and no byte of the route rides it.
    const pass = await first.act<HandPass>("hand.prove", [await ticketFor(first, "shore remove", ROUTE.passphrase)]);
    expect(pass).toMatchObject({ act: "shore remove" });
    expect(pass.digest).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(pass), "no byte of the passphrase rides the pass").not.toContain(ROUTE.passphrase);
    expect(await refusal(first.act("hand.spend", [pass.pass, "share-set"])), "another act").toBe("hand-pass-other-act");
    expect(await first.act("hand.spend", [pass.pass, "shore remove"])).toMatchObject({ spent: true, act: "shore remove", digest: pass.digest });
    expect(await refusal(first.act("hand.spend", [pass.pass, "shore remove"])), "a pass spends once").toBe("hand-pass-unknown");

    // A FLOOR ACCEPT'S PASS admits the pin the accept landed, in the same act; a pass for another act admits nothing.
    const NEXUS_A = `nexus-${"1".repeat(64)}`, NEXT = "e".repeat(64);
    const other = await first.act<HandPass>("hand.prove", [await ticketFor(first, "share-set", ROUTE.passphrase)]);
    expect(await refusal(first.act("floor.admit", [other.pass, NEXUS_A, NEXT])), "a share pass").toBe("hand-pass-other-act");
    const accept = await first.act<HandPass>("hand.prove", [await ticketFor(first, FLOOR_ACCEPT_ACT, ROUTE.passphrase)]);
    const admitted = await first.act<{ reading: string; admitted: { floors: Array<{ nexus: string | null; manifest: string; act: string }> } }>("floor.admit", [accept.pass, NEXUS_A, NEXT]);
    expect(admitted.reading).toBe("admitted");
    expect(admitted.admitted.floors.map((f) => [f.nexus, f.manifest, f.act]), "the accepted pin, admitted by the accept's own act").toContainEqual([NEXUS_A, NEXT, "accept"]);
    expect(first.mirror().floors, "the mirror carries the admitted pin").toContainEqual({ nexus: NEXUS_A, manifest: NEXT });
    expect(await refusal(first.act("floor.admit", [accept.pass, NEXUS_A, NEXT])), "the accept's pass spent").toBe("hand-pass-unknown");

    // A BUILD TAKE'S PASS admits the one build it names, and only once the keeper read that build whole itself.
    const BUILD = "ab".repeat(32), MISREAD = "cd".repeat(32), LACKED = "12".repeat(32);
    const passFor = async (act: string): Promise<string> => (await first.act<HandPass>("hand.prove", [await ticketFor(first, act, ROUTE.passphrase)])).pass;
    expect(await refusal(first.act("bundle.admit", ["no pass", BUILD])), "a digest with no pass").toBe("hand-pass-unknown");
    expect(await refusal(first.act("bundle.admit", [await passFor(FLOOR_ACCEPT_ACT), BUILD])), "a floor's pass").toBe("hand-pass-other-act");
    expect(await refusal(first.act("bundle.admit", [await passFor(buildTakeAct(LACKED)), BUILD])), "a pass for another build").toBe("hand-pass-other-act");
    expect(await refusal(first.act("bundle.admit", [await passFor(buildTakeAct(BUILD)), "ab".repeat(8) + "34".repeat(24)])), "a whole build whose digest opens alike").toBe("hand-pass-other-act");
    expect(await refusal(first.act("bundle.admit", [await passFor(buildTakeAct(LACKED)), LACKED])), "a build this browser lacks").toBe("pulama-image-unverified");
    expect(await refusal(first.act("bundle.admit", [await passFor(buildTakeAct(MISREAD)), MISREAD])), "bytes that read as another build").toBe("pulama-image-unverified");
    const build = await passFor(buildTakeAct(BUILD));
    const took = await first.act<{ admitted: { images: Array<{ image: string; act: string }> } }>("bundle.admit", [build, BUILD]);
    expect(took.admitted.images.filter((i) => i.act === "accept"), "the one build, by the accept's own act").toEqual([{ image: BUILD, act: "accept" }]);
    expect(await refusal(first.act("bundle.admit", [build, BUILD])), "the pass spent").toBe("hand-pass-unknown");

    // A BUILD THAT LEFT THIS BROWSER loses its admission at the next take; one whose files still rest here keeps it.
    const LEAVES = "ef".repeat(32), NEWER = "ab".repeat(31) + "77";
    const accepted = async (image: string): Promise<string[]> => (await first.act<{ admitted: { images: Array<{ image: string; act: string }> } }>("bundle.admit", [await passFor(buildTakeAct(image)), image])).admitted.images.filter((i) => i.act === "accept").map((i) => i.image).sort();
    expect(await accepted(LEAVES), "read whole at its own take").toEqual([BUILD, LEAVES].sort());
    expect(await accepted(NEWER), "gone by the next one").toEqual([BUILD, NEWER].sort());

    // A NEWER VESSEL'S OPEN lets the older vessel's passes go, and no door spends another's pass.
    const held = await first.act<HandPass>("hand.prove", [await ticketFor(first, "shore remove", ROUTE.passphrase)]);
    const second = dial(keeper, idbName);
    expect(await refusal(second.act("hand.spend", [held.pass, "shore remove"])), "another door's pass").toBe("hand-pass-unknown");
    expect(await refusal(first.act("hand.spend", [held.pass, "shore remove"])), "the older vessel's pass went with its life").toBe("hand-pass-unknown");
  });

  it("KW10c: the floor this page mounts enters by the passphrase, once the keeper reads its manifest itself", async () => {
    const { idbName } = await foundedStore();
    const keeper = await keeperWorker();
    const RESTED = "d1".repeat(32), LACKED = "0c".repeat(32);
    const first = dial(keeper, idbName);
    await unlockBrowserCustody(idbName, [ROUTE]);
    expect(await readKeystoreRecord(idbName, "secret-home"), "the founding floor reads its place").toEqual(KEY);
    first.dispose();
    const at = dial(keeper, idbName, IMAGE, RESTED);
    expect(await refusal(readKeystoreRecord(idbName, "secret-home")), "an unadmitted floor").toBe("sealed-locked");
    expect(await refusal(at.act("floor.take", ["no pass", RESTED])), "a digest with no pass").toBe("hand-pass-unknown");
    expect(await refusal(at.act("floor.take", [await passAt(at, FLOOR_ACCEPT_ACT), RESTED])), "an accept's pass").toBe("hand-pass-other-act");
    expect(await refusal(at.act("floor.take", [await passAt(at, floorAdmitAct(LACKED)), RESTED])), "a pass for another floor").toBe("hand-pass-other-act");
    expect(await refusal(at.act("floor.take", [await passAt(at, floorAdmitAct(LACKED)), LACKED])), "a floor the keeper read no manifest for").toBe("pulama-floor-unverified");
    expect(await at.act("floor.take", [await passAt(at, floorAdmitAct(RESTED)), RESTED])).toMatchObject({ reading: "admitted", nexus: null, floor: RESTED });
    const other = "b".repeat(64), beside = dial(keeper, idbName, other, LACKED);
    expect(await beside.act("roots.served", [])).toEqual({ image: other, floor: LACKED });
    expect(await at.act("roots.served", []), "each page hears its own roots, whichever opened last").toEqual({ image: IMAGE, floor: RESTED });
    beside.dispose();
    at.dispose();
    dial(keeper, idbName, IMAGE, RESTED);
    expect(await readKeystoreRecord(idbName, "secret-home"), "the admitted floor serves").toEqual(KEY);
  });

  it("KW10b: a canon take's password act admits the floor the next boot mounts; unadmitted, that floor refuses by code", async () => {
    const { idbName } = await foundedStore();
    const keeper = await keeperWorker();
    const TAKEN = "e".repeat(64);
    const first = dial(keeper, idbName);
    await unlockBrowserCustody(idbName, [ROUTE]);
    expect(await readKeystoreRecord(idbName, "secret-home"), "the mounted floor opens").toEqual(KEY);
    // RED EDGE: the next boot mounts a floor nobody admitted.
    first.dispose();
    const early = dial(keeper, idbName, IMAGE, TAKEN);
    expect(await early.session(), "no session over an unadmitted mounted floor").toBeNull();
    expect(early.refusal()?.split(":")[0]).toBe("pulama-floor-unadmitted");
    early.dispose();
    // THE TAKE'S PASS admits it at the surface's own pin, from the door that mounts the standing floor.
    const taking = dial(keeper, idbName);
    const askId = crypto.randomUUID();
    const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([askId, "hand", FLOOR_ACCEPT_ACT]))))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => { port1.postMessage({ passphrase: ROUTE.passphrase }); };
    const ticket = (await taking.route({ t: "ask", askId, kind: "hand", act: FLOOR_ACCEPT_ACT, digest }, port2))!;
    const pass = await taking.act<HandPass>("hand.prove", [ticket]);
    expect(await taking.act("floor.admit", [pass.pass, null, TAKEN])).toMatchObject({ reading: "admitted", nexus: null, floor: TAKEN });
    expect(taking.mirror().floors).toEqual([{ nexus: null, manifest: TAKEN }]);
    taking.dispose();
    const next = dial(keeper, idbName, IMAGE, TAKEN);
    expect(await readKeystoreRecord(idbName, "secret-home"), "the taken floor opens").toEqual(KEY);
    next.dispose();
    const back = dial(keeper, idbName);
    expect(await back.session(), "the floor the take left holds no pin now").toBeNull();
    expect(back.refusal()?.split(":")[0]).toBe("pulama-floor-unadmitted");
    back.dispose();
  });

  it("KW12b: at a bare floor (no slot tree yet) a hand pass needs the act's own words typed, and nothing else", async () => {
    const idbName = `keeper-worker-bare-${crypto.randomUUID()}`;
    const keeper = await keeperWorker();
    const client = dial(keeper, idbName);
    const route = async (act: string, say: string): Promise<KeeperRoute> => {
      const askId = crypto.randomUUID();
      const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([askId, "hand", act]))))].map((b) => b.toString(16).padStart(2, "0")).join("");
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => { port1.postMessage({ passphrase: say }); };
      return (await client.route({ t: "ask", askId, kind: "hand", act, digest }, port2))!;
    };
    expect(await refusal(client.act("hand.prove", [await route("shore remove", "yes")])), "other words").toBe("hand-words-differ");
    expect(await client.act<HandPass>("hand.prove", [await route("shore remove", "shore remove")])).toMatchObject({ act: "shore remove" });
  });

  it("KW13: the glass's rekey moves every tree the current passphrase opens; the old one opens nothing after", async () => {
    const { idbName } = await foundedStore();
    const keeper = await keeperWorker();
    const client = dial(keeper, idbName);
    await unlockBrowserCustody(idbName, [ROUTE]);
    const route = async (say: string, act = VAULT_REKEY_ACT): Promise<KeeperRoute> => {
      const askId = crypto.randomUUID();
      const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([askId, "hand", act]))))].map((b) => b.toString(16).padStart(2, "0")).join("");
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => { port1.postMessage({ passphrase: say }); };
      return (await client.route({ t: "ask", askId, kind: "hand", act, digest }, port2))!;
    };
    const NEW = "the glass's new passphrase";
    expect(await refusal(client.act("hand.rekey", [await route(ROUTE.passphrase), await route(NEW), await route("a typo")])), "a mismatched retype").toBe("rekey-route-mismatch");
    expect(await refusal(client.act("hand.rekey", [await route("not the passphrase"), await route(NEW), await route(NEW)])), "a wrong current passphrase").toBe("no-slot-opens");
    expect(await refusal(client.act("hand.rekey", [await route(ROUTE.passphrase, "shore remove"), await route(NEW), await route(NEW)])), "a route painted for another act").toBe("hand-ask-unpainted");
    expect((await proveCustodyRoute(idbName, [{ kind: "passphrase", passphrase: ROUTE.passphrase }])).reading, "nothing moved yet").toBe("opens");
    const current = await route(ROUTE.passphrase);
    const moved = await client.act<{ trees: Array<{ tree: string; reading: string }> }>("hand.rekey", [current, await route(NEW), await route(NEW)]);
    expect(moved.trees.filter((t) => t.reading === "rekeyed").map((t) => t.tree)).toContain("place");
    expect(JSON.stringify(moved), "no route byte rides the answer").not.toContain(NEW);
    expect(await refusal(client.act("hand.rekey", [current, await route(NEW), await route(NEW)])), "the tickets spent").toBe("needs-the-human");
    expect((await proveCustodyRoute(idbName, [{ kind: "passphrase", passphrase: ROUTE.passphrase }])).reading, "the old passphrase opens nothing").toBe("no-slot-opens");
    expect((await proveCustodyRoute(idbName, [{ kind: "passphrase", passphrase: NEW }])).reading, "the new one opens").toBe("opens");
  });

  it("KW14: a wear rests the face at the keeper's own worn record; a reloaded keeper answers it at the open, ahead of any unlock", async () => {
    const { idbName } = await foundedStore();
    const keeper = await keeperWorker();
    const first = dial(keeper, idbName);
    await first.opened;
    expect(first.mirror().worn, "CONTROL: no wear ever landed on this store").toBeUndefined();
    expect(await unlockBrowserCustody(idbName, [ROUTE])).toMatchObject({ reading: "opens" });
    const session = await first.session();
    expect(session, "the unlocked keeper serves a session").not.toBeNull();
    // A RELOAD IN THE GAP: the record's store stands held, so the wear's write waits. An answer ahead of that write would let a
    // page reload with no worn face kept. The malformed ask behind it answers in order, so an early answer would land first.
    const release = await holdWornStore();
    let answered = false;
    const wear = session!.ask("face.worn", { ordinal: 0 }).then(() => { answered = true; });
    await expect(session!.ask("face.worn", { ordinal: -1 })).rejects.toThrow();
    expect(answered, "the wear answers only once its record rests").toBe(false);
    release();
    await wear;
    expect(await readBrowserWornRecord(idbName), "the wear rests in the keeper's own database")
      .toEqual({ ordinal: 0, group: await faceGroupDigest("group-a") });
    first.dispose();

    // THE PAGE RELOADED: a fresh keeper worker, its place locked, answers the vessel's open with the face last worn.
    const reloaded = await keeperWorker();
    const second = dial(reloaded, idbName);
    await second.opened;
    expect(browserCustodyUnlocked(idbName), "the reloaded keeper holds the place locked").toBe(false);
    expect(second.mirror().worn, "the reloaded keeper remembers h0 worn").toBe(0);

    // CONTROL: a record whose digest the index no longer names at its ordinal names no face.
    const other = await foundedStore();
    await writeBrowserWornRecord(other.idbName, { ordinal: 0, group: "not-this-face" });
    const third = dial(await keeperWorker(), other.idbName);
    await third.opened;
    expect(third.mirror().worn, "a stale record names no face").toBeUndefined();
  });

  it("KW15: a store that will not open says why at the open, and every act behind it hears the same reason", async () => {
    const idbName = `kw15-${crypto.randomUUID()}`;
    await new Promise<void>((resolve, reject) => {   // a newer build left this database at a version no keeper here opens
      const ask = indexedDB.open(idbName, 99);
      ask.onsuccess = () => { ask.result.close(); resolve(); };
      ask.onerror = () => { reject(ask.error!); };
    });
    const client = dial(await keeperWorker(), idbName), early = client.act("face.lock", ["group-a"]).then(() => "landed", (e: Error) => e.name);
    const open = await client.opened.then(() => null, (e: Error) => e);
    expect(open?.name, "the browser's own reason crosses").toBe("VersionError");
    expect(await early, "an act asked ahead of the answer hears it").toBe("VersionError");
    await expect(client.act("face.lock", ["group-a"]), "and one asked after it").rejects.toThrow(open!.message);
  });
});

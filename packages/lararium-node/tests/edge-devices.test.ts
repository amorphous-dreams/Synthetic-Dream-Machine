/**
 * edge-devices — a lost device loses its seat by the face's card, on a founded house's own store.
 *
 * The house founds for real and its hive seats two more devices, a phone and a tablet, each a hive of its own in this process.
 *
 *   D1  a name finds its device; an unknown name, a shared name and a key-shaped name refuse in words.
 *   D2  the act ends the phone's seat: a later word opens on the laptop and on the tablet that slept through it, never on the
 *       phone; an earlier word still opens on both. The closed key rests in the face's record, and the next backup carries it.
 *   D3  cut after any step, the same act finishes; once it finished, it asks for no card.
 *   D5  the same act ends the lost phone's seat at another person's Nexus, and a run cut before that finishes there.
 *   D4  a route typed in place of the card, and another person's card, move nothing.
 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
seatSuiteWard();
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import type { Repo } from "@automerge/automerge-repo";
import { Hive, type HiveRest } from "@lararium/keyhive/hive";
import { seatSiblingsAbroad, standSeatAbroad } from "@lararium/keyhive/face-abroad-seats";
import { hex } from "@lararium/mesh/crypto";
import { sayDeviceAbroad } from "@lararium/mesh/face-abroad";
import { base64ToBytes, bytesToBase64 } from "@lararium/mesh/keeper-wire";
import { faceWays } from "../src/nexus-seats.js";
import { faceDevicesRecord } from "@lararium/mesh/face-devices-record";
import * as record from "@lararium/mesh/face-devices-record";
import { closedCircleOf } from "@lararium/mesh/face-devices";
import { deviceKeyNamed, EdgeDeviceError, runEndDeviceSeat, runFaceDevices, runNameDevice } from "../src/commands/edge-devices.js";
import * as init from "../src/commands/init.js";
import { faceCircleHere } from "../src/face-circle-here.js";
import { loadIdentityAnchors } from "../src/identity-anchors.js";
import { ownedStore, vesselPlace } from "../src/owned-store.js";
import { larDataDir, larSealHome } from "../src/vessel-paths.js";
import { wardCardCredential, wardCardOf, wardCredential } from "../src/ward-credential.js";
import { seatedCustody, unseatCustody } from "../src/custody-seat.js";
import { direct } from "./direct-store.js";
import { foundDirect, seatSeedCharter, TEST_PASSPHRASE } from "./found-route.js";
import { hiveHere } from "./support/face-circle-here.js";
import { grownFace, testFaceCard } from "./support/test-face-card.js";

const GENESIS = join(import.meta.dirname, "..", "..", "..", "genesis"), foundFace = direct(init.runFoundTheFace);
const prior = process.env["LAR_ROOT"];
let root = "";
afterEach(async () => {
  vi.restoreAllMocks();
  const holder = seatedCustody();
  if (holder) { await holder.lock(); unseatCustody(holder); }
  if (prior === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = prior;
  rmSync(root, { recursive: true, force: true });
});

const rest = (archive: Uint8Array | null = null): HiveRest => ({ read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); } });
const said = (word: string): Uint8Array => new TextEncoder().encode(word);
const reads = async (hive: Hive, store: string, bytes: Uint8Array): Promise<string | null> => { const word = await hive.open(store, bytes).catch(() => null); return word && new TextDecoder().decode(word.plain); };

/** A founded house, its face lit, with a phone and a tablet seated in the face's circle. */
async function household<T>(act: (h: { repo: Repo; laptop: Hive; phone: Hive; tablet: Hive; group: string; store: string; card: () => ReturnType<typeof wardCardCredential> }) => Promise<T>): Promise<T> {
  root = mkdtempSync(join(tmpdir(), "lar-edge-devices-"));
  process.env["LAR_ROOT"] = root;
  cpSync(GENESIS, join(root, "genesis"), { recursive: true });
  await foundDirect({ storageDir: larDataDir(), genesisDir: join(root, "genesis") });
  await seatSeedCharter({ name: "devices-keeper" });
  await foundFace({ genesisDir: join(root, "genesis"), handleIndex: 0 });
  return ownedStore(larDataDir(), await vesselPlace(), async (repo) => {
    const anchors = (await loadIdentityAnchors(0))!, group = anchors.personaGroupId, { hive: laptop } = await hiveHere(repo, 0);
    const [phone, tablet] = await Promise.all([81, 82].map((n) => Hive.open({ seed: async () => new Uint8Array(32).fill(n), rest: rest() }))) as [Hive, Hive];
    for (const one of [phone, tablet]) { await laptop.meet(await one.card()); await one.meet(await laptop.card()); await laptop.seat(group, one.id, "edit"); }
    const store = await laptop.storeBorn(group);
    for (const one of [phone, tablet]) await one.hear(await laptop.eventsFor(one.id));
    const grown = grownFace(anchors.signerDid!.toLowerCase().replace(/^0x/, ""));
    return act({ repo, laptop, phone, tablet, group, store, card: () => wardCardCredential({ rootSeed: hex(grown.root.seed), circleSeed: hex(grown.circle.seed) }) });
  });
}
const refusal = async (p: Promise<unknown>): Promise<string> => p.then(() => "LANDED", (e: unknown) => { if (!(e instanceof EdgeDeviceError)) throw e; return e.message; });

test("D1 — a name finds its device, and what no one device answers to refuses in words", async () => {
  await household(async ({ repo, phone, tablet }) => {
    await runNameDevice({ repo, name: "Desk  laptop" });
    await runNameDevice({ repo, name: "blue phone", device: phone.id });
    const { devices } = await runFaceDevices({ repo });
    expect(devices.map((d) => [d.name, d.here, d.seated, d.aside]).sort()).toEqual([["Desk laptop", true, true, false], ["blue phone", false, true, false], [undefined, false, true, false]].sort());
    expect(await deviceKeyNamed({ repo }, "Blue Phone")).toBe(phone.id);
    expect(await deviceKeyNamed({ repo }, "ab".repeat(32)), "a key passes as spelled").toBe("ab".repeat(32));
    const unknown = await refusal(deviceKeyNamed({ repo }, "red phone"));
    expect(unknown).toContain('no device of this face goes by "red phone"');
    expect(unknown).toContain(`blue phone · ${phone.id}`);
    expect(await refusal(runNameDevice({ repo, name: "BLUE PHONE", device: tablet.id }))).toContain("another device goes by");
    expect(await refusal(runNameDevice({ repo, name: "cd".repeat(32) }))).toContain("never as a key");
  });
});

test("D2 — the card ends the lost phone's seat, and the tablet that slept hears it later", async () => {
  await household(async ({ repo, laptop, phone, tablet, group, store, card }) => {
    await runNameDevice({ repo, name: "blue phone", device: phone.id });
    const before = await laptop.seal(store, said("before the loss"));
    // The phone alone let one guest in; the laptop vouched for another the phone let in too.
    const [lone, both] = await Promise.all([83, 84].map((n) => Hive.open({ seed: async () => new Uint8Array(32).fill(n), rest: rest() }))) as [Hive, Hive];
    for (const one of [lone, both]) { for (const own of [laptop, phone]) await own.meet(await one.card()); await phone.seat(store, one.id, "read"); }
    await laptop.hear(await phone.eventsFor(laptop.id)); await laptop.seat(store, both.id, "read");
    const founded = (await loadIdentityAnchors(0))!.circle!, ward = card()!;
    const end = await runEndDeviceSeat({ repo, sealHome: larSealHome(), device: "blue phone", ward });
    expect([end.did, end.device.key, end.device.aside, end.device.seated]).toEqual(["ended", phone.id, true, false]);
    expect(end.stays.map((d) => d.key).sort()).toEqual([laptop.id, tablet.id].sort());
    expect(end.went, "the act names whoever left, and only them").toEqual([{ guest: lone.id, face: null }]);
    expect([(await laptop.seats(store)).has(lone.id), (await laptop.seats(store)).has(both.id)]).toEqual([false, true]);
    expect(wardCardOf(ward), "the card's keys leave memory with the act").toBeNull();

    const after = await laptop.seal(store, said("past the loss"));
    await tablet.hear(await laptop.eventsFor(tablet.id)); await phone.hear(await laptop.eventsFor(phone.id));
    for (const stay of [laptop, tablet]) {
      expect(await reads(stay, store, before.bytes)).toBe("before the loss");
      expect(await reads(stay, store, after.bytes)).toBe("past the loss");
    }
    expect(await reads(phone, store, after.bytes)).toBeNull();
    expect(await reads(phone, store, before.bytes), "an old word stays readable on the lost device").toBe("before the loss");

    const kept = closedCircleOf((await faceDevicesRecord(repo, group)).doc())!;
    expect(kept.key).toBe(founded.key);
    expect(kept.archive).not.toBe(founded.archive);
    const backup = await faceCircleHere(repo, 0, (await hiveHere(repo, 0)).key);
    expect("lacks" in backup ? backup.lacks : backup.circle.archive).toBe(kept.archive);
  });
});

test("D3 — cut after any step, the same act finishes, and a finished one asks for no card", async () => {
  await household(async ({ repo, laptop, phone, tablet, group, card }) => {
    const act = (ward = card()!) => runEndDeviceSeat({ repo, sealHome: larSealHome(), device: phone.id, ward });
    // Cut between the set-aside and the record.
    const keep = vi.spyOn(record, "keepClosedCircle").mockRejectedValueOnce(new Error("cut before the record"));
    await expect(act()).rejects.toThrow("cut before the record");
    expect((await runFaceDevices({ repo })).devices.find((d) => d.key === phone.id)).toMatchObject({ aside: true, seated: true });
    // Cut between the record and the hearing.
    const hear = vi.spyOn(laptop, "hear").mockRejectedValueOnce(new Error("cut before the hearing"));
    await expect(act()).rejects.toThrow("cut before the hearing");
    expect(closedCircleOf((await faceDevicesRecord(repo, group)).doc())).not.toBeNull();
    hear.mockRestore(); keep.mockRestore();
    expect((await act()).did).toBe("ended");
    expect((await laptop.seats(group)).has(phone.id)).toBe(false);
    expect((await laptop.seats(group)).has(tablet.id)).toBe(true);
    expect((await runEndDeviceSeat({ repo, sealHome: larSealHome(), device: phone.id })).did).toBe("already-ended");
  });
});

test("D5 — the card ends the lost phone's seat at another person's Nexus too, and a run cut before that finishes there", async () => {
  await household(async ({ repo, laptop, phone, tablet, group, card }) => {
    const nexus = `nexus-${"ab".repeat(32)}`, ports = (await faceWays(repo, group, laptop.id)).at(nexus);
    const home = (await standSeatAbroad(ports, { cardKey: (await loadIdentityAnchors(0))!.circle!.key }))!;
    const away = await Promise.all([[phone, 91], [tablet, 92]].map(async ([device, n]) => {
      const hive = await Hive.open({ seed: async () => new Uint8Array(32).fill(n as number), rest: rest() }), held = bytesToBase64(await hive.card());
      await ports.record.say((draft) => { sayDeviceAbroad(draft, nexus, (device as Hive).id, { home: hive.id, card: held }); });
      return hive;
    })) as [Hive, Hive];
    await seatSiblingsAbroad(ports, home);
    const [phoneAway, tabletAway] = away, news = (hive: Hive) => ports.record.read().news.filter((one) => one.home === hive.id).flatMap(({ events }) => events.map(base64ToBytes));
    for (const hive of away) { await hive.hear(news(hive)); expect((await home.hive.seats(home.circle)).has(hive.id)).toBe(true); }
    const store = await home.hive.storeBorn(home.circle);
    for (const hive of away) await hive.hear(await home.hive.eventsFor(hive.id));

    const act = () => runEndDeviceSeat({ repo, sealHome: larSealHome(), device: phone.id, ward: card()! });
    const hear = vi.spyOn(home.hive, "hear").mockRejectedValueOnce(new Error("cut before the far seat"));
    await expect(act()).rejects.toThrow("cut before the far seat");
    hear.mockRestore();
    expect((await laptop.seats(group)).has(phone.id)).toBe(false);
    expect((await home.hive.seats(home.circle)).has(phoneAway.id), "setup: the far seat still stands").toBe(true);
    expect(await refusal(runEndDeviceSeat({ repo, sealHome: larSealHome(), device: phone.id })), "what still stands asks for the card").toContain("only the face's recovery card");
    expect((await act()).did).toBe("ended");
    expect([...(await home.hive.seats(home.circle)).keys()]).toEqual(expect.arrayContaining([home.key, tabletAway.id]));
    expect((await home.hive.seats(home.circle)).has(phoneAway.id)).toBe(false);
    expect((await act()).did).toBe("already-ended");

    const later = await home.hive.seal(store, said("past the loss"));
    await tabletAway.hear(news(tabletAway)); await tabletAway.hear(await home.hive.eventsFor(tabletAway.id)); await phoneAway.hear(await home.hive.eventsFor(phoneAway.id));
    expect(await reads(tabletAway, store, later.bytes)).toBe("past the loss");
    expect(await reads(phoneAway, store, later.bytes)).toBeNull();
    // The phone says its card again, and nobody seats it: the face's first circle no longer counts it.
    await ports.record.say((draft) => { sayDeviceAbroad(draft, nexus, phone.id, { home: phoneAway.id, card: "" }); });
    await seatSiblingsAbroad(ports, home);
    expect((await home.hive.seats(home.circle)).has(phoneAway.id)).toBe(false);
  });
});

test("D4 — neither a typed route nor another person's card moves anything", async () => {
  await household(async ({ repo, laptop, phone, group }) => {
    const act = (ward: ReturnType<typeof wardCardCredential>) => runEndDeviceSeat({ repo, sealHome: larSealHome(), device: phone.id, ...(ward ? { ward } : {}) });
    expect(await refusal(act(wardCredential([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }])))).toContain("only the face's recovery card ends a seat");
    const other = await testFaceCard(7);
    await expect(act(wardCardCredential({ rootSeed: hex(other.root.seed), circleSeed: hex(other.circle.seed) }))).rejects.toThrow("this card grows another root");
    expect(await refusal(runEndDeviceSeat({ repo, sealHome: larSealHome(), device: laptop.id }))).toContain("the device you type on");
    expect((await runFaceDevices({ repo })).devices.find((d) => d.key === phone.id)).toMatchObject({ aside: false, seated: true });
    expect((await laptop.seats(group)).has(phone.id)).toBe(true);
    expect(wardCardCredential({ rootSeed: "ab".repeat(32), circleSeed: "cd".repeat(32), words: "x" }), "a card's keys and nothing beside them").toBeNull();
  });
});

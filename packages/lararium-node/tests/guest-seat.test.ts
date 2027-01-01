/**
 * guest-seat — the card ends a guest another device of the face let in, on a founded house's own store.
 *
 * The house founds for real. A phone and a tablet sit in the face's circle, each a hive of its own in this process, and the phone alone
 * seats Ben, whose circle and hive belong to somebody else.
 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
seatSuiteWard();
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import type { Repo } from "@automerge/automerge-repo";
import { foundCircle } from "@lararium/keyhive";
import { Hive, type HiveRest } from "@lararium/keyhive/hive";
import { SeatNeedsCard, unseatOnLocks } from "@lararium/keyhive/share-seat";
import { hex } from "@lararium/mesh/crypto";
import { runEndGuestSeat } from "../src/commands/guest-seat.js";
import * as init from "../src/commands/init.js";
import { loadIdentityAnchors } from "../src/identity-anchors.js";
import { ownedStore, vesselPlace } from "../src/owned-store.js";
import { larDataDir } from "../src/vessel-paths.js";
import { wardCardCredential, wardCardOf } from "../src/ward-credential.js";
import { seatedCustody, unseatCustody } from "../src/custody-seat.js";
import { direct } from "./direct-store.js";
import { foundDirect, seatSeedCharter } from "./found-route.js";
import { hiveHere } from "./support/face-circle-here.js";
import { grownFace } from "./support/test-face-card.js";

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

/** Ben, a person of another house: a hive in a circle of their own, met by every device of this face. */
async function guestOf(devices: readonly Hive[]): Promise<{ hive: Hive; circle: string }> {
  const hive = await Hive.open({ seed: async () => new Uint8Array(32).fill(91), rest: rest() });
  const circle = (await foundCircle(new Uint8Array(32).fill(92), hive)).groupId.replace(/^0x/, "").toLowerCase();
  for (const one of devices) { await one.meet(await hive.card()); await hive.meet(await one.card()); await one.hear(await hive.eventsFor(hive.id)); }
  return { hive, circle };
}

test("a guest the phone let in leaves by the card typed at the laptop: a later word stays shut to them, an earlier one stays read, and the tablet hears it later", async () => {
  await household(async ({ repo, laptop, phone, tablet, store, card }) => {
    const ben = await guestOf([laptop, phone, tablet]), ask = { repo, guest: ben.circle, locks: [store] };
    await phone.seat(store, ben.circle, "read");
    for (const one of [laptop, tablet, ben.hive]) await one.hear(await phone.eventsFor(one.id));
    const before = await laptop.seal(store, said("before"));
    await ben.hive.hear(await laptop.eventsFor(ben.hive.id)); expect(await reads(ben.hive, store, before.bytes)).toBe("before");

    await expect(unseatOnLocks(laptop, [store], ben.circle), "the laptop cannot end it alone").rejects.toBeInstanceOf(SeatNeedsCard);
    await expect(runEndGuestSeat(ask)).rejects.toThrow("recovery card");
    expect((await laptop.seats(store)).has(ben.circle)).toBe(true);

    const ward = card()!;
    expect(await runEndGuestSeat({ ...ask, ward })).toEqual({ did: "ended", went: 0, others: true });
    expect(wardCardOf(ward), "the card's keys leave memory with the act").toBeNull();
    const after = await laptop.seal(store, said("after"));
    await ben.hive.hear(await laptop.eventsFor(ben.hive.id)); await tablet.hear(await laptop.eventsFor(tablet.id));
    expect([await reads(ben.hive, store, before.bytes), await reads(ben.hive, store, after.bytes)]).toEqual(["before", null]);
    expect([await reads(tablet, store, after.bytes), (await tablet.seats(store)).has(ben.circle)]).toEqual(["after", false]);
    expect(await runEndGuestSeat(ask), "run twice, it asks for no card").toMatchObject({ did: "already-ended" });
  });
});

test("another person's card, and an ask that names a device, end nothing", async () => {
  await household(async ({ repo, laptop, phone, tablet, store, card }) => {
    const ben = await guestOf([laptop, phone]);
    await phone.seat(store, ben.circle, "read"); await laptop.hear(await phone.eventsFor(laptop.id));
    const stranger = wardCardCredential({ rootSeed: "1a".repeat(32), circleSeed: "2b".repeat(32) })!;
    await expect(runEndGuestSeat({ repo, guest: ben.circle, locks: [store], ward: stranger })).rejects.toThrow("the seat still stands");
    const group = (await loadIdentityAnchors(0))!.personaGroupId.replace(/^0x/, "").toLowerCase();
    await expect(runEndGuestSeat({ repo, guest: group, locks: [store], ward: card()! })).rejects.toThrow("guest-is-a-device");
    expect((await laptop.seats(store)).has(ben.circle)).toBe(true); expect((await laptop.seats(group)).has(tablet.id)).toBe(true);
  });
});

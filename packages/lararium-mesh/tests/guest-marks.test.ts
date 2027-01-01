/**
 * Ana's devices hear what she said of a guest at any of them, each in its own time, and each keeps what it heard.
 * Law: lar:///ha.ka.ba/lares/api/pono/kapae#/accretion
 */
import { afterEach, expect, test } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import * as ed from "@noble/ed25519";
import { edgeKapaeActsFromBoard } from "../src/edge-kapae.js";
import { faceDevicesRecord } from "../src/face-devices-record.js";
import { readGuestMark } from "../src/guest-edge.js";
import { hearGuestActs, sayOfGuest } from "../src/guest-marks.js";

const hex = (bytes: Uint8Array): string => Buffer.from(bytes).toString("hex");
const GROUP = "ab".repeat(32), AT = { wiki: "id-gardengardengardengardenga", guest: "be".repeat(32) };
const stood: Repo[] = [];
afterEach(async () => { for (const repo of stood.splice(0)) await repo.shutdown(); });
const device = async (fill: number) => {
  const seed = new Uint8Array(32).fill(fill), repo = new Repo({}); stood.push(repo);
  return { repo, key: hex(await ed.getPublicKeyAsync(seed)), sign: async (bytes: Uint8Array) => hex(await ed.signAsync(bytes, seed)) };
};
type Device = Awaited<ReturnType<typeof device>>;
const at = (one: Device, devices: readonly Device[]) => ({ repo: one.repo, group: GROUP, device: one.key, devices: devices.map(({ key }) => key) });
const says = (one: Device, away: boolean, devices: readonly Device[]) => sayOfGuest(at(one, devices), { ...AT, away, sign: one.sign });
const hears = async (one: Device, devices: readonly Device[]) => readGuestMark(await hearGuestActs(at(one, devices)), AT);
/** Two devices link, and each record takes in the other's. */
const meet = async (a: Device, b: Device): Promise<void> => {
  const [one, two] = [await faceDevicesRecord(a.repo, GROUP), await faceDevicesRecord(b.repo, GROUP)];
  await one.merge(two); await two.merge(one);
};

test("the phone sends a guest away; the laptop hears it at their next meeting and may ask them back", async () => {
  const phone = await device(1), laptop = await device(2), both = [phone, laptop];
  expect((await says(phone, true, both)).away).toBe(true);
  expect((await hears(laptop, both)).away, "the laptop has heard nothing yet").toBe(false);
  await meet(phone, laptop);
  expect(await hears(laptop, both)).toMatchObject({ away: true, apart: false });
  expect((await says(laptop, false, both)).away).toBe(false);
  await meet(phone, laptop);
  expect(await hears(phone, both)).toMatchObject({ away: false, apart: false });
});

test("invited at the laptop and sent away at the phone, neither hearing the other: the guest stays away, and both devices say so", async () => {
  const phone = await device(1), laptop = await device(2), both = [phone, laptop];
  await says(laptop, false, both); await says(phone, true, both);
  await meet(phone, laptop);
  for (const one of both) expect(await hears(one, both)).toMatchObject({ away: true, apart: true });
});

test("a word said twice signs one act", async () => {
  const phone = await device(1);
  await says(phone, true, [phone]); await says(phone, true, [phone]);
  expect(edgeKapaeActsFromBoard((await faceDevicesRecord(phone.repo, GROUP)).doc())).toHaveLength(1);
});

test("a device set aside goes on counting for what was heard in time, and for nothing it says afterwards", async () => {
  const phone = await device(1), lost = await device(2), both = [phone, lost];
  await says(lost, true, both); await meet(phone, lost); await hears(phone, both);
  expect((await hears(phone, [phone])).away, "the guest it sent away stays away").toBe(true);
  await says(lost, false, both); await meet(phone, lost);
  expect((await hears(phone, [phone])).away, "a thief asks the guest back to no effect").toBe(true);
  expect((await hears(phone, both)).away, "CONTROL: before the setting aside the same word lifts").toBe(false);
});

test("an act somebody strikes from the record comes back at the next reading", async () => {
  const phone = await device(1);
  await says(phone, true, [phone]);
  const record = await faceDevicesRecord(phone.repo, GROUP);
  await record.change((doc) => { for (const key of Object.keys(doc.tiddlers)) delete doc.tiddlers[key]; });
  expect((await hears(phone, [phone])).away).toBe(true);
  expect(edgeKapaeActsFromBoard(record.doc())).toHaveLength(1);
});

/**
 * edge-devices: this node's shore for the devices of one face (`@lararium/keyhive/lost-device` holds the order that ends a lost one). The
 * person's own process grows two keys off the card; they reach this act behind a one-use ticket (`wardCardCredential`) and zero-fill as
 * it settles. The card's words never leave that process.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/kapae#/keys
 */
import type { Repo } from "@automerge/automerge-repo";
import { devicesNamed, readDeviceName, writeDeviceName } from "@lararium/mesh/face-devices";
import { landOn } from "@lararium/mesh/land-on";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { devicesHere, deviceNamed, EdgeDeviceError, endLostDevice, listedDevices, spelledDevice, type FaceDevice } from "@lararium/keyhive/lost-device";
import { homesOf } from "@lararium/keyhive/repo-homes";
import { resolveFace } from "../face-selector.js";
import { loadIdentityAnchors } from "../identity-anchors.js";
import { loadFaceAtomOfGroup } from "../face-atom-store.js";
import { faceOfGroup } from "../dial-presentation.js";
import { faceWays, passSiblings } from "../nexus-seats.js";
import { asksWaiting, waitingLine } from "../pass-abroad.js";
import { spendWardCard, wardCardOf, type WardCredential } from "../ward-credential.js";
import { fleetLineageForVessel } from "../fleet-lineage.js";
import type { WornFleet } from "./edge-seats.js";

export { EdgeDeviceError, type FaceDevice };

const bare = (key: string): string => key.trim().toLowerCase().replace(/^0x/, "");

export interface FaceDevices { readonly prefix: string; readonly devices: readonly FaceDevice[]; /** What a person still owes this device, each as one sentence. */ readonly waits: readonly string[] }

interface At { readonly repo: Repo; readonly face?: number; readonly worn?: WornFleet }

/** The face a person acts as here: its keys, its home, its devices and their names. */
export async function standing(at: At) {
  const face = await resolveFace(at.face), anchors = await loadIdentityAnchors(face), atom = anchors && await loadFaceAtomOfGroup(anchors.personaGroupId);
  if (!anchors?.signerDid || !anchors.personaKelPrefix || !atom) throw new EdgeDeviceError("this device holds no such face; wear one of yours first (`lares wear`).");
  const group = anchors.personaGroupId, here = bare(faceAtomKeyFromSeed(atom, group).key), home = homesOf(at.repo).hives.face(here);
  if (!home) throw new EdgeDeviceError("the face rests locked here: stand the house and unlock it (`lares up`), then run this again.");
  const fleetRoot = bare(anchors.signerDid), devices = await devicesHere({
    repo: at.repo, group, device: here, fleetRoot, anchored: anchors.circle, home,
    ways: () => faceWays(at.repo, group, here), lineage: () => fleetLineageForVessel(at.repo, fleetRoot),
  });
  return { face, anchors, group, here, home, devices, record: devices.record, names: devices.names, seats: devices.seats, device: devices.device };
}

export async function runFaceDevices(at: At): Promise<FaceDevices> {
  const s = await standing(at);
  return { prefix: s.anchors.personaKelPrefix!, devices: listedDevices(s.devices), waits: asksWaiting((await faceWays(at.repo, s.group, s.here)).all(), s.here).map(waitingLine) };
}

/** Give each device of the face that waits for one a pass of its own to the Nexuses the face joined (`pass-abroad`). */
export async function runPassDevices(at: At & { readonly ward?: WardCredential }): Promise<{ readonly passed: number }> {
  const s = await standing(at);
  return { passed: await passSiblings(at.repo, s.group, s.here, at.ward) };
}

/** The one device a person's word means, and the face whose card ends its seat. */
export async function runFaceDevice(at: At & { readonly device: string }): Promise<{ readonly prefix: string; readonly device: FaceDevice }> {
  const s = await standing(at);
  return { prefix: s.anchors.personaKelPrefix!, device: deviceNamed(s.devices, at.device) };
}

/** The key a person's word for a device means: a key passes as spelled, a name reads off the face's own record. */
export async function deviceKeyNamed(at: At, word: string | undefined): Promise<string | undefined> {
  return word === undefined || /^(0x)?[0-9a-f]{64}$/i.test(word.trim()) ? word : deviceNamed((await standing(at)).devices, word).key;
}

/** Give a device a name its face's other devices read too; none named, this device takes it. */
export async function runNameDevice(at: At & { readonly name: string; readonly device?: string }): Promise<{ readonly device: FaceDevice }> {
  const s = await standing(at), name = readDeviceName(at.name);
  if (name === null) throw new EdgeDeviceError("a device's name reads as one short line, up to 60 letters, and never as a key.");
  const key = at.device === undefined ? [...s.seats].find((k) => s.device(k).here) : deviceNamed(s.devices, at.device).key;
  if (key === undefined) throw new EdgeDeviceError("this device holds no seat in the face yet; name it once it does.");
  const other = devicesNamed(name, s.names).find((k) => k !== key);
  if (other !== undefined) throw new EdgeDeviceError(`another device goes by "${name}" already: ${spelledDevice(s.device(other))}`);
  await landOn(s.record, (draft) => writeDeviceName(draft, key, name));
  await at.repo.flush([s.record.documentId]);
  return { device: { ...s.device(key), name } };
}

/** Somebody the lost device alone had let in. `face` names one of this house's own; a guest from elsewhere reads as null. */
export interface GuestWent { readonly guest: string; readonly face: number | null }
export interface SeatEnded { readonly device: FaceDevice; readonly did: "ended" | "already-ended"; readonly stays: readonly FaceDevice[]; readonly went: readonly GuestWent[] }

export async function runEndDeviceSeat(at: At & { readonly device: string; readonly ward?: WardCredential }): Promise<SeatEnded> {
  try {
    const ended = await endLostDevice((await standing(at)).devices, at.device, () => wardCardOf(at.ward));
    return { ...ended, went: await Promise.all(ended.went.map(async (guest) => ({ guest, face: await faceOfGroup(guest) ?? await faceOfGroup(`0x${guest}`) }))) };
  } finally { spendWardCard(at.ward); }
}

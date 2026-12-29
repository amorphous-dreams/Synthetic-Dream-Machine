/**
 * edge-devices: the devices of one face as a person speaks of them, and the act that ends a lost one's seat for good.
 *
 * THE CARD ENDS A SEAT, and no device does (kapae#/keys). The person's own process grows two keys off the card; they reach this
 * act behind a one-use ticket (`wardCardCredential`) and zero-fill as it settles. The card's words never leave that process.
 *
 * FIVE STEPS, IN ONE ORDER, SO A RUN CUT ANYWHERE FINISHES ON THE NEXT:
 *   1. the lost device stands aside on the fleet's board, so nobody hands it another word;
 *   2. the circle key wakes, ends the seat and closes, all in memory;
 *   3. the closed key rests in the face's own record, where every device and the next backup find it;
 *   4. this device's hive hears the end, then tells every linked device; one that slept hears it at its next link.
 *   5. at each other Nexus the face went to, the same card ends the seat of the lost device's home there (`face-abroad-seats`), and
 *      the face's record forgets that home as the act's last word.
 * The seat, read off this device's hive, tells a finished step 4 from a stopped one; a home the record still names tells of step 5.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/kapae#/keys
 */
import type { Repo } from "@automerge/automerge-repo";
import { deviceEdgeId } from "@lararium/mesh/dyad";
import { devicesNamed, deviceNamesOf, readDeviceName, writeDeviceName } from "@lararium/mesh/face-devices";
import { base64ToBytes, bytesToBase64 } from "@lararium/mesh/keeper-wire";
import { landOn } from "@lararium/mesh/land-on";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { endSeat } from "@lararium/keyhive";
import { CircleAbroadShut, endSeatAbroad, standSeatAbroad } from "@lararium/keyhive/face-abroad-seats";
import { NexusSeatWaits } from "@lararium/keyhive/nexus-home";
import { homesOf } from "@lararium/keyhive/repo-homes";
import { resolveFace } from "../face-selector.js";
import { loadIdentityAnchors } from "../identity-anchors.js";
import { loadFaceAtomOfGroup } from "../face-atom-store.js";
import { closedCirclesOf, faceDevicesRecord, keepClosedCircle } from "@lararium/mesh/face-devices-record";
import { faceWays, passSiblings } from "../nexus-seats.js";
import { asksWaiting, waitingLine } from "../pass-abroad.js";
import { spendWardCard, wardCardOf, type WardCredential } from "../ward-credential.js";
import { runEdgeKapae } from "./edge-kapae-cmd.js";
import { runEdgeSeatFacts, type WornFleet } from "./edge-seats.js";

export class EdgeDeviceError extends Error {}

const bare = (key: string): string => key.trim().toLowerCase().replace(/^0x/, "");

export interface FaceDevice {
  readonly key:    string;
  readonly name?:  string;
  /** The device that answers. */
  readonly here:   boolean;
  readonly aside:  boolean;
  readonly seated: boolean;
}
export interface FaceDevices { readonly prefix: string; readonly devices: readonly FaceDevice[]; /** What a person still owes this device, each as one sentence. */ readonly waits: readonly string[] }

interface At { readonly repo: Repo; readonly face?: number; readonly worn?: WornFleet }

async function standing(at: At) {
  const face = await resolveFace(at.face), anchors = await loadIdentityAnchors(face), atom = anchors && await loadFaceAtomOfGroup(anchors.personaGroupId);
  if (!anchors?.signerDid || !anchors.personaKelPrefix || !atom) throw new EdgeDeviceError("this device holds no such face; wear one of yours first (`lares wear`).");
  const group = anchors.personaGroupId, here = bare(faceAtomKeyFromSeed(atom, group).key), home = homesOf(at.repo).hives.face(here);
  if (!home) throw new EdgeDeviceError("the face rests locked here: stand the house and unlock it (`lares up`), then run this again.");
  const fleetRoot = bare(anchors.signerDid), record = await faceDevicesRecord(at.repo, group), names = deviceNamesOf(record.doc());
  const facts = (await runEdgeSeatFacts({ repo: at.repo, fleetRoot, ...(at.worn ? { worn: at.worn } : {}) })).fleets[0]!;
  const aside = new Set(facts.edges.filter((e) => e.aside).map((e) => e.edgeId)), circleKey = anchors.circle ? bare(anchors.circle.key) : null;
  const seats = new Set([...(await home.hive.seats(group)).keys()].map(bare).filter((key) => key !== circleKey));
  const device = (key: string): FaceDevice => {
    const name = names.get(key);
    return { key, ...(name !== undefined ? { name } : {}), here: key === here, aside: aside.has(deviceEdgeId(fleetRoot, key)), seated: seats.has(key) };
  };
  return { face, anchors, group, here, home, record, names, seats, device };
}
type Standing = Awaited<ReturnType<typeof standing>>;

const listed = (s: Standing): readonly FaceDevice[] => [...new Set([...s.seats, ...s.names.keys()])].sort().map(s.device);
const spelled = (d: FaceDevice): string => `${d.name ?? "(no name yet)"} · ${d.key}${d.here ? " · this device" : ""}${d.seated ? d.aside ? " · set aside" : "" : " · ended"}`;

function named(s: Standing, word: string): FaceDevice {
  const found = devicesNamed(word, s.names).map(s.device).filter((d) => d.seated || d.aside || d.name !== undefined);
  if (found.length === 1) return found[0]!;
  throw new EdgeDeviceError(`${found.length === 0 ? `no device of this face goes by "${word}"` : `${found.length} devices go by "${word}", so name yours by its key`}. Its devices:\n${listed(s).map((d) => `  ${spelled(d)}`).join("\n")}`);
}

export async function runFaceDevices(at: At): Promise<FaceDevices> {
  const s = await standing(at);
  return { prefix: s.anchors.personaKelPrefix!, devices: listed(s), waits: asksWaiting((await faceWays(at.repo, s.group, s.here)).all(), s.here).map(waitingLine) };
}

/** Give each device of the face that waits for one a pass of its own to the Nexuses the face joined (`pass-abroad`). */
export async function runPassDevices(at: At & { readonly ward?: WardCredential }): Promise<{ readonly passed: number }> {
  const s = await standing(at);
  return { passed: await passSiblings(at.repo, s.group, s.here, at.ward) };
}

/** The one device a person's word means, and the face whose card ends its seat. */
export async function runFaceDevice(at: At & { readonly device: string }): Promise<{ readonly prefix: string; readonly device: FaceDevice }> {
  const s = await standing(at);
  return { prefix: s.anchors.personaKelPrefix!, device: named(s, at.device) };
}

/** The key a person's word for a device means: a key passes as spelled, a name reads off the face's own record. */
export async function deviceKeyNamed(at: At, word: string | undefined): Promise<string | undefined> {
  return word === undefined || /^(0x)?[0-9a-f]{64}$/i.test(word.trim()) ? word : named(await standing(at), word).key;
}

/** Give a device a name its face's other devices read too; none named, this device takes it. */
export async function runNameDevice(at: At & { readonly name: string; readonly device?: string }): Promise<{ readonly device: FaceDevice }> {
  const s = await standing(at), name = readDeviceName(at.name);
  if (name === null) throw new EdgeDeviceError("a device's name reads as one short line, up to 60 letters, and never as a key.");
  const key = at.device === undefined ? [...s.seats].find((k) => s.device(k).here) : named(s, at.device).key;
  if (key === undefined) throw new EdgeDeviceError("this device holds no seat in the face yet; name it once it does.");
  const other = devicesNamed(name, s.names).find((k) => k !== key);
  if (other !== undefined) throw new EdgeDeviceError(`another device goes by "${name}" already: ${spelled(s.device(other))}`);
  await landOn(s.record, (draft) => writeDeviceName(draft, key, name));
  await at.repo.flush([s.record.documentId]);
  return { device: { ...s.device(key), name } };
}

export interface SeatEnded { readonly device: FaceDevice; readonly did: "ended" | "already-ended"; readonly stays: readonly FaceDevice[] }

export async function runEndDeviceSeat(at: At & { readonly device: string; readonly sealHome: string; readonly ward?: WardCredential }): Promise<SeatEnded> {
  try {
    const s = await standing(at), lost = named(s, at.device), stays = [...s.seats].filter((key) => key !== lost.key);
    if (lost.here) throw new EdgeDeviceError("that names the device you type on. Run this on a device you still hold.");
    const ways = await faceWays(at.repo, s.group, s.here), abroad = [...ways.all()].flatMap(([nexus, { devices }]) => devices.has(lost.key) ? [ways.at(nexus)] : []);
    if (!lost.seated && abroad.length === 0) return { device: lost, did: "already-ended", stays: stays.map(s.device) };
    const card = wardCardOf(at.ward);
    if (!card) throw new EdgeDeviceError("only the face's recovery card ends a seat, and none came with this ask; nothing changed.");
    if (lost.seated) await endSeatAtHome(at, s, lost, stays, card.circleSeed);
    for (const ports of abroad) {
      const home = await standSeatAbroad(ports).catch((error: unknown) => { if (error instanceof NexusSeatWaits) return null; throw error; });
      try { await endSeatAbroad(ports, card.circleSeed, home, lost.key); }
      catch (error) { if (error instanceof CircleAbroadShut) throw new EdgeDeviceError(`the lost device lost its seat at home, and still sits at ${ports.nexus}: ${error.message}`); throw error; }
    }
    return { device: { ...lost, aside: true, seated: false }, did: "ended", stays: stays.map(s.device) };
  } finally { spendWardCard(at.ward); }
}

/** Steps 1 to 4: the lost device's seat in the face's first circle. */
async function endSeatAtHome(at: At & { readonly sealHome: string; readonly ward?: WardCredential }, s: Standing, lost: FaceDevice, stays: readonly string[], circleSeed: Uint8Array): Promise<void> {
  if (!lost.aside) await runEdgeKapae({ repo: at.repo, sealHome: at.sealHome, handleIndex: s.face, device: lost.key, raised: true, ward: at.ward! });
  const files = await closedCirclesOf(at.repo, s.group, s.anchors.circle);
  if (files.length === 0) throw new EdgeDeviceError("this device holds no copy of the face's circle key, so the card has nothing to wake here. Run this on another device of the face.");
  const missed = await s.home.hive.eventsFor(files[0]!.key);
  let ended: Awaited<ReturnType<typeof endSeat>> | null = null, fault: unknown;
  for (const file of files) {
    try { ended = await endSeat(circleSeed, { key: file.key, archive: base64ToBytes(file.archive), missed }, s.group, lost.key, stays); break; }
    catch (error) { fault = error; }
  }
  if (ended === null) throw new EdgeDeviceError(`the card did not open this face's circle key, so the seat still stands: ${fault instanceof Error ? fault.message : String(fault)}`);
  if (ended.how === "no-authority") throw new EdgeDeviceError("this card does not rule that seat; it still stands, set aside.");
  await keepClosedCircle(at.repo, s.group, { key: ended.closed.key, archive: bytesToBase64(ended.closed.archive) });
  // EVERY STAYING DEVICE'S EVENTS REST HERE, this device's own among them: its hive hands each one on as that device links.
  await s.home.hive.hear([...ended.events.values()].flat());
  if ([...(await s.home.hive.seats(s.group)).keys()].map(bare).includes(lost.key)) throw new EdgeDeviceError("the end did not land on this device; the lost one stands set aside. Run the same command again.");
  await s.home.backend.news();
}

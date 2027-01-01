/**
 * lost-device: the devices of one face as its person speaks of them, and the act that ends a lost one's seat for good. One order for a
 * terminal and a browser; each shore lends how it stands the face (`DevicesShore`) and hands over the two keys the card grew.
 *
 * THE CARD ENDS A SEAT, and no device does (kapae#/keys). The shore the person types at grows two keys off the card; they reach this
 * act alone, and the caller zero-fills them as it settles. The card's words never leave that process.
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
 * Meme: lar:///ha.ka.ba/lararium/keyhive/lost-device
 */
import type { CircleFile } from "@lararium/mesh/anchor-store";
import type { DocHandle, Repo } from "@lararium/mesh/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { deviceEdgeId } from "@lararium/mesh/dyad";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { deviceNamesOf, devicesNamed, readDeviceName, writeDeviceName } from "@lararium/mesh/face-devices";
import { faceDevicesRecord } from "@lararium/mesh/face-devices-record";
import { asideIn, FleetEdgeRefused, landFleetEdgeAct, readFleetBoard } from "@lararium/mesh/fleet-edge-act";
import type { HandLineage } from "@lararium/mesh/hand-lineage";
import { landOn } from "@lararium/mesh/land-on";
import { byCircleKey, CircleShut, type CircleHere } from "./circle-by-card.js";
import { endSeat } from "./circle-founding.js";
import { CircleAbroadShut, endSeatAbroad, standSeatAbroad } from "./face-abroad-seats.js";
import type { FaceWays } from "./face-ways.js";
import { NexusSeatWaits } from "./nexus-home.js";

/** An act over a face's devices that refuses, in words for its person. */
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

/** What one shore lends: the face it stands lit, and where that face's readings rest. */
export interface DevicesShore {
  readonly repo: Repo;
  readonly group: string;
  /** This device's own key in the face. */
  readonly device: string;
  /** The face's fleet root, 64 hex. */
  readonly fleetRoot: string;
  /** The closed circle key this device's own anchors name. */
  readonly anchored: CircleFile | undefined;
  readonly home: CircleHere["home"];
  ways(): Promise<FaceWays>;
  lineage(): Promise<HandLineage | null>;
}

export interface DevicesHere {
  readonly shore: DevicesShore;
  readonly record: DocHandle<LarDoc>;
  readonly names: ReadonlyMap<string, string>;
  readonly seats: ReadonlySet<string>;
  device(key: string): FaceDevice;
}

/** The devices of a face, read as this device holds them now. */
export async function devicesHere(shore: DevicesShore): Promise<DevicesHere> {
  const { repo, group, home } = shore, here = bare(shore.device), fleetRoot = bare(shore.fleetRoot);
  const record = await faceDevicesRecord(repo, group), names = deviceNamesOf(record.doc());
  const aside = asideIn(await readFleetBoard({ repo, fleetRoot, vesselKey: here }), fleetRoot), circleKey = shore.anchored ? bare(shore.anchored.key) : null;
  await repo.flush();
  const seats = new Set([...(await home.hive.seats(group)).keys()].map(bare).filter((key) => key !== circleKey));
  return { shore, record, names, seats, device: (key) => {
    const name = names.get(key);
    return { key, ...(name !== undefined ? { name } : {}), here: key === here, aside: aside(key), seated: seats.has(key) };
  } };
}

export const listedDevices = (at: DevicesHere): readonly FaceDevice[] => [...new Set([...at.seats, ...at.names.keys()])].sort().map((key) => at.device(key));
export const spelledDevice = (d: FaceDevice): string => `${d.name ?? "(no name yet)"} · ${d.key}${d.here ? " · this device" : ""}${d.seated ? d.aside ? " · set aside" : "" : " · ended"}`;

/** The one device a person's word means. */
export function deviceNamed(at: DevicesHere, word: string): FaceDevice {
  const found = devicesNamed(word, at.names).map((key) => at.device(key)).filter((d) => d.seated || d.aside || d.name !== undefined);
  if (found.length === 1) return found[0]!;
  throw new EdgeDeviceError(`${found.length === 0 ? `no device of this face goes by "${word}"` : `${found.length} devices go by "${word}", so name yours by its key`}. Its devices:\n${listedDevices(at).map((d) => `  ${spelledDevice(d)}`).join("\n")}`);
}

/** Give a device a name its face's other devices read too; none named, the device that answers takes it. */
export async function nameDevice(at: DevicesHere, typed: string, word?: string): Promise<FaceDevice> {
  const name = readDeviceName(typed);
  if (name === null) throw new EdgeDeviceError("a device's name reads as one short line, up to 60 letters, and never as a key.");
  const key = word === undefined ? [...at.seats].find((k) => at.device(k).here) : deviceNamed(at, word).key;
  if (key === undefined) throw new EdgeDeviceError("this device holds no seat in the face yet; name it once it does.");
  const other = devicesNamed(name, at.names).find((k) => k !== key);
  if (other !== undefined) throw new EdgeDeviceError(`another device goes by "${name}" already: ${spelledDevice(at.device(other))}`);
  await landOn(at.record, (draft) => writeDeviceName(draft, key, name));
  await at.shore.repo.flush([at.record.documentId]);
  return { ...at.device(key), name };
}

/** The two keys a face's card grows, which alone end a seat. The caller zero-fills them. */
export interface CardKeys { readonly rootSeed: Uint8Array; readonly circleSeed: Uint8Array }
export interface DeviceEnded {
  readonly device: FaceDevice; readonly did: "ended" | "already-ended"; readonly stays: readonly FaceDevice[];
  /** Each guest the lost device alone had let in. */
  readonly went: readonly string[];
}

/** End the seat of the device `word` names, at home and at each other Nexus the face went to. `card` gets read only where a seat still stands. */
export async function endLostDevice(at: DevicesHere, word: string, card: () => CardKeys | null | Promise<CardKeys | null>): Promise<DeviceEnded> {
  const lost = deviceNamed(at, word), stays = [...at.seats].filter((key) => key !== lost.key).map((key) => at.device(key));
  if (lost.here) throw new EdgeDeviceError("that names the device you type on. Run this on a device you still hold.");
  const ways = await at.shore.ways(), abroad = [...ways.all()].flatMap(([nexus, { devices }]) => devices.has(lost.key) ? [ways.at(nexus)] : []);
  if (!lost.seated && abroad.length === 0) return { device: lost, did: "already-ended", stays, went: [] };
  const keys = await card();
  if (!keys) throw new EdgeDeviceError("only the face's recovery card ends a seat, and none came with this ask; nothing changed.");
  if (bare(await ed25519VerifyingKeyFromSeed(keys.rootSeed)) !== bare(at.shore.fleetRoot)) throw new EdgeDeviceError("REFUSED: this card grows another root than the one this face signs by; nothing changed.");
  const went = lost.seated ? await endSeatAtHome(at, lost, keys) : [];
  for (const ports of abroad) {
    const home = await standSeatAbroad(ports).catch((error: unknown) => { if (error instanceof NexusSeatWaits) return null; throw error; });
    try { await endSeatAbroad(ports, keys.circleSeed, home, lost.key); }
    catch (error) { if (error instanceof CircleAbroadShut) throw new EdgeDeviceError(`the lost device lost its seat at home, and still sits at ${ports.nexus}: ${error.message}`); throw error; }
  }
  return { device: { ...lost, aside: true, seated: false }, did: "ended", stays, went };
}

/** Steps 1 to 4: the lost device's seat in the face's first circle. Answers each guest who left with it. */
async function endSeatAtHome({ shore }: DevicesHere, lost: FaceDevice, { rootSeed, circleSeed }: CardKeys): Promise<readonly string[]> {
  const { repo, group, home } = shore, fleetRoot = bare(shore.fleetRoot);
  if (!lost.aside) {
    await landFleetEdgeAct({ repo, fleetRoot, vesselKey: bare(shore.device) }, { edgeId: deviceEdgeId(fleetRoot, lost.key), raised: true, lineage: () => shore.lineage(), signer: fleetRoot, sign: ed25519SignerFromSeed(rootSeed) })
      .catch((error: unknown) => { throw error instanceof FleetEdgeRefused ? new EdgeDeviceError(error.message, { cause: error }) : error; });
  }
  const { went } = await byCircleKey({ repo, group, anchored: shore.anchored, home }, (file) => endSeat(circleSeed, file, group, lost.key)).catch((error: unknown) => {
    if (!(error instanceof CircleShut)) throw error;
    throw new EdgeDeviceError(error.reason === "circle-not-here"
      ? "this device holds no copy of the face's circle key, so the card has nothing to wake here. Run this on another device of the face."
      : `the card did not open this face's circle key, so the seat still stands: ${error.message}`);
  });
  if ([...(await home.hive.seats(group)).keys()].map(bare).includes(lost.key)) throw new EdgeDeviceError("the end did not land on this device; the lost one stands set aside. Run the same command again.");
  await home.backend.news();
  return [...new Set(went.map(({ guest }) => guest))];
}

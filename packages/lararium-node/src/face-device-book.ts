/**
 * face-device-book — the D4 binding a gate reads: which device a presenting face-scoped key was certified to.
 *
 * A vessel face certificate names its scope and its face-scoped key and no device (`FACE_PROOF_SUBJECT_FIELDS`
 * forbids one on the wire). The binding therefore comes off this vessel's own records, and from two carriers alone:
 *
 *   · THIS VESSEL'S OWN CERTIFICATES. Every certificate in a face's record (`face-join-record`) that this vessel
 *     landed or issued to itself certifies one of ITS OWN face-scoped keys, so it maps to the key this vessel holds
 *     for THAT face, whichever face gets worn.
 *     The founder's self-certificate (`founder-self-certificate`) is one of them.
 *   · THE ROOT HOLDER'S ISSUED BOOK. Each fleet-join answer the root holder signed noted, before it left, each
 *     certificate beside the request's vessel key: the device the answer's device edge names (`noteIssuedFaceKeys`).
 *
 * A joined vessel holds no other vessel's certificate, so at a joinee every other presenter reads unbound; only the
 * root holder maps its fleet's faces. A key two carriers map to two devices reads ambiguous. Unbound and ambiguous
 * read UNREADABLE, and the shadow ring sets an unreadable presenter fleet-aside (`gate-shadow-ring`): the gate then
 * sorts it no further than its admit earns.
 *
 * The gate's consult is synchronous, so the book reads its records at `refresh` and answers from what it read. It
 * answers unbound until the first refresh lands, and again after a refresh that failed.
 *
 * Canon: lar:///ha.ka.ba/lares/docs/stable-founding-road#/rulings ("A device set aside")
 */
import { withdrawnKeyDigest, type FaceScope, type VesselFaceKey } from "@lararium/mesh/face-proof-subjects";
import type { FaceJoinRecord } from "./fleet-join-custody.js";
import type { FaceDeviceReading } from "./gate-shadow-ring.js";

/** One lit face's record beside the key this device holds for that face, or null where that key reads nowhere yet. */
export interface OwnedFaceRecord { readonly record: FaceJoinRecord; readonly own: string | null }

/** Where the book reads its carriers, as they stand at the call. */
export interface FaceDeviceSources {
  /** Every lit face's record: its own certificates, and on the root holder the issued book. */
  readonly records: () => Promise<readonly OwnedFaceRecord[]>;
}

export interface FaceDeviceBook {
  /** The device a presenter's face-scoped key was certified to, as of the last refresh. */
  deviceOf(presenter: { readonly scope: FaceScope; readonly vesselFaceKey: VesselFaceKey }): FaceDeviceReading;
  /** The same binding, for a SEATED session: its scope and the presenter's digest its gate kept (`GateSession`
   *  `vesselFaceDigest`, the `withdrawnKeyDigest` of its face-scoped key), as of the last refresh. */
  deviceOfSeat(seat: { readonly scope: FaceScope; readonly vesselFaceDigest: string }): FaceDeviceReading;
  /** Read the carriers again. A refresh that fails leaves the book unbound and throws. */
  refresh(): Promise<void>;
}

const HEX64 = /^[0-9a-f]{64}$/;
const bindingKey = (nexus: string, faceKey: string, vesselFaceKey: string): string =>
  `${nexus}\n${faceKey.toLowerCase()}\n${vesselFaceKey.toLowerCase()}`;

/** The certificate's scope and key, read whole, or null: a record holds certificates as their bytes rode. */
function certified(c: unknown): { nexus: string; faceKey: string; vesselFaceKey: string } | null {
  try {
    const r = c as { scope?: { faceKey?: unknown; nexus?: unknown }; vesselFaceKey?: unknown };
    const faceKey = r.scope?.faceKey, nexus = r.scope?.nexus, vesselFaceKey = r.vesselFaceKey;
    if (typeof faceKey !== "string" || typeof nexus !== "string" || typeof vesselFaceKey !== "string" || nexus.length === 0) return null;
    if (!HEX64.test(faceKey.toLowerCase()) || !HEX64.test(vesselFaceKey.toLowerCase())) return null;
    return { nexus, faceKey, vesselFaceKey };
  } catch { return null; }
}

/** Fold the carriers into one binding: key → device, or null where two carriers name two devices. Pure. */
export function faceDeviceBindings(records: readonly OwnedFaceRecord[]): ReadonlyMap<string, string | null> {
  const out = new Map<string, string | null>();
  const bind = (key: string, device: string): void => {
    const standing = out.get(key);
    if (standing === undefined) out.set(key, device);
    else if (standing !== device) out.set(key, null);
  };
  for (const { record, own: held } of records) {
    const own = held?.trim().toLowerCase() ?? "";
    if (HEX64.test(own)) for (const c of record.certificates) {
      const at = certified(c);
      if (at) bind(bindingKey(at.nexus, at.faceKey, at.vesselFaceKey), own);
    }
    for (const e of record.issued ?? []) bind(bindingKey(e.nexus, e.faceKey, e.vesselFaceKey), e.device.toLowerCase());
  }
  return out;
}

/** The digest key a seated session resolves through: its scope's Nexus and face key, then the presenter's digest. */
const seatKey = (nexus: string, faceKey: string, digest: string): string => `${nexus}\n${faceKey.toLowerCase()}\n${digest.toLowerCase()}`;

/** The same bindings, keyed by the presenter's digest a gate keeps on a seated session. A binding that reads no digest drops. */
function bySeat(bindings: ReadonlyMap<string, string | null>): ReadonlyMap<string, string | null> {
  const out = new Map<string, string | null>();
  for (const [key, device] of bindings) {
    const [nexus, faceKey, vesselFaceKey] = key.split("\n") as [string, string, string];
    try { out.set(seatKey(nexus, faceKey, withdrawnKeyDigest({ nexus, faceKey } as FaceScope, vesselFaceKey as VesselFaceKey)), device); }
    catch { /* a binding whose key reads no digest binds no seat */ }
  }
  return out;
}

const reading = (device: string | null | undefined): FaceDeviceReading =>
  device === undefined ? { unreadable: "face-device-unbound" } : device === null ? { unreadable: "face-device-ambiguous" } : { device };

export function faceDeviceBook(sources: FaceDeviceSources): FaceDeviceBook {
  let bindings: ReadonlyMap<string, string | null> = new Map();
  let seats: ReadonlyMap<string, string | null> = new Map();
  let asked = 0;
  return Object.freeze({
    deviceOf(presenter: { readonly scope: FaceScope; readonly vesselFaceKey: VesselFaceKey }): FaceDeviceReading {
      return reading(bindings.get(bindingKey(presenter.scope.nexus, presenter.scope.faceKey, presenter.vesselFaceKey)));
    },
    deviceOfSeat(seat: { readonly scope: FaceScope; readonly vesselFaceDigest: string }): FaceDeviceReading {
      return reading(seats.get(seatKey(seat.scope.nexus, seat.scope.faceKey, seat.vesselFaceDigest)));
    },
    async refresh(): Promise<void> {
      // Two refreshes in flight: the one asked last decides, so an older read never lands over a newer one.
      const mine = ++asked;
      try {
        const records = await sources.records();
        if (mine === asked) { bindings = faceDeviceBindings(records); seats = bySeat(bindings); }
      } catch (error) {
        if (mine === asked) { bindings = new Map(); seats = new Map(); }
        throw error;
      }
    },
  });
}

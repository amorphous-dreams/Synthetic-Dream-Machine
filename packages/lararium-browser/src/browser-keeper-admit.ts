/**
 * browser-keeper-admit — THE ADMITTED ROOTS: which bundles and which floors a browser keeper serves keys to (pulama-browser K5;
 * node's `pulama-admit.ts` holds the same law over a container image, whose floor rides inside it).
 *
 * A browser vessel runs two things the origin served, and neither rides inside the other: the code bundle (its closure, whose
 * digest names the IMAGE, `browser-bundle-closure.ts`) and the FLOOR (the genesis seed's floor manifest, a CID that addresses
 * every engine, plugin and record byte beneath it). So admission holds two roots:
 *
 *   images   the bundle digests this place admits
 *   floors   the floor pins it admits, ONE PER NEXUS, STACKED INNERMOST-FIRST: the surface's own floor (`nexus: null`, the anon
 *            floor every vessel stands on before any Nexus) stands innermost, and each Nexus pin stacks outward in the order
 *            it arrived. A second pin at one Nexus replaces the first in its place: a Nexus holds one floor at a time
 *
 * The keeper worker binds both roots to each door the page hands it, and no hello names either: the image reads off the closure
 * the worker re-hashed, and the floor names the one the page's vessel MOUNTS, as the page kept it from the vessel's last standing
 * word. Where the page kept none (a first arrival, whose vessel mounts the seed), the floor the origin's seed names binds. A floor
 * the origin serves beside a mounted one counts as an offer and gates nothing. The keeper's gate serves a
 * hello only where the image stands admitted AND the bound floor stands among the admitted pins; any other answers by name
 * (`pulama-image-unadmitted` / `-unverified`, `pulama-floor-unadmitted` / `-unverified`), and the vessel stands at its floor:
 * the keys stay where they rest. The mirror carries the admitted floor pins to the vessel, whose floor pull-swap mounts a
 * Nexus accept only where its manifest stands admitted at that Nexus (`admitsFloor`).
 *
 * A root stands admitted by one of three acts, and by no other:
 *   by the founding  the first hello a place's keeper serves while it admits nothing admits the image and the floor that
 *                    founded it (`light admit=true` on node): a house founded on a bundle and a floor runs them
 *   by the hand      the person's passphrase, proved at the keeper for one act that names one root whole: `pulama admit` and
 *                    `build take` admit a build the keeper read file by file, `pulama admit floor` a floor whose manifest it
 *                    read, and `floor accept` the pin that accept landed. `pulama unadmit` ends one
 *   by the invite    an invite seed the person carried in, and their passphrase for that one seed, admits the Nexus floor
 *                    pin and the bundle digest it names (`browser-invite-seed.ts`)
 *
 * THE ONE RECORD rests in custody under the place tree (`admitted-roots`), so it reads and writes only while the place stands
 * unlocked, and a record written by anything that never held the tree key opens as nothing. No vessel session reaches it: the
 * holder classifies it as a warded record, which every session refuses (`browser-keeper-holder.ts`). It holds digests and the act that
 * admitted each, no time: no clock decides an admission.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */
import { readKeystoreRecord, writeKeystoreRecord } from "./browser-custody.js";

/** The custody record the admitted roots rest in. */
export const ADMITTED_ROOTS_RECORD = "admitted-roots";

/** The act that admitted a root. */
/** `accept`: an accept the person proved at the glass. A floor's pass admits the pin it landed (`floor.admit`), a build's the image it
 *  names (`bundle.admit`). */
export type AdmitAct = "founding" | "hand" | "invite" | "accept";
/** One admitted image and the act that admitted it. */
export interface AdmittedImage { readonly image: string; readonly act: AdmitAct }
/** One floor pin: the Nexus it stands at (null: the surface's own floor, the anon floor) and the floor manifest's CID. */
export interface FloorRoot { readonly nexus: string | null; readonly manifest: string }
/** One admitted floor pin and the act that admitted it. */
export interface AdmittedFloor extends FloorRoot { readonly act: AdmitAct }
/** Both roots a place admits: images, and floor pins innermost-first. */
export interface AdmittedRoots { readonly images: readonly AdmittedImage[]; readonly floors: readonly AdmittedFloor[] }

const HEX64 = /^[0-9a-f]{64}$/;
/** A Nexus AID as a floor pin names it (mesh `NEXUS_AID_PATTERN`, the accept record's key). */
const NEXUS = /^nexus-[0-9a-f]{64}$/;
const ACTS: readonly AdmitAct[] = ["founding", "hand", "invite", "accept"];
const NONE: AdmittedRoots = { images: [], floors: [] };

/** Is `image` the shape an image takes (a sha256, lowercase hex)? */
export function isImageDigest(image: unknown): image is string { return typeof image === "string" && HEX64.test(image); }
/** Is `manifest` the shape a floor manifest's CID takes (a sha256, lowercase hex)? */
export function isFloorManifest(manifest: unknown): manifest is string { return typeof manifest === "string" && HEX64.test(manifest); }
/** Is `nexus` a Nexus AID as a floor pin names it (`floorNexusOf`), or null for the anon floor? */
export function isFloorNexus(nexus: unknown): nexus is string | null { return nexus === null || (typeof nexus === "string" && NEXUS.test(nexus)); }

const isAct = (v: unknown): v is AdmitAct => typeof v === "string" && (ACTS as readonly string[]).includes(v);

function parseRoots(bytes: unknown): AdmittedRoots {
  if (!(bytes instanceof Uint8Array)) return NONE;
  let v: unknown;
  try { v = JSON.parse(new TextDecoder().decode(bytes)); } catch { return NONE; }
  const r = v as { images?: unknown; floors?: unknown } | null;
  const images = Array.isArray(r?.images) ? r.images.flatMap((x: { image?: unknown; act?: unknown } | null) =>
    x && isImageDigest(x.image) && isAct(x.act) ? [{ image: x.image, act: x.act }] : []) : [];
  const seen = new Set<string | null>();
  const floors = Array.isArray(r?.floors) ? r.floors.flatMap((x: { nexus?: unknown; manifest?: unknown; act?: unknown } | null) => {
    const nexus = x?.nexus ?? null;
    if (!x || !isFloorNexus(nexus) || !isFloorManifest(x.manifest) || !isAct(x.act) || seen.has(nexus)) return [];
    seen.add(nexus);
    return [{ nexus, manifest: x.manifest, act: x.act }];
  }) : [];
  return { images, floors };
}

/** The roots this place admits; none where the record rests absent. Reads only while the place stands unlocked. */
export async function readAdmittedRoots(idbName: string): Promise<AdmittedRoots> {
  // A RECORD THAT OPENS AS NOTHING throws (`record-unopened`): the gate then faults and serves no key, rather than reading a tampered
  // record as "no admission yet", which the founding rule would answer by admitting whatever image asked.
  return parseRoots(await readKeystoreRecord(idbName, ADMITTED_ROOTS_RECORD));
}

async function writeAdmittedRoots(idbName: string, roots: AdmittedRoots): Promise<AdmittedRoots> {
  const next: AdmittedRoots = { images: [...roots.images].sort((a, b) => a.image.localeCompare(b.image)), floors: [...roots.floors] };
  await writeKeystoreRecord(idbName, ADMITTED_ROOTS_RECORD, new TextEncoder().encode(JSON.stringify({ schema: "lararium-admitted-roots", ...next })));
  return next;
}

/** The floor stack with `pin` seated: in place where its Nexus stands, innermost where it names the anon floor, else outermost. */
export function stackFloor(floors: readonly AdmittedFloor[], pin: AdmittedFloor): readonly AdmittedFloor[] {
  const at = floors.findIndex((f) => f.nexus === pin.nexus);
  if (at >= 0) return floors.map((f, i) => (i === at && f.manifest !== pin.manifest ? pin : f));
  return pin.nexus === null ? [pin, ...floors] : [...floors, pin];
}

/** Admit `image` by `act`; an image already admitted keeps the act that first admitted it. */
export async function admitImage(idbName: string, image: string, act: AdmitAct): Promise<AdmittedRoots> {
  if (!isImageDigest(image)) throw new Error(`[browser-keeper-admit] ${JSON.stringify(image)} names no image (a sha256 in lowercase hex)`);
  const standing = await readAdmittedRoots(idbName);
  if (standing.images.some((a) => a.image === image)) return standing;
  return writeAdmittedRoots(idbName, { ...standing, images: [...standing.images, { image, act }] });
}

/** End the admission of `image`; answers the roots that stay admitted. A session the keeper already served keeps running. */
export async function unadmitImage(idbName: string, image: string): Promise<AdmittedRoots> {
  const standing = await readAdmittedRoots(idbName);
  const images = standing.images.filter((a) => a.image !== image);
  return images.length === standing.images.length ? standing : writeAdmittedRoots(idbName, { ...standing, images });
}

/** End the admission of each build a person took, or founded on, that `stays` denies: code that left this browser asks for
 *  its passphrase again if it ever comes back. What a hand or an invite admitted stays until a hand ends it. */
export async function endLeftImages(idbName: string, stays: (image: string) => Promise<boolean>): Promise<AdmittedRoots> {
  const standing = await readAdmittedRoots(idbName), left = new Set<string>();
  for (const { image, act } of standing.images) if ((act === "accept" || act === "founding") && !await stays(image)) left.add(image);
  return left.size === 0 ? standing : writeAdmittedRoots(idbName, { ...standing, images: standing.images.filter((a) => !left.has(a.image)) });
}

/** Admit the floor pin `pin` by `act`, seated in the stack (`stackFloor`). A pin already standing keeps the act that admitted it. */
export async function admitFloor(idbName: string, pin: FloorRoot, act: AdmitAct): Promise<AdmittedRoots> {
  if (!isFloorNexus(pin.nexus) || !isFloorManifest(pin.manifest)) throw new Error(`[browser-keeper-admit] ${JSON.stringify(pin)} names no floor pin (a Nexus AID or null, a manifest sha256)`);
  const standing = await readAdmittedRoots(idbName);
  const floors = stackFloor(standing.floors, { nexus: pin.nexus, manifest: pin.manifest, act });
  const same = floors.length === standing.floors.length && floors.every((f, i) => f === standing.floors[i]);
  return same ? standing : writeAdmittedRoots(idbName, { ...standing, floors });
}

/** End the floor pin admitted at `nexus` (null: the anon floor); answers the roots that stay admitted. */
export async function unadmitFloor(idbName: string, nexus: string | null): Promise<AdmittedRoots> {
  const standing = await readAdmittedRoots(idbName);
  const floors = standing.floors.filter((f) => f.nexus !== nexus);
  return floors.length === standing.floors.length ? standing : writeAdmittedRoots(idbName, { ...standing, floors });
}

/** Whether the admitted floor pins admit `manifest` at `nexus` (null: the anon floor). */
export function admitsFloor(floors: readonly FloorRoot[], nexus: string | null, manifest: string): boolean {
  return floors.some((f) => f.nexus === nexus && f.manifest === manifest);
}

/** The two roots bound to one door: the image the keeper read off the served bundle, and the floor the page's vessel mounts (the
 *  origin's seed names it where the page kept none). */
export interface ServedRoots { readonly image: string | null; readonly floor: string | null }

export type GateReading =
  | { readonly ok: true; readonly act: AdmitAct; readonly roots: AdmittedRoots }
  | { readonly ok: false; readonly reading: string; readonly why: string; readonly roots: AdmittedRoots | null };

/**
 * THE GATE'S READING for a hello whose door reports `served`: both roots admitted, both admitted now by the founding (the place
 * admits nothing yet), or refused by name. The image gates first; the mounted floor stands admitted where any pin in the stack
 * names its manifest (a Nexus may pin the very floor the surface serves).
 */
export async function gateRoots(idbName: string, served: ServedRoots): Promise<GateReading> {
  if (!isImageDigest(served.image)) return { ok: false, reading: "pulama-image-unverified", why: "no closure verified for the bundle this vessel runs, so the keeper serves it no key", roots: null };
  if (!isFloorManifest(served.floor)) return { ok: false, reading: "pulama-floor-unverified", why: "the page names no mounted floor and the keeper read none off the seed this origin serves, so it serves no key", roots: null };
  const standing = await readAdmittedRoots(idbName);
  if (standing.images.length === 0 && standing.floors.length === 0) {
    await admitImage(idbName, served.image, "founding");
    return { ok: true, act: "founding", roots: await admitFloor(idbName, { nexus: null, manifest: served.floor }, "founding") };
  }
  const held = standing.images.find((a) => a.image === served.image);
  if (!held) return { ok: false, reading: "pulama-image-unadmitted", why: `the bundle ${served.image.slice(0, 12)}… stands unadmitted here; the person admits it with their passphrase (pulama admit)`, roots: standing };
  if (!standing.floors.some((f) => f.manifest === served.floor)) {
    return { ok: false, reading: "pulama-floor-unadmitted", why: `the floor ${served.floor.slice(0, 12)}… this page mounts stands among no admitted floor pin; the person admits it with their passphrase (pulama admit floor) or by an invite`, roots: standing };
  }
  return { ok: true, act: held.act, roots: standing };
}

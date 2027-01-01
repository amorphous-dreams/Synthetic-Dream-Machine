/**
 * guest-marks: where a person's acts over their guests rest, and how each of their devices hears them.
 *
 * THE FACE'S RECORD OF ITS DEVICES CARRIES THE ACTS. Every device of the face holds that record, a backup carries it, and no mirror writes it
 * to a file. An act names its guest by the edge's hash alone, so the record lists nobody.
 *
 * EACH DEVICE KEEPS WHAT IT COUNTED in a ledger of its own. A device set aside since goes on counting for the acts this one heard in time; an act
 * of its hand that arrives afterwards counts for nothing here. No clock says which came first. A record that lost an act takes it back.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/kapae#/accretion
 */
import type { Repo } from "./automerge-repo.js";
import { edgeLedgerDocUrl, materializeSharedLarDoc } from "./deterministic-doc.js";
import { edgeKapaeActsFromBoard, landEdgeKapae, type EdgeKapae } from "./edge-kapae.js";
import { keptFromLedger, landInLedger } from "./edge-ledger.js";
import { faceDevicesRecord } from "./face-devices-record.js";
import type { ActSigner } from "./named-act.js";
import { countGuestActs, markGuest, readGuestMark, type GuestMark } from "./guest-edge.js";

export interface GuestMarksHere {
  readonly repo: Repo;
  /** The face's own group: it names the record. */
  readonly group: string;
  /** This device's own key in the face: it names the ledger. */
  readonly device: string;
  /** The keys of the face's devices, each that stands aside left out. */
  readonly devices: readonly string[];
}

/** Every act over a guest that counts at this device, kept here from now on. */
export async function hearGuestActs({ repo, group, device, devices }: GuestMarksHere): Promise<readonly EdgeKapae[]> {
  const record = await faceDevicesRecord(repo, group), ledger = await materializeSharedLarDoc(repo, edgeLedgerDocUrl(device), "ledger:edge"), scope = `guests/${group}`;
  const kept = keptFromLedger(ledger.doc(), scope).acts, rests = edgeKapaeActsFromBoard(record.doc());
  const counted = new Map([...await countGuestActs(rests, devices), ...await countGuestActs(kept, kept.flatMap((act) => act.signatures.map(({ signer }) => signer)))].map((act) => [act.actCid, act] as const));
  const held = new Set(kept.map((act) => act.actCid)), stand = new Set(rests.map((act) => act.actCid));
  const fresh = [...counted.values()].filter((act) => !held.has(act.actCid)), lost = [...counted.values()].filter((act) => !stand.has(act.actCid));
  if (fresh.length > 0) await landInLedger(ledger, scope, { acts: fresh, anchors: [] });
  if (lost.length > 0) await landEdgeKapae(record, lost);
  if (fresh.length + lost.length > 0) await repo.flush();
  return [...counted.values()];
}

/** The person's hand at this device: send a guest of one wiki away, or ask them back, after everything heard here. A word that already stands, and stands alone, signs nothing. */
export async function sayOfGuest(here: GuestMarksHere, act: { readonly wiki: string; readonly guest: string; readonly away: boolean; readonly sign: ActSigner }): Promise<GuestMark> {
  const heard = await hearGuestActs(here), before = readGuestMark(heard, act);
  if (before.heads.length === 1 && before.away === act.away) return before;
  const signed = await markGuest({ wiki: act.wiki, guest: act.guest, away: act.away, after: before.heads, by: { key: here.device, sign: act.sign } });
  await landEdgeKapae(await faceDevicesRecord(here.repo, here.group), [signed]);
  return readGuestMark(await hearGuestActs(here), act);
}

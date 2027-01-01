/**
 * guest-edge: one guest's place in one wiki of one person, and the marker that person raises over it.
 *
 * SENDING A GUEST AWAY MARKS THE RELATION; EACH DEVICE THEN ENDS THE SEAT IT GAVE. A seat answers only to the device that gave it, so the
 * marker carries the person's act to every other one. Each device answers each raise once and keeps that in its own ledger
 * (kapae#/keys), so a mark names the relation and no single seat.
 *
 * ONE PERSON HOLDS THE EDGE, BY ANY OF THEIR DEVICES. No key signs for a whole face: each device signs with its own. So the acts count
 * under each of the person's devices in turn and fold as one line, and what the phone raised the laptop may lower. Two acts made apart leave the guest
 * away until the person says so after reading both.
 *
 * ASKING A GUEST BACK LOWERS THE MARKER, and a fresh seat follows; the earlier one still owes its ending.
 *
 * The acts rest in the face's record of its devices and cross to those devices alone (`guest-marks`). Meme: lar:///ha.ka.ba/lares/api/pono/kapae#/edge-hands
 */
import { canonicalJson, sha256HexSync } from "./crypto.js";
import { GUEST_EDGE_DOMAIN } from "./domains.js";
import { countEdgeActs, edgeLineHeads, foldEdgeReadings, signEdgeKapae, type EdgeKapae } from "./edge-kapae.js";

const bare = (key: string): string => key.trim().toLowerCase().replace(/^0x/, "");

/** The id of one guest's place in one wiki. */
export const guestEdgeId = (wiki: string, guest: string): string => sha256HexSync(canonicalJson({ kind: GUEST_EDGE_DOMAIN, wiki, guest: bare(guest) }));

/**
 * How the marker over one guest reads: whether they stand away, the acts a next one cites, and each raise a device owes an ending for. `apart`:
 * one of the person's devices sent the guest away while another asked them in, neither hearing the other; the guest stays away until the person says.
 */
export interface GuestMark { readonly away: boolean; readonly heads: readonly string[]; readonly raises: readonly string[]; readonly apart: boolean }

/** The acts that count: each signed by one of `devices`, the keys of the person's own devices. */
export async function countGuestActs(acts: readonly EdgeKapae[], devices: readonly string[]): Promise<readonly EdgeKapae[]> {
  const counted = new Map<string, EdgeKapae>();
  for (const holder of new Set(devices.map(bare))) for (const act of (await countEdgeActs(acts, [], () => ({ holder }))).acts) counted.set(act.actCid, act);
  return [...counted.values()];
}

/** Read one guest's marker among the acts that count (`countGuestActs`). */
export function readGuestMark(counted: readonly EdgeKapae[], at: { readonly wiki: string; readonly guest: string }): GuestMark {
  const edge = guestEdgeId(at.wiki, at.guest), held = counted.filter((act) => act.edgeId === edge), reading = foldEdgeReadings(held).get(edge);
  const heads = edgeLineHeads(held, edge, "holder"), said = new Set(held.filter((act) => heads.includes(act.actCid)).map((act) => act.raised));
  return { away: reading?.stands === true, heads, raises: reading?.raiseCids ?? [], apart: said.size > 1 };
}

/** One act of the person's hand at one device: send the guest away, or ask them back, after everything this reader counts. */
export const markGuest = (act: {
  readonly wiki: string; readonly guest: string; readonly away: boolean; readonly after: readonly string[];
  readonly by: { readonly key: string; readonly sign: (bytes: Uint8Array) => Promise<string> };
}): Promise<EdgeKapae> =>
  signEdgeKapae({ edgeId: guestEdgeId(act.wiki, act.guest), raised: act.away, hand: "holder", parents: [...act.after] }, [{ signer: act.by.key, sign: act.by.sign }]);

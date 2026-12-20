/**
 * face-leave — A PUT LEFT FOR A FACE THAT STANDS LOCKED RESTS ON THE SENDER'S OWN PLANE
 * (lar:///ha.ka.ba/memory/rulings/a-face-leaves-things-for-another-at-once).
 *
 * The words of one face never sit in the clear outside its own home, and a house raises several times a day. So the put a sender
 * leaves for a locked face rests as a signed `face-leave` votum on the SENDER's own intent plane (the plane its own hive seals),
 * pinned to the sender's own atom, under a deterministic nonce: the same put keeps one id on every replay. The sender's own door
 * drains it. While the receiving face stands locked the effect waits, silent and open; once both faces stand lit it crosses the put
 * as the ordinary vowed votum onto the receiving face's plane, reads the receiving door's outcome, and answers. That outcome
 * settles the votum, so a replay lands once and a restart between the crossing and the settling meets the receiving plane's own
 * idempotent votum, which lands nothing twice.
 */
import { buildIntent } from "@lararium/mesh/intent-issue";
import { intentId, writeIntentEntry } from "@lararium/mesh/intent-entry";
import { sha256HexBytesSync, canonicalJsonBytes } from "@lararium/mesh/crypto";
import type { IntentVerbRegistry } from "@lararium/mesh/intent-verbs";
import { VotumWaits, type FaceVowSeat, type ShoreVowInput, type VotumOutcome } from "./face-intent-door.js";

/** The word one leave carries: the receiving face's pet name, the bag it lands in, the put's own arguments, and the act. */
export interface LeaveWord { readonly face: string; readonly bag: string; readonly args: Readonly<Record<string, unknown>>; readonly act: string }

/** Rest one leave on the sender's own plane; answers its intent id (the id a caller reads as the votum's). */
export async function restLeave(seat: FaceVowSeat, word: LeaveWord, verbs: IntentVerbRegistry): Promise<string> {
  const nonce = sha256HexBytesSync(canonicalJsonBytes({ face: word.face, bag: word.bag, args: word.args, act: word.act })).slice(0, 32);
  const entry = await buildIntent({ group: seat.group, signer: seat.atom, verb: "face-leave", args: { face: word.face, bag: word.bag, args: word.args, act: word.act },
    nonce, audience: { mode: "pinned", atom: seat.atom.key.toLowerCase() }, verbs });
  const id = intentId(entry.body as unknown as { issuer: string; verb: string; args: unknown; nonce: string });
  seat.plane.change((draft) => writeIntentEntry(draft, entry));
  return id;
}

/**
 * The sender's door effect for `face-leave`: waits while the receiving face stands locked, crosses the put when it stands lit, and
 * answers by the receiving door's outcome (`left: "landed"`, or `left: "refused"` with the drain's words, which settles it too).
 */
export function faceLeaveEffect(ports: {
  readonly vowerGroup: string;
  readonly holderOf: (pet: string) => string | null;
  readonly vow: (votum: ShoreVowInput) => Promise<string>;
  readonly outcomeOf: (holder: string, id: string) => Promise<VotumOutcome>;
}) {
  return async (raw: unknown): Promise<Record<string, unknown>> => {
    const word = raw as Partial<LeaveWord> | null;
    if (!word || typeof word.face !== "string" || typeof word.bag !== "string" || typeof word.act !== "string" || !word.args || typeof word.args !== "object") {
      throw new Error("face-leave: expected the receiving face, the bag, the put's arguments and the act");
    }
    const holder = ports.holderOf(word.face);
    if (holder === null) throw new VotumWaits(`face ${word.face} stands locked; the put waits until it lights`);
    const id = await ports.vow({ holder, vower: ports.vowerGroup, verb: "tiddler-put", args: { ...word.args, bag: word.bag }, act: word.act });
    const outcome = await ports.outcomeOf(holder, id);
    if (outcome.status === "owed") throw new VotumWaits(`face ${word.face} has not answered the put yet`);
    return outcome.status === "landed" ? { left: "landed", votum: id } : { left: "refused", detail: outcome.detail.slice(0, 480) };
  };
}

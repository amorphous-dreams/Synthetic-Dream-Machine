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
export interface LeaveWord { readonly face: string; readonly bag: string; readonly args: Readonly<Record<string, unknown>>; readonly act: string; readonly verb?: "tiddler-put" | "tiddler-delete" }

/** Rest one leave on the sender's own plane; answers its intent id (the id a caller reads as the votum's). */
export async function restLeave(seat: FaceVowSeat, word: LeaveWord, verbs: IntentVerbRegistry): Promise<string> {
  // A delete names its verb in the rested word (a put leaves the word as it always stood, so a put's id keeps on every replay).
  const named = word.verb === "tiddler-delete" ? { verb: word.verb } : {};
  const nonce = sha256HexBytesSync(canonicalJsonBytes({ face: word.face, bag: word.bag, args: word.args, act: word.act, ...named })).slice(0, 32);
  const entry = await buildIntent({ group: seat.group, signer: seat.atom, verb: "face-leave", args: { face: word.face, bag: word.bag, args: word.args, act: word.act, ...named },
    nonce, audience: { mode: "pinned", atom: seat.atom.key.toLowerCase() }, verbs });
  const id = intentId(entry.body as unknown as { issuer: string; verb: string; args: unknown; nonce: string });
  seat.plane.change((draft) => writeIntentEntry(draft, entry));
  return id;
}

/** The act one call's leave carries: the receiving face and the call's own request id, so one call keeps one leave through replay and restart and two calls name two. */
export function leaveAct(face: string, ctx: { readonly invocation?: { readonly requestId?: string } }): string {
  return `leave#${face}#${ctx.invocation?.requestId ?? ""}`;
}

/** What one crossing answers: landed, owed (the receiving door has not settled it yet), or refused with the drain's words. */
export type CrossAnswer = { readonly status: "landed"; readonly id: string; readonly outcome: string | null } | { readonly status: "owed"; readonly id: string } | { readonly status: "refused"; readonly detail: string };

/**
 * One crossing for a CALL (outside every door's pass): vow the put onto the lit receiving face's plane and wait for its own door's
 * outcome. A stale base answers refused, as does any drain refusal.
 */
export async function crossLeave(ports: { readonly vow: (votum: ShoreVowInput) => Promise<string>; readonly outcomeOf: (holder: string, id: string) => Promise<VotumOutcome> },
  holder: string, entry: { readonly vowerGroup: string; readonly bag: string; readonly args: Readonly<Record<string, unknown>>; readonly act: string; readonly verb?: "tiddler-put" | "tiddler-delete" }): Promise<CrossAnswer> {
  const id = await ports.vow({ holder, vower: entry.vowerGroup, verb: entry.verb ?? "tiddler-put", args: { ...entry.args, bag: entry.bag }, act: entry.act });
  const outcome = await ports.outcomeOf(holder, id);
  if (outcome.status === "refused") return { status: "refused", detail: outcome.detail };
  return outcome.status === "landed" ? { status: "landed", id, outcome: outcome.outcome } : { status: "owed", id };
}

/**
 * The sender's door effect for `face-leave`. It runs INSIDE the sender's pass, so it never awaits another door's pass (two faces
 * leaving for each other would hold each other's passes forever): it crosses the vow once, reads whether the receiving door's outcome
 * already stands, and where it does not it waits (`VotumWaits`) and asks the receiving door to wake this one when it settles. A
 * stale base or any drain refusal settles it as `left: "refused"` with the drain's words.
 */
export function faceLeaveEffect(ports: {
  readonly vowerGroup: string;
  readonly holderOf: (pet: string) => string | null;
  readonly vow: (votum: ShoreVowInput) => Promise<string>;
  readonly outcomeNow: (holder: string, id: string) => Promise<VotumOutcome>;
  readonly onSettled: (holder: string, id: string, wake: () => void) => void;
  /** Heed the sender's own door again (never awaited by the effect). */
  readonly wake: () => void;
}) {
  const crossed = new Map<string, string>();
  return async (raw: unknown, at?: { readonly intentId: string }): Promise<Record<string, unknown>> => {
    const word = raw as Partial<LeaveWord> | null;
    if (!word || typeof word.face !== "string" || typeof word.bag !== "string" || typeof word.act !== "string" || !word.args || typeof word.args !== "object") {
      throw new Error("face-leave: expected the receiving face, the bag, the put's arguments and the act");
    }
    const holder = ports.holderOf(word.face);
    if (holder === null) throw new VotumWaits(`face ${word.face} stands locked; the put waits until it lights`);
    const key = `${at?.intentId ?? word.act}@${holder}`;
    let id = crossed.get(key);
    if (id === undefined) {
      id = await ports.vow({ holder, vower: ports.vowerGroup, verb: word.verb === "tiddler-delete" ? "tiddler-delete" : "tiddler-put", args: { ...word.args, bag: word.bag }, act: word.act });
      crossed.set(key, id);
    }
    const outcome = await ports.outcomeNow(holder, id);
    if (outcome.status === "owed") { ports.onSettled(holder, id, ports.wake); throw new VotumWaits(`face ${word.face} has not settled the put yet`); }
    crossed.delete(key);
    return outcome.status === "landed" ? { left: "landed", votum: id } : { left: "refused", detail: outcome.detail.slice(0, 480) };
  };
}

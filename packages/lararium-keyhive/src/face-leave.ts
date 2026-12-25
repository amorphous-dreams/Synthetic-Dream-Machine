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
 * idempotent votum, which lands nothing twice. A delete or a rename rests and crosses the same way, its verb named in the word.
 */
import { buildIntent } from "@lararium/mesh/intent-issue";
import { intentId, intentStands, landIntent, withdrawUnrested } from "@lararium/mesh/intent-entry";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { sha256HexBytesSync, canonicalJsonBytes } from "@lararium/mesh/crypto";
import type { IntentVerbRegistry } from "@lararium/mesh/intent-verbs";
import { isShoreVotumVerb, type ShoreVotumVerb } from "@lararium/mesh/shore-votum";
import { DAEMON_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import { VotumWaits, type FaceVowSeat, type ShoreVowInput, type VotumOutcome } from "./face-intent-door.js";

/** The word one leave carries: the receiving face's pet name, the bag it lands in, the door verb's own arguments, and the act. */
export interface LeaveWord { readonly face: string; readonly bag: string; readonly args: Readonly<Record<string, unknown>>; readonly act: string; readonly verb?: ShoreVotumVerb }

/** Resolves once the house's store holds the plane's document at rest; a rejection names why it does not. */
export type PlaneRests = (plane: FaceVowSeat["plane"]) => Promise<void>;

/**
 * Rest one leave on the sender's own plane; answers its intent id (the id a caller reads as the votum's). IT ANSWERS ONLY ONCE THE STORE
 * HOLDS THE LEAVE: the plane's own copy lives in memory, and a house that stops there would lose words it called owed. Where the
 * store does not take it, the leave comes back off the plane and the call refuses, so nothing got left and nothing lands later.
 */
export async function restLeave(seat: FaceVowSeat, word: LeaveWord, verbs: IntentVerbRegistry, rests: PlaneRests): Promise<string> {
  // A delete or a rename names its verb in the rested word (a put rests with none, so a put's id keeps on every replay).
  const named = word.verb === undefined || word.verb === "tiddler-put" ? {} : { verb: word.verb };
  const nonce = sha256HexBytesSync(canonicalJsonBytes({ face: word.face, bag: word.bag, args: word.args, act: word.act, ...named })).slice(0, 32);
  const entry = await buildIntent({ group: seat.group, signer: seat.atom, verb: "face-leave", args: { face: word.face, bag: word.bag, args: word.args, act: word.act, ...named },
    nonce, audience: { mode: "pinned", atom: seat.atom.key.toLowerCase() }, verbs });
  const id = intentId(entry.body as unknown as { issuer: string; verb: string; args: unknown; nonce: string });
  // A replay of one call meets its leave already standing: a store that fails now takes back only what this call laid.
  const stood = intentStands(seat.plane, entry);
  await landIntent(seat.plane, entry);
  try { await rests(seat.plane); }
  catch (cause) {
    const why = cause instanceof Error ? cause.message : String(cause);
    if (stood) throw new VerbRefusal("leave-unrested", `leave-unrested: an earlier try of this call left these words for ${word.face}, and the house's store has not confirmed them; keep them until the page stands (${why})`);
    await withdrawUnrested(seat.plane, entry);
    throw new VerbRefusal("leave-unrested", `leave-unrested: the house's store did not take the words for ${word.face}, so nothing got left; keep them and leave them again (${why})`);
  }
  return id;
}

/** The act one call's leave carries: the receiving face and the call's own request id, so one call keeps one leave through replay and restart and two calls name two. */
export function leaveAct(face: string, ctx: { readonly invocation?: { readonly requestId?: string } }): string {
  return `leave#${face}#${ctx.invocation?.requestId ?? ""}`;
}

/**
 * The arguments the holder's own door verb takes off an admitted votum. THE DOOR NAMES THE VOTUM A LEAVE RUNS: a leave (it names its
 * sender, `leftBy`) carries this votum's id, set here and nowhere else; an id a caller's args bring in drops, so no one fences another's
 * record by naming its id. A run that meets its own id in the layer lands nothing twice. A RENAME, AND A DELETE THAT NAMES ITS `mode`,
 * RUN IN THE HOLDER'S ENGINE: the bag the vower signed names the wiki, so the wiki rides in the bag's place. The engine's relink reads the
 * whole of it, and its `reveal` takes a record, or a bare kāpae, to absent. A delete naming no mode stays on the layer's own road and
 * raises a kāpae: a sibling's engine leaves the kahua stage and the daemon document unread, and either may hold the title.
 */
export function doorArgsOfVotum(verb: string, paid: Readonly<Record<string, unknown>>, votum: string): Record<string, unknown> {
  const { leftId: _callerLeftId, ...said } = paid;
  const left = typeof said["leftBy"] === "string" && said["leftBy"] !== "" ? { ...said, leftId: votum } : said;
  if (verb !== "tiddler-rename" && !(verb === "tiddler-delete" && typeof said["mode"] === "string")) return left;
  const { bag, because: _because, ...move } = left;
  const wiki = /^lar:\/\/\/ha\.ka\.ba\/wikis\/([^/]+)\/working$/.exec(String(bag))?.[1];
  // Any other layer names no wiki whose engine writes there: the bag rides on, a rename refuses it by name, and a delete takes that one layer.
  return wiki === undefined ? (verb === "tiddler-delete" ? left : { ...move, bag }) : { ...move, recipe: wiki === DAEMON_WIKI_SLUG ? "default" : wiki };
}

/** What one crossing answers: landed, owed (the receiving door has not settled it yet), or refused with the drain's words. */
export type CrossAnswer = { readonly status: "landed"; readonly id: string; readonly outcome: string | null; readonly covered?: unknown } | { readonly status: "owed"; readonly id: string; readonly waits?: string } | { readonly status: "refused"; readonly detail: string };

/**
 * One crossing for a CALL (outside every door's pass): vow the put onto the lit receiving face's plane and wait for its own door's
 * outcome. A stale base lands by merge; a drain refusal answers refused.
 */
export async function crossLeave(ports: { readonly vow: (votum: ShoreVowInput) => Promise<string>; readonly outcomeOf: (holder: string, id: string) => Promise<VotumOutcome> },
  holder: string, entry: { readonly vowerGroup: string; readonly bag: string; readonly args: Readonly<Record<string, unknown>>; readonly act: string; readonly verb?: ShoreVotumVerb }): Promise<CrossAnswer> {
  const id = await ports.vow({ holder, vower: entry.vowerGroup, verb: entry.verb ?? "tiddler-put", args: { ...entry.args, bag: entry.bag }, act: entry.act });
  const outcome = await ports.outcomeOf(holder, id);
  if (outcome.status === "refused") return { status: "refused", detail: outcome.detail };
  return outcome.status === "landed" ? { status: "landed", id, outcome: outcome.outcome, ...(outcome.covered === undefined ? {} : { covered: outcome.covered }) } : { status: "owed", id, ...(outcome.waits === undefined ? {} : { waits: outcome.waits }) };
}

/**
 * The sender's door effect for `face-leave`. It runs INSIDE the sender's pass, so it never awaits another door's pass (two faces
 * leaving for each other would hold each other's passes forever): it crosses the vow once, reads whether the receiving door's outcome
 * already stands, and where it does not it waits (`VotumWaits`) and asks the receiving door to wake this one when it settles. A
 * refusal the receiving face signed settles it as `left: "refused"` with the drain's words; a passing fault settles nothing.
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
      id = await ports.vow({ holder, vower: ports.vowerGroup, verb: isShoreVotumVerb(word.verb) ? word.verb : "tiddler-put", args: { ...word.args, bag: word.bag }, act: word.act });
      crossed.set(key, id);
    }
    const outcome = await ports.outcomeNow(holder, id);
    // A fault that rests nowhere (the receiving island could not run the verb just then) leaves the votum open, so the leave waits with it.
    if (outcome.status === "owed" || (outcome.status === "refused" && outcome.open)) { ports.onSettled(holder, id, ports.wake); throw new VotumWaits(`face ${word.face} has not settled the put yet`); }
    crossed.delete(key);
    return outcome.status === "landed" ? { left: "landed", votum: id } : { left: "refused", detail: outcome.detail.slice(0, 480) };
  };
}

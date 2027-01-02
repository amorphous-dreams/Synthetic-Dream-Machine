/**
 * chore-face — NO SILENT STEWARD (keeper-and-hands#/the-direction). Every face that runs here runs in an engine of its own, and a
 * chore (a meme write, a projection, a promote, a sweep, a reconcile: anything that writes or signs) spends the authority of the one
 * face that asks. Each chore door builds a `ChoreAsk` and reads `actingFaceOf` (`@lararium/mesh/chore-ask`) over the faces that run:
 * the chore runs as the face asked, and its answer carries the `ChoreReceiptMark` naming that face (`chore`). Asked under a face that
 * runs no engine here it refuses `chore-face-not-mounted`, and never runs as another.
 *
 * THE GATE DENIES BY DEFAULT. Every verb reads as a chore except the ones `CHORE_FREE_VERBS` names with their reasons: the
 * reads, which keep their path, and the entries of the place, which act as the place and never as a face. A new verb stands a
 * chore until it joins the list with its reason. The face entries ride `session:act` as the session's own face, outside this gate.
 *
 */
import { actingFaceOf, choreReceiptMark, type ChoreAsk, type ChoreReceiptMark } from "@lararium/mesh/chore-ask";
import { callInnerVerbOf } from "@lararium/mesh/call-inner-verb";
import { litFacesOf } from "@lararium/mesh/lit-faces";
import type { Hand } from "@lararium/mesh/session-contract";
import { STORE_DOOR_FACE_VERBS, STORE_DOOR_VERBS } from "./store-door-verbs.js";

const READ = "reads and writes nothing under any face's authority";
const PLACE = "an entry of the place: acts as the place, never as a face";

/** The verbs that act under no face's authority, each with its reason; every other verb reads as a chore. */
export const CHORE_FREE_VERBS: Readonly<Record<string, string>> = Object.freeze({
  // The daemon island's reads (its content fence still judges each presenter).
  "where": READ, "unbound-docs": READ, "canon-layer": READ, "words-owed": READ,
  "meme-list": READ, "meme-project": "renders a meme root to text and answers it; writes nothing",
  "wiki-filter": READ, "tiddler-get": READ, "wiki-render": READ, "wiki-parse": READ, "wiki-status": READ, "wiki-survey": READ, "circle-list": READ,
  "filter-watch": "holds a filter subscription over the caller's reader view; its one record (`$:/state/lares/watch/<id>`) never persists",
  "list-wikis": READ, "share-list": READ, "working-layer-seat": READ, "intent-view": READ, "sealed-reading": READ, "events": READ,
  "realm-clock": READ,
  "realm-feed": "rolls the presenter's own leaf slot, its writer bound to the presenter; spends no other face's material",
  // The main thread's reads.
  "recall": READ, "status": READ, "rejim": READ, "worldline": READ, "worldline-compare": READ, "worldline-trajectory": READ,
  "analyze": READ, "ki": READ, "li": READ, "jing": READ, "couple-r": READ, "forecast": READ, "mismatch": READ, "flow": READ,
  "roster": READ, "inspect": READ, "residency": READ, "wiki-active": READ, "echo": READ, "ddate": READ,
  "vessel-end": "ends a standing wait by the person's word; writes and signs nothing under any face's authority",
  ...Object.fromEntries(STORE_DOOR_VERBS.filter((verb) => !STORE_DOOR_FACE_VERBS.has(verb)).map((verb) => [verb, PLACE])),
});

/** True for an entry of the place: it acts as the house, never as a face. */
export const isPlaceAct = (verb: string): boolean => Object.hasOwn(CHORE_FREE_VERBS, verb) && CHORE_FREE_VERBS[verb] === PLACE;

/** THE CHORES WHOSE `face=` NAMES THE FACE THEY WORK ON, each with its reason; on every other verb it names who asks ({@link asksAsNamed}). */
const WORKS_ON_A_FACE: Readonly<Record<string, string>> = Object.freeze({
  "INGEST": "a seed or an import names the face whose folder it reads in",
  "shore": "a list names the face whose shore it reads",
  ...Object.fromEntries([...STORE_DOOR_FACE_VERBS].map((verb) => [verb, "a store record's own face; its entry refuses a line that rides no session of it"])),
});
/** Whether `face=` on this verb names who asks, so the call runs in that face's engine or refuses. */
export const asksAsNamed = (verb: string): boolean => !Object.hasOwn(WORKS_ON_A_FACE, verb);

/**
 * The chore-free verbs that still write into a face's daemon layer, each with its reason. A chore-free verb passes the chore
 * gate (it spends no other face's material), but a write into the daemon layer can still enter that face's drain, so the
 * one-shot line's work gate takes it ({@link entersADrain}). The house lean: a write takes the gate unless proven outside every
 * face's drain.
 */
export const CHORE_FREE_WRITES: Readonly<Record<string, string>> = Object.freeze({
  "realm-feed": "rolls the presenter's lease slot in the daemon layer",
});

/** True for a verb whose one-shot dispatch writes into a face's layers: every chore, and each chore-free write. */
export function entersADrain(verb: string): boolean {
  return isChore(verb) || Object.hasOwn(CHORE_FREE_WRITES, verb);
}

/** True for a verb that writes or signs under the authority of the face that asks. */
export function isChore(verb: string): boolean {
  return !Object.hasOwn(CHORE_FREE_VERBS, verb);
}

/** A chore's verdict at a door: it acts for the face its mark names, or it refuses by class with the message naming the faces. */
export type ChoreAtDoor = { readonly ok: true; readonly mark: ChoreReceiptMark } | { readonly ok: false; readonly refusal: string; readonly message: string };

/**
 * The verdict a door reads for one verb, or null where no chore gate stands: a verb free of the gate, or a door that reads no faces
 * running (the floor). The ask designates `face`: a session's face, the face a one-shot names, or the worn one where it names none.
 * `actingFaceOf` judges it against the lit set and the faces that run here. Where custody names no set (`lit` null or empty: it rests
 * shut, or the door holds no reader), the asked face stands as the set, so it narrows nothing and the running faces alone judge.
 */
export function choreAtDoor(input: {
  readonly verb: string; readonly face: number; readonly lit: readonly number[] | null;
  /** The verb's args: a `call` meets the gate as the verb its word names (`callInnerVerbOf`), never as its envelope. */
  readonly args?: Readonly<Record<string, unknown>>;
  /** The faces that run here, each in its own engine; absent at the floor. */
  readonly composed: readonly number[] | undefined;
  readonly hand: Hand; readonly session: string | null; readonly generation: number | null;
}): ChoreAtDoor | null {
  if (input.composed === undefined || !isChore(callInnerVerbOf(input.verb, input.args))) return null;
  const read = litFacesOf(input.lit && input.lit.length > 0 ? input.lit : [input.face]);
  if (!read.ok) return { ok: false, refusal: read.refusal, message: read.message };
  const ask: ChoreAsk = { chore: input.verb, face: input.face, asker: { hand: input.hand, session: input.session, generation: input.generation } };
  const acting = actingFaceOf(ask, read.faces, input.composed);
  return acting.ok ? { ok: true, mark: choreReceiptMark(ask, acting.face) } : acting;
}

/**
 * chore-face — NO SILENT STEWARD (keeper-and-hands#/the-direction). The daemon island mounts one face, the daemon mount, so
 * every chore it runs (a meme write, a projection, a promote, a sweep, a reconcile, a kahua stage: anything it writes or signs)
 * spends the mount's authority, whichever lit face asked. This process carries the mount alone, so each chore door builds a
 * `ChoreAsk` and reads `actingFaceOf` (`@lararium/mesh/chore-ask`) with the mount as the one face carried: asked under the
 * mount the chore runs and its answer carries the `ChoreReceiptMark` naming that face (`chore`); asked under another lit face
 * it refuses `chore-face-not-mounted`, naming both, and never runs as the mount. A face island per lit face rides the road
 * as `C13` in the ONE FACE band (rank 34).
 *
 * THE GATE DENIES BY DEFAULT. Every verb reads as a chore except the ones `CHORE_FREE_VERBS` names with their reasons: the
 * reads, which keep their path, and the entries of the place, which act as the place and never as a face. A new verb stands a
 * chore until it joins the list with its reason. The face entries ride `session:act` as the session's own face, outside this gate.
 *
 */
import { actingFaceOf, choreReceiptMark, type ChoreAsk, type ChoreReceiptMark } from "@lararium/mesh/chore-ask";
import { litFacesOf } from "@lararium/mesh/lit-faces";
import type { Hand } from "@lararium/mesh/session-contract";
import { STORE_DOOR_FACE_VERBS, STORE_DOOR_VERBS } from "./store-door-verbs.js";

const READ = "reads and writes nothing under any face's authority";
const PLACE = "an entry of the place: acts as the place, never as a face";

/** The verbs a session of a face other than the mount still places, each with its reason; every other verb reads as a chore. */
export const CHORE_FREE_VERBS: Readonly<Record<string, string>> = Object.freeze({
  // The daemon island's reads (its content fence still judges each presenter).
  "where": READ, "resolve": READ, "unbound-docs": READ, "fresher-canon": READ, "canon-layer": READ,
  "meme-list": READ, "meme-project": "renders a meme root to text and answers it; writes nothing",
  "wiki-filter": READ, "tiddler-get": READ, "wiki-render": READ, "wiki-status": READ, "circle-list": READ,
  "filter-watch": "holds a filter subscription over the caller's reader view; its one record (`$:/state/lares/watch/<id>`) never persists",
  "list-wikis": READ, "share-list": READ, "working-layer-seat": READ, "intent-view": READ, "sealed-reading": READ, "events": READ,
  "realm-clock": READ,
  "realm-feed": "rolls the presenter's own leaf slot, its writer bound to the presenter; spends no mounted face's material",
  // The main thread's reads.
  "recall": READ, "status": READ, "rejim": READ, "worldline": READ, "worldline-compare": READ, "worldline-trajectory": READ,
  "analyze": READ, "ki": READ, "li": READ, "jing": READ, "couple-r": READ, "forecast": READ, "mismatch": READ, "flow": READ,
  "roster": READ, "inspect": READ, "residency": READ, "wiki-active": READ, "echo": READ, "ddate": READ,
  "vessel-end": "ends a standing wait by the person's word; writes and signs nothing under any face's authority",
  ...Object.fromEntries(STORE_DOOR_VERBS.filter((verb) => !STORE_DOOR_FACE_VERBS.has(verb)).map((verb) => [verb, PLACE])),
});

/**
 * EACH HAT REACHED BY NAME: the chores a LIT sibling's own session carries as ITSELF, on its own lane (the island's per-face
 * lane writes that face's own document, sealed under its own chain): the one put, the one delete and the oracle cast, by the
 * verb the island registers for each (the call's seats dispatch to these), which land through that face's own engine in its
 * own working document, or in its own lane's document where the call names that bag. Every other chore still spends the
 * mount's authority alone and refuses from a sibling's session.
 */
export const FACE_LANE_CHORES: ReadonlySet<string> = new Set(["tiddler-put", "tiddler-delete", "oracle-cast"]);

/**
 * THE LANE READS THE INNER VERB, NEVER THE ENVELOPE (the familiar's ruling, 2026-12-12): the one door sends every word as
 * `call`, so the gate judges a call by the verb its word names. Each name a call carries today (the verb word, each skin's
 * spelling, the carrier's address in both spellings) maps to the verb the island registers for it: a lane chore's name
 * reaches the lane, a read's name keeps the read's path, and any other word, a sigil (it reads its word in the VM alone)
 * or a call naming none stays the envelope, a chore, so it keeps the gate. Bare `call` never joins the lane. Every verb a
 * call reaches answers in the engine of the face whose session placed it (`face-lane`), so a layer that moves a word's
 * route still moves no write onto the mount.
 */
export const CALL_WORD_VERBS: Readonly<Record<string, string>> = Object.freeze({
  "put": "tiddler-put", "lares put": "tiddler-put", "lar:///engine.record.puts": "tiddler-put", "engine.record.puts": "tiddler-put",
  "delete": "tiddler-delete", "lares delete": "tiddler-delete", "lar:///engine.record.removes": "tiddler-delete", "engine.record.removes": "tiddler-delete",
  "oracle cast": "oracle-cast", "lares oracle cast": "oracle-cast", "oracle-cast": "oracle-cast", "act lar:///library.oracle.speaks": "oracle-cast",
  "lar:///library.oracle.speaks": "oracle-cast", "library.oracle.speaks": "oracle-cast",
  "get": "tiddler-get", "lares get": "tiddler-get", "lar:///engine.record.reads": "tiddler-get", "engine.record.reads": "tiddler-get",
  "lar:///engine.filter.pages": "wiki-filter", "engine.filter.pages": "wiki-filter",
});

/** The verb the gate judges: a `call`'s inner verb where its word names one this table maps, else the verb itself. */
export function gateVerbOf(verb: string, args: Readonly<Record<string, unknown>> | undefined): string {
  if (verb !== "call" || args === undefined || typeof args["verb"] !== "string") return verb;
  return CALL_WORD_VERBS[args["verb"].trim().replace(/\s+/g, " ")] ?? verb;
}

/**
 * The chore-free verbs that still write into a face's daemon layer, each with its reason. A chore-free verb passes the chore
 * gate (it spends no mounted face's material), but a write into the daemon layer can still enter that face's drain, so the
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

/** True for a verb that writes or signs under the daemon mount's authority. */
export function isChore(verb: string): boolean {
  return !Object.hasOwn(CHORE_FREE_VERBS, verb);
}

/** A chore's verdict at a door: it acts for the face its mark names, or it refuses by class with the message naming the faces. */
export type ChoreAtDoor = { readonly ok: true; readonly mark: ChoreReceiptMark } | { readonly ok: false; readonly refusal: string; readonly message: string };

/**
 * The verdict a door reads for one verb, or null where no chore gate stands: a verb free of the gate, or a vessel that
 * mounts no face (the floor, or a door handed no mount reader). The ask designates `face` (a session's face, the face a
 * one-shot names, or with none named the mount, as `face.resolve` answers a seat); `actingFaceOf` judges it against the lit set
 * and the one face this process carries, the daemon mount. Where custody names no set (`lit` null or empty: it rests shut,
 * or the door holds no reader), the lit set reads as the mount and the asked face, so it narrows nothing and the carry alone
 * judges.
 */
export function choreAtDoor(input: {
  readonly verb: string; readonly face: number; readonly mount: number | null; readonly lit: readonly number[] | null;
  /** The verb's args: a `call` reads its inner verb through them (`gateVerbOf`). */
  readonly args?: Readonly<Record<string, unknown>>;
  /** The sibling faces composed beside the mount: a session wearing one carries its own lane's chores (`FACE_LANE_CHORES`). */
  readonly composed?: readonly number[];
  readonly hand: Hand; readonly session: string | null; readonly generation: number | null;
}): ChoreAtDoor | null {
  const verb = gateVerbOf(input.verb, input.args);
  if (input.mount === null || !isChore(verb)) return null;
  const read = litFacesOf(input.lit && input.lit.length > 0 ? input.lit : [...new Set([input.mount, input.face])]);
  if (!read.ok) return { ok: false, refusal: read.refusal, message: read.message };
  const ask: ChoreAsk = { chore: input.verb, face: input.face, asker: { hand: input.hand, session: input.session, generation: input.generation } };
  // A lit sibling's session carries its own lane's chores as itself: the process carries that face for this act alone.
  const carried = FACE_LANE_CHORES.has(verb) && input.face !== input.mount && (input.composed ?? []).includes(input.face)
    ? [input.mount, input.face] : [input.mount];
  const acting = actingFaceOf(ask, read.faces, carried);
  return acting.ok ? { ok: true, mark: choreReceiptMark(ask, acting.face) } : acting;
}

/**
 * answer-home — where a verb's answer waits for its caller: the vessel's memory, and nowhere else.
 *
 * THE ANSWER FAMILIES BELONG TO THE ACT. A verb's outcome (its verdict entry and its whole body) and the effect index a
 * done outcome writes beside it serve the caller that waits on that act, in the life of the process that ran it. Nothing
 * here must outlive the process (the crucible test): a restart begins with an empty home, a caller whose wait ended reads
 * `unknown` (the honest "no idea"), and what the act changed rests where the act wrote it, under that layer's own rest.
 * So the home holds no document, no Repo and no rest: one bounded memory store per realm ({@link answerStore}) and one
 * bounded ring of whole bodies per store ({@link answerRingOf}). Two realms (the daemon island and the vessel) each hold
 * one; the island's store hands each answer across its own message (`DaemonMsg_FloorAnswer`).
 *
 * THE VESSEL'S STANDING SAYS WHY AN ACT CANNOT RUN. A locked vessel (its key stays shut) and a faceless place (no face
 * founded here) refuse by name, on every platform ({@link VESSEL_LOCKED}, {@link PLACE_FACELESS}); the composition reads
 * its standing once off the secret home's custody ({@link vesselStandingOf}) and an unlock composes again.
 *
 * The vessel's control document burned whole; its families moved to their owning homes (the heleuma code-meme's DAM
 * names each, lar:///ha.ka.ba/lararium/mesh/answer-home#/dam).
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/answer-home
 */
import type { Repo } from "@automerge/automerge-repo";
import { SecretHomeUnavailable, secretHomeRestOf } from "./secret-home.js";
import { CompositeStore } from "./composite-store.js";
import type { ChangeOrigin, LarTiddlerChange, LarTiddlerRecord, LarTiddlerStore } from "./tiddler-store.js";
import { RETIRED_EVENT_ID, effectRecordUri } from "./effect-record.js";
import { canonicalJsonBytes } from "./crypto.js";
import { ANSWER_HOME_ID } from "./lar-uris.js";
import { EFFECT_URI_PREFIX, OUTCOME_URI_PREFIX } from "./verb-tiddler.js";

export { ANSWER_HOME_ID };

// ── The vessel's standing ───────────────────────────────────────────────────────────────────────

/** THE ONE NAME A LOCKED VESSEL REFUSES UNDER, on every platform: the node vessel's verb door, the CLI's direct holder and
 *  the browser's locked boot all answer it (operator ruling 2026-11-09, "locked hearth fails closed"). */
export const VESSEL_LOCKED = "vessel-locked";
/** The refusal of a place that holds no face: the secret home mints with the face, so a faceless place holds none. */
export const PLACE_FACELESS = "place-faceless";

export type VesselRefusal = typeof VESSEL_LOCKED | typeof PLACE_FACELESS;

export class VesselUnavailable extends Error {
  override readonly name = "VesselUnavailable";
  constructor(readonly why: string, readonly refusal: VesselRefusal) {
    super(`${refusal}: ${why}`);
  }
}

const LOCKED_WHY = "the vessel's key stays shut, so no act that needs it runs until `lares wear` reopens it (it re-dials the pūlama, which reopens it; no route asked where a pūlama stands)";
const FACELESS_WHY = "this place holds no face, and a vessel's acts stand with the face; stop the vessel, then `lares found hearth=true name='<label>'` lifts the place and founds persona zero at the pūlama";

/** The refusal a locked vessel answers. */
export function vesselLockedRefusal(why: string = LOCKED_WHY): VesselUnavailable {
  return new VesselUnavailable(why, VESSEL_LOCKED);
}

/** The refusal a faceless place answers. */
export function placeFacelessRefusal(why: string = FACELESS_WHY): VesselUnavailable {
  return new VesselUnavailable(why, PLACE_FACELESS);
}

/**
 * READ THE VESSEL'S STANDING off the secret home's custody: null where the vessel's key stands (or stands on demand), the
 * refusal by name where it does not. A holder that stands its key on demand (`standKey`) opens the custody entry first: a
 * custody that names no secret home holds no face (`place-faceless`), any other refusal kept the key shut
 * (`vessel-locked`). A Repo bound to no sealed rest stands open where it rests nothing (a suite's storage-less Repo) and
 * faceless where it rests bytes (a place that holds no face).
 */
export async function vesselStandingOf(repo: Repo): Promise<VesselUnavailable | null> {
  const rest = secretHomeRestOf(repo);
  if (rest === null) {
    return (repo as unknown as { storageSubsystem?: unknown }).storageSubsystem !== undefined ? placeFacelessRefusal() : null;
  }
  if (rest.holdsKey()) return null;
  if (!rest.standKey) return vesselLockedRefusal();
  try {
    return (await rest.standKey()) ? null : vesselLockedRefusal();
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    if (e instanceof SecretHomeUnavailable) return placeFacelessRefusal(`${FACELESS_WHY} (${why})`);
    return vesselLockedRefusal(`the vessel's key did not open: ${why}`);
  }
}

// ── The answer store: verdict entries and the effect index, in memory ─────────────────────────────────

/** How many answers (verdict entries and effect entries) an answer store holds before the oldest leaves. */
export const ANSWER_STORE_RING = 1024;

/** Whether `title` names a verb's answer (its outcome, or the effect index a done outcome writes beside it). */
export function isAnswerTitle(title: string): boolean {
  return title.startsWith(OUTCOME_URI_PREFIX) || title.startsWith(EFFECT_URI_PREFIX);
}

/** The refusal a foreign title meets: the answer store holds answers alone. */
export class AnswerTitleForeign extends Error {
  override readonly name = "AnswerTitleForeign";
  readonly refusal = "answer-title-foreign";
  constructor(readonly title: string) {
    super(`answer-title-foreign: the answer store holds verb answers alone (${OUTCOME_URI_PREFIX}…, ${EFFECT_URI_PREFIX}…); "${title}" rests in the layer its act writes`);
  }
}

/**
 * THE ANSWER STORE: one realm's verdict entries and effect entries, held in memory for the callers that wait on them.
 *
 * A put lands an answer title and the oldest leaves once {@link ANSWER_STORE_RING} wait; a foreign title refuses
 * `answer-title-foreign` by name. A listing answers what the store holds now; a removal takes one answer out. `onAnswer`
 * hears each answer this store takes: the daemon island hands its answers to the vessel this way, since the island's
 * store and the vessel's hold two memories in two realms. Nothing rests: no Repo holds it, and a restart begins empty.
 */
export function answerStore(onAnswer?: (record: LarTiddlerRecord, origin: ChangeOrigin) => void): CompositeStore {
  const answers = new Map<string, LarTiddlerRecord>();
  // The home's retirement marker, which every write through a composite reads first: the answer home never retires.
  const retiredMarker = effectRecordUri(ANSWER_HOME_ID, RETIRED_EVENT_ID);
  const listeners = new Set<(change: LarTiddlerChange) => void>();
  const tell = (title: string, record: LarTiddlerRecord | null, origin: ChangeOrigin): void => {
    for (const fn of [...listeners]) { try { fn({ title, record, origin, bag: ANSWER_HOME_ID }); } catch { /* a listener's fault stays its own */ } }
  };
  const take = (title: string, origin: ChangeOrigin): void => {
    if (answers.delete(title)) tell(title, null, origin);
  };
  const store: LarTiddlerStore = {
    listVisible: async () => [...answers.keys()],
    get: async (title: string) => {
      if (isAnswerTitle(title)) return answers.get(title) ?? null;
      if (title === retiredMarker) return null;
      throw new AnswerTitleForeign(title);
    },
    put: async (record: LarTiddlerRecord, origin: ChangeOrigin) => {
      const title = String(record.tiddler.title);
      if (!isAnswerTitle(title)) throw new AnswerTitleForeign(title);
      answers.delete(title);
      answers.set(title, record);
      while (answers.size > ANSWER_STORE_RING) take(answers.keys().next().value as string, origin);
      tell(title, record, origin);
      onAnswer?.(record, origin);
    },
    tombstone: async (title: string, origin: ChangeOrigin) => { take(title, origin); },
    remove: async (title: string, origin: ChangeOrigin) => { take(title, origin); },
    writeFamily: async (puts, removes, origin, options) => {
      for (const title of [...removes, ...(options?.retracts ?? [])]) take(title, origin);
      for (const entry of puts) await store.put(entry, origin);
    },
    subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
  };
  const home = new CompositeStore();
  home.addLayer({ bagId: ANSWER_HOME_ID, store, writable: true, defaultWritable: true });
  return home;
}

// ── The answer ring: where a verb's whole answer waits for its caller ─────────────────────────────

/** How many whole answers a vessel's answer ring holds before the oldest leaves. */
export const ANSWER_RING_COUNT = 1024;
/** How many bytes of whole answers the ring holds before the oldest leaves (16 MiB). */
export const ANSWER_RING_BYTES = 16 * 1024 * 1024;

/**
 * THE ANSWER RING: the whole outcomes of the verbs a vessel ran, in memory alone, for the callers that wait on them.
 *
 * The answer store holds a VERDICT ENTRY per write (`verb-tiddler` `verdictEntryOf`) and no body. The body (the `results`
 * map, the `touched` report) rides here: the island puts each whole outcome into its ring, the ring's hand-off carries it
 * to the vessel's ring across the island's own message, and the door answers its caller from it. Two bounds hold it, and
 * neither reads a clock: {@link ANSWER_RING_COUNT} answers or {@link ANSWER_RING_BYTES} bytes, whichever binds first; the
 * oldest leaves, and the answer just put stays through its own put, so its waiter reads it. An id whose body left answers
 * from its verdict entry (`releasedBodyOf`), or, for a read that left no entry, runs again.
 */
export interface AnswerRing {
  /** Hold one whole outcome under its request id; a second put under one id replaces the first. */
  put(record: LarTiddlerRecord): void;
  /** The whole outcome held for `requestId`, or null once it left (or never came). */
  get(requestId: string): LarTiddlerRecord | null;
  /** Hear each answer as the ring takes it. Answers the unsubscribe. */
  subscribe(fn: (requestId: string, record: LarTiddlerRecord) => void): () => void;
  /** Let every answer go, as a restart does. */
  clear(): void;
  /** How many answers the ring holds, and what they weigh. */
  readonly size: number;
  readonly bytes: number;
}

/** A ring under its own bounds; each answer store carries one (`answerRingOf`). */
export function makeAnswerRing(bounds: { readonly count?: number; readonly bytes?: number } = {}): AnswerRing {
  const count = bounds.count ?? ANSWER_RING_COUNT;
  const limit = bounds.bytes ?? ANSWER_RING_BYTES;
  const held = new Map<string, { readonly record: LarTiddlerRecord; readonly weight: number }>();
  const listeners = new Set<(requestId: string, record: LarTiddlerRecord) => void>();
  let weight = 0;
  const drop = (requestId: string): void => {
    const entry = held.get(requestId);
    if (entry === undefined) return;
    held.delete(requestId);
    weight -= entry.weight;
  };
  return {
    put(record) {
      const title = String(record.tiddler.title ?? "");
      if (!title.startsWith(OUTCOME_URI_PREFIX)) return;
      const requestId = title.slice(OUTCOME_URI_PREFIX.length);
      let measured = 0;
      // An answer whose fields will not canonicalise still answers its caller; it weighs its text alone.
      try { measured = canonicalJsonBytes(record.tiddler).length; } catch { measured = String(record.tiddler["results"] ?? "").length; }
      drop(requestId);
      held.set(requestId, { record, weight: measured });
      weight += measured;
      // The oldest leaves first; the answer just put stays, so a lone answer past the byte bound leaves at the next put.
      while (held.size > 1 && (held.size > count || weight > limit)) drop(held.keys().next().value as string);
      for (const fn of [...listeners]) { try { fn(requestId, record); } catch { /* a listener's fault stays its own */ } }
    },
    get: (requestId) => held.get(requestId)?.record ?? null,
    subscribe(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    clear() { held.clear(); weight = 0; },
    get size() { return held.size; },
    get bytes() { return weight; },
  };
}

const answerRings = new WeakMap<object, AnswerRing>();

/**
 * THE RING AN ANSWER STORE CARRIES, one per store, minted at its first asking. The island's `writeOutcome` and the door
 * that answers a caller each name the ring by the answer store they already hold: where one process holds one store (a
 * suite, a browser vessel's single realm) they share the ring itself, and where the island and the vessel hold two stores
 * in two realms the island's ring hands each answer across (`DaemonMsg_FloorAnswer` with `answer: true`).
 */
export function answerRingOf(answers: object): AnswerRing {
  let ring = answerRings.get(answers);
  if (ring === undefined) { ring = makeAnswerRing(); answerRings.set(answers, ring); }
  return ring;
}

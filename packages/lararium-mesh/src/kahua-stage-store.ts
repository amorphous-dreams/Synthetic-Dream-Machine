/**
 * kahua-stage-store — the store a recipe layer mounts for a face's kahua stage: it reads the FOLD, never the doc's titles.
 *
 * Every member of the face syncs the stage doc and any of them can write any tiddler into it. So this store reads no
 * tiddler by title: it folds the doc's act records through `foldKahuaActs` under the face's grant and serves the standing
 * items (`kahuaItemTiddlers`) and nothing else. A plain tiddler, a hand edit over a lifted title, a projected item another
 * device wrote, an act another face signed or an act no grant holds reads as absent. Siblings read as siblings on every
 * device, since the fold, never a CRDT pick over one title, decides them.
 *
 * THE READING RESTS UNTIL THE DOCUMENT OR THE FACE MOVES. A read answers from the items folded for the document object and the
 * face object in hand; every change hands the handle a new document object, and every KEL board snapshot a new face. A move
 * reads only the act records that moved: a record's own reading (shape, signature, cid) stays with the record object the
 * document holds, so a new act runs one signature and a moved face runs none.
 *
 * Two fences sit before the fold. The doc must stand at the face's derived stage url (`kahuaStageDocUrl`): a catalog entry
 * names where to mount, never what to trust, so an entry pointing at a copy that drops a withdraw reads nothing. And the
 * face must read (`face()` answers its group and grant): no face, no stage.
 *
 * The face can move under a running reader (a rotation merged into the KEL board replica): `faceChanges` wakes the same
 * re-fold the doc's changes run, so subscribers hear the items a new roster drops or a carry restores.
 *
 * The store takes no write: a lift lands through the kahua door alone, as a signed act.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage
 */
import type { DocHandle } from "@automerge/automerge-repo";
import type { LarDoc } from "./base-doc.js";
import { foldKahuaActs, kahuaActEntries, kahuaActOf, kahuaItemTiddlers, kahuaStageDocUrl, readKahuaActRecord, type KahuaActReading, type KahuaFoldFace } from "./kahua-stage.js";
import type { ChangeOrigin, LarTiddlerChange, LarTiddlerRecord, LarTiddlerStore } from "./tiddler-store.js";

/** The face a stage reads under: its group, the current roster every standing act's signer holds, the epoch rosters history reads. */
export type KahuaStageFace = KahuaFoldFace;

export class KahuaStageWriteRefusal extends Error {
  override name = "KahuaStageWriteRefusal";
  constructor(title: string) { super(`kahua-stage-read-only: "${title}" lands on the kahua stage only by a signed lift through the kahua door`); }
}

/** The stage reads its fold as the doc stands, so it owes no replay and no sync flush: a joining stage lands through the composite (`CompositeStore.addLayer`). */
export type KahuaStageStore = LarTiddlerStore & { readNow(title: string): { record: LarTiddlerRecord | null } };

type Items = ReadonlyMap<string, LarTiddlerRecord>;

const NOTHING: Items = new Map();

export function kahuaStageStore(opts: {
  readonly handle: DocHandle<LarDoc>;
  readonly bagId?: string;
  /** The face this stage reads under, read at each fold; null where no face stands. */
  readonly face: () => KahuaStageFace | null;
  /** Wake a re-fold when the face may have moved; returns the unsubscribe. */
  readonly faceChanges?: (fn: () => void) => () => void;
}): KahuaStageStore {
  const { handle } = opts;
  // THE ITEMS OF ONE DOCUMENT UNDER ONE FACE. Every `get`, miss included, and every enumeration asks for them, and a floor replay
  // asks once per title it lands. They hold while BOTH the document object and the authority (the face object the live reading
  // hands out, one per KEL board snapshot) stand as the ones they folded under, so no revoked reading outlives its authority.
  let folded: { readonly doc: LarDoc | undefined; readonly face: KahuaStageFace; readonly out: Items } | null = null;
  // EACH ACT RECORD'S OWN READING, beside the record object the document held it in. A document hands back the same object for
  // a record no change touched, so its reading stands; a new or rewritten record reads afresh.
  let read: { readonly group: string; readonly acts: ReadonlyMap<string, { readonly record: unknown; readonly reading: KahuaActReading }> } | null = null;
  const items = (): Items => {
    const face = opts.face();
    if (!face) return NOTHING;
    const doc = handle.doc();
    if (folded && folded.face === face && folded.doc === doc) return folded.out;
    const out = handle.url === kahuaStageDocUrl(face.group) ? fold(doc, face) : NOTHING;
    folded = { doc, face, out };
    return out;
  };
  const fold = (doc: LarDoc | undefined, face: KahuaStageFace): Items => {
    const stood = read?.group === face.group ? read.acts : null;
    const acts = new Map<string, { readonly record: unknown; readonly reading: KahuaActReading }>();
    for (const [key, record] of kahuaActEntries(doc, face.group)) {
      const was = stood?.get(key);
      if (was && was.record === record) { acts.set(key, was); continue; }
      const raw = kahuaActOf(record);
      if (raw !== undefined) acts.set(key, { record, reading: readKahuaActRecord(raw, face.group) });
    }
    read = { group: face.group, acts };
    const reading = foldKahuaActs([...acts.values()].map((act) => act.reading), face);
    const out = new Map<string, LarTiddlerRecord>();
    for (const [title, fields] of Object.entries(kahuaItemTiddlers(reading))) {
      // An item's head cid and its sibling cids name every field it carries, so an item whose cids stand keeps its record object.
      const was = folded?.out.get(title)?.tiddler as Record<string, unknown> | undefined;
      out.set(title, was && was["kahua-cid"] === fields["kahua-cid"] && was["kahua-siblings"] === fields["kahua-siblings"]
        ? folded!.out.get(title)!
        : Object.freeze({ tiddler: Object.freeze({ ...fields, title }) }) as LarTiddlerRecord);
    }
    return out;
  };
  const listeners = new Set<(change: LarTiddlerChange) => void>();
  const origin: ChangeOrigin = { kind: "crdt-remote", edgeIsland: opts.bagId ?? "kahua" };
  const tell = (title: string, record: LarTiddlerRecord | null): void => {
    const change: LarTiddlerChange = { title, record, origin, ...(opts.bagId !== undefined ? { bag: opts.bagId } : {}) };
    for (const fn of listeners) fn(change);
  };
  // Each move of the document or the face folds again; subscribers hear the items whose verified reading moved, and nothing a
  // raw write alone touched. An item that stands keeps its record object, so the object itself tells a move.
  let told: Items = items();
  const onChange = (): void => {
    const next = items();
    if (next === told) return;
    if (listeners.size > 0) {
      for (const [title, record] of next) if (told.get(title) !== record) tell(title, record);
      for (const title of told.keys()) if (!next.has(title)) tell(title, null);
    }
    told = next;
  };
  handle.on("change", onChange);
  opts.faceChanges?.(onChange);
  const refuse = async (title: string): Promise<never> => { throw new KahuaStageWriteRefusal(title); };

  return {
    async listVisible() { return [...items().keys()]; },
    async get(title) { return items().get(title) ?? null; },
    // The fold rests in memory, so it answers at once: one layer that cannot leaves the whole stack unable to say where a title rests.
    readNow(title) { return { record: items().get(title) ?? null }; },
    async getHeads() { return null; },
    put: (record) => refuse(record.tiddler.title),
    tombstone: (title) => refuse(title),
    remove: (title) => refuse(title),
    subscribe(fn) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
  };
}

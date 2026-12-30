/**
 * parallel-drafts — Talk-Story conflict SURFACING over one bag's Automerge doc.
 *
 * A content merge assigns moved fields, so concurrent values on one field resolve by
 * Automerge's deterministic last-writer-wins: one value reads live and the other survives only as a
 * conflict op. This module reads those ops (`getConflicts`) and answers every concurrent value as an
 * ATTRIBUTED PARALLEL DRAFT in TW5's own draft shape — `Draft of '<title>' by <who>`, carrying
 * `draft.of` / `draft.title` — so the losing edit stays reachable beside the winner.
 *
 * It detects and records; it never decides (residency-model #/conflict-resolution). Each conflict op
 * id appears in exactly one draft, with operations across distinct fields grouped when possible. Two
 * same-writer operations on one field remain distinct drafts. The live value
 * stays exactly what the CRDT merged; nothing here writes, refuses, or picks. The operators — or
 * their agents, through Talk Story — read the drafts and author the resolving edit.
 *
 * Automerge drops a conflict from `getConflicts` on the next write to that property, so a surfaced
 * draft lives only until then unless a reader keeps it. The READING wiki keeps it (operator ruling):
 * its island adaptor, registered as a `ParallelDraftsReader`, persists every draft off the live value
 * beside its page, in the layer a save of the page lands in, where it stands as a quiet badge until a human discards it.
 *
 * A draft's fields:
 *   - every field of the live record, overlaid with THIS actor's value for each conflicted field
 *     (a whole-record conflict — two actors creating one title concurrently, who say some field two
 *     ways — takes the actor's whole record instead; `automerge-doc-store/made-apart.ts` joins the rest);
 *   - `lar-conflict-actor`  — the Automerge actor that wrote these values;
 *   - `lar-conflict-ops`    — the operation ids grouped into this draft;
 *   - `lar-conflict-fields` — the conflicted field names, space-separated (`*` for a whole record);
 *   - `lar-conflict-live`   — the conflicted fields whose live value is THIS actor's, space-separated
 *     (`*` when its whole record reads live; empty when none does). Last-writer-wins resolves each
 *     key on its own, so the live record can be a mosaic of several actors' values.
 *   - `lar-conflict-hearth` — on a hand's own draft alone (the disk's, the page's), the hearth it moved at (`hearth-roster` `hearthName`);
 * A field one hand removed and another edited stands as edited: the engine keeps the set, nothing gets lost, and no draft stands.
 * WORDS A DELETE NEVER SAW surface beside these too (`AutomergeDocStore`, `_surfaceUnseen`): the whole record as
 * `Draft of '<title>' #<digest>`, the digest of the page's own object and its words, so every device that holds the history names one draft.
 * `lar-conflict-words` on every draft digests what clashed and whose it was: the history of the layer that took it then answers whether these very
 * words stood there once, closed since or not (`AutomergeDocStore.everHeldWords`).
 * `<who>` reads the actor's own `modifier` value when it wrote one, else the actor id; colliding names
 * gain actor and operation identity so titles remain unique even for one actor.
 */

import { getChangesMetaSince, getConflicts, view } from "@automerge/automerge";
import type { LarTiddlerRecord } from "./tiddler-store.js";
import type { LarDoc } from "./base-doc.js";
import { ownEntry, plainRecord, plainValue } from "./stored-value.js";
import { STAMP_FIELDS, compareValue, formOf, isContainer } from "./field-form.js";
import { canonicalJson, restedText } from "./field-form-structure.js";
import { sha256HexSync } from "./crypto.js";
import { clashesIn, foldsByIntent, wovenAt } from "./automerge-doc-store/fold.js";
import { apartFrom } from "./automerge-doc-store/made-apart.js";
import { WOVEN_APART } from "./automerge-doc-store/weave-value.js";
import { holdsLines, lineSides, textOfLines } from "./line-text.js";
import { clashDraftTitle } from "./draft-title.js";

/** What a doc store raises when a change leaves concurrent values standing on a record. */
export interface ParallelDraftsChange {
  readonly title:  string;
  readonly bag:    string | undefined;
  readonly drafts: readonly LarTiddlerRecord[];
  /** The words (`lar-conflict-words`) the same lost page read as while fewer of its edits had arrived, off the history. A draft that holds them gives way. */
  readonly earlier?: () => readonly string[];
}

/**
 * A reader that persists or shows surfaced drafts. A projection that carries `onParallelDrafts` and
 * registers on a doc store (`AutomergeDocStore.addProjection`) hears every surfacing that store raises.
 */
export interface ParallelDraftsReader {
  /** May answer a promise that settles once the drafts stand kept; a store that surfaces BEFORE it writes
   *  (a removal that meets a concurrent set) waits on it. */
  onParallelDrafts(change: ParallelDraftsChange): void | Promise<void>;
}

/** Words that rest beneath a mark whose hand never saw them: the page, its layer, and the digest that names these very words (`lar-conflict-words`). */
export interface RestsBeneath { readonly title: string; readonly bag: string | undefined; readonly words: string }
/** A reader that tells a person of them. A projection that carries it hears every such word a store it registers on reads. */
export interface RestsBeneathReader { onRestsBeneath(change: RestsBeneath): void }
export function readsRestsBeneath(p: object): p is RestsBeneathReader {
  return typeof (p as Partial<RestsBeneathReader>).onRestsBeneath === "function";
}

/** Does this projection read surfaced drafts? */
export function readsParallelDrafts(p: object): p is ParallelDraftsReader {
  return typeof (p as Partial<ParallelDraftsReader>).onParallelDrafts === "function";
}

/**
 * The drafts that carry a value the live record does NOT — the ones the next write to that property
 * would erase from `getConflicts`. A draft whose every conflicted field reads live IS the live record,
 * so keeping it adds nothing; this reads the merge's own result and picks nothing.
 */
export function draftsOffLive(drafts: readonly LarTiddlerRecord[]): LarTiddlerRecord[] {
  return drafts.filter((d) => {
    const conflicted = String(d.tiddler["lar-conflict-fields"] ?? "").split(" ").filter(Boolean);
    const live = new Set(String(d.tiddler["lar-conflict-live"] ?? "").split(" ").filter(Boolean));
    return conflicted.some((f) => !live.has(f));
  });
}

export { clashDraftTitle, handAt, parallelDraftTitle, unseenDraftTitle, drafterOf } from "./draft-title.js";

/** Fields as two sides compare them: each in the VM's form, the stamps aside; `only` names the fields that count, every one where it stands unnamed. */
export function wordsOf(fields: Record<string, unknown>, only?: readonly string[]): string {
  const plain = plainValue(fields) as Record<string, unknown>;
  return canonicalJson(Object.fromEntries(Object.entries(plain).filter(([key]) => !STAMP_FIELDS.has(key) && (only === undefined || only.includes(key))).map(([key, value]) => [key, compareValue(key, value, plain)])));
}

/** What a draft's words hash to: the operations that wrote them, and the fields that clashed (every field where a whole record did). */
export const conflictWords = (ops: readonly string[], fields: Record<string, unknown>, only?: readonly string[]): string => sha256HexSync(`${ops.join(" ")}\n${wordsOf(fields, only)}`).slice(0, 32);

/** Whether a kept copy still says what the history gave it: a hand that wrote on in it, or gave it another name, makes it that hand's own. One whose words cannot be reckoned again reads as written on. */
export function untouchedCopy(draft: Readonly<Record<string, unknown>>): boolean {
  const ops = draft["lar-conflict-ops"], clashed = String(draft["lar-conflict-fields"] ?? "");
  if (typeof ops !== "string" || draft["draft.title"] !== draft["draft.of"]) return false;
  const said = Object.fromEntries(Object.entries(draft).filter(([field]) => !field.startsWith("lar-conflict-") && field !== "draft.of" && field !== "draft.title"));
  return conflictWords(ops.split(" "), { ...said, title: draft["draft.of"] }, clashed === "*" ? undefined : clashed.split(" ")) === draft["lar-conflict-words"];
}
/** Whether a draft of words a delete never saw still says what the history gave it. */
export const untouchedRescue = (draft: Readonly<Record<string, unknown>>): boolean => draft["lar-conflict-fields"] === "*" && !draft["lar-conflict-live"] && untouchedCopy(draft);

/**
 * The page a clash's draft means. Words lost inside a draft are words for that draft's own page, so they stand beside it as another draft of
 * the page, never as a draft of a draft.
 */
export function pageMeant(title: string, fields: Readonly<Record<string, unknown>>): { readonly "draft.of": string; readonly "draft.title": string } {
  const of = fields["draft.of"], as = fields["draft.title"];
  return typeof of === "string" && of !== "" ? { "draft.of": of, "draft.title": typeof as === "string" && as !== "" ? as : of } : { "draft.of": title, "draft.title": title };
}

/** The modifier a draft's own side read, kept by title and first op (an op id names one change for good), so a repeat surfacing builds no second view. */
const MODIFIER_SEEN = new Map<string, string | null>();

type Conflicts = Record<string, unknown> | undefined;

/** `counter@actor` → actor. */
function actorOf(opId: string): string {
  const at = opId.indexOf("@");
  return at < 0 ? opId : opId.slice(at + 1);
}

/** A plain copy of a conflict value: Automerge hands back live proxies for maps and lists, and an
 *  immutable scalar as its wrapper. The one read door (`stored-value.ts`) copies every map and list fresh and
 *  unwraps every scalar; a timestamp stays the `Date` TW5 holds (a JSON round trip would leave its ISO form). */
function plain(value: unknown): unknown {
  if (value === null || typeof value !== "object") return value;
  return plainValue(value);
}

/** One side's value of a field as a draft holds it: a field resting as lines reads as its words. */
const fieldAt = (fields: Record<string, unknown>, field: string, value: unknown): unknown => {
  const held = plain(value);
  const form = formOf(fields, field);
  if (form === "structure" && isContainer(held)) return restedText(fields, held);
  return form === "lines" && holdsLines(held) ? textOfLines(held) : held;
};
const readText = (fields: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(fields).map(([field, value]) => [field, fieldAt(fields, field, value)]));

function same(a: unknown, b: unknown): boolean {
  return a === undefined || b === undefined ? a === b : canonicalJson(a) === canonicalJson(b);
}

/**
 * A structure two hands wrote apart, one side a hand: its whole container with that hand's value at each place no weaving settles.
 * A place the store's fold settles (`wovenAt`) raises nothing.
 */
function structureSides(doc: unknown, title: string, field: string, resting: unknown): Array<{ readonly ops: string[]; readonly held: unknown }> {
  const clashes = clashesIn(resting).filter((clash) => wovenAt(doc, title, field, clash) === WOVEN_APART);
  const actors = [...new Set(clashes.flatMap(({ ops }) => ops.map(([op]) => actorOf(op))))];
  return actors.map((actor) => {
    const held = plain(resting) as Record<string | number, unknown>, own: string[] = [];
    for (const { at, ops } of clashes) for (const [op, value] of ops) if (actorOf(op) === actor) { own.push(op); held[at] = value; }
    return { ops: own, held };
  });
}

/** Two containers made apart fold where they agree at every key both hold (a list's items always join). */
const agree = (values: readonly unknown[]): boolean => values.every((value) => Array.isArray(value)) || values.every((value, at) => values.slice(at + 1).every((other) =>
  Object.keys(value as object).every((key) => !Object.hasOwn(other as object, key) || canonicalJson((value as Record<string, unknown>)[key]) === canonicalJson((other as Record<string, unknown>)[key]))));

/**
 * Read every concurrent value standing on `tiddlers[title]` and answer one draft per grouped operation set.
 * Empty when the record carries no conflict. `tiddlers` is the doc's `tiddlers` map as Automerge
 * hands it out (a doc proxy, so `getConflicts` can read its ops).
 */
export function readParallelDrafts(tiddlers: unknown, title: string, doc?: unknown): LarTiddlerRecord[] {
  if (!tiddlers || typeof tiddlers !== "object") return [];
  const map = tiddlers as Record<string, { tiddler?: Record<string, unknown>; meta?: Record<string, unknown> } | undefined>;
  // THE KEY DOOR: a title the map does not hold as its own answers nothing, never an inherited `constructor`.
  const record = ownEntry(map, title);
  if (!record) return [];

  type Draft = { actor: string; opIds: string[]; fields: Record<string, unknown>; conflicted: string[]; live: string[] };
  const draftsByActor = new Map<string, Draft[]>();
  const draftByOp = new Map<string, Draft>();

  // A whole-record conflict: two actors created this title concurrently, each map a separate value.
  const whole = getConflicts(map as never, title as never) as Conflicts;
  if (whole && Object.keys(whole).length > 1) {
    const liveRecord = plain(record), apart = apartFrom({ tiddlers: map as never }, title, doc);
    if (apart.size === 0) return [];
    for (const [opId, value] of Object.entries(whole)) {
      const v = plain(value) as { tiddler?: Record<string, unknown>; meta?: { deleted?: unknown } } | undefined;
      // A raised kāpae shadows the other side's words, which rest beneath it: the mark stands as no draft.
      if (v?.meta?.deleted === true) continue;
      if (!apart.has(opId) && !same(v, liveRecord)) continue;
      const draft: Draft = {
        actor: actorOf(opId),
        opIds: [opId],
        fields: readText({ ...(v?.tiddler ?? {}) }),
        conflicted: ["*"],
        live: same(v, liveRecord) ? ["*"] : [],
      };
      draftsByActor.set(draft.actor, [...(draftsByActor.get(draft.actor) ?? []), draft]);
      draftByOp.set(opId, draft);
    }
  } else if (record.tiddler && typeof record.tiddler === "object") {
    // Field conflicts: concurrent assignments to one field of one shared record.
    const tiddler = record.tiddler;
    const liveFields = readText(plain(tiddler) as Record<string, unknown>);
    // Which fields stand in conflict, and which of those a person would settle. A members or structure field whose every
    // concurrent value is a container written where the field stood absent (a concurrent first create) folds into one by the
    // store (`automerge-doc-store/fold.ts`, `foldsByIntent`); two whole assigns over a standing field stay a draft:
    // the form names the intent, so it raises no draft. A conflict whose every field falls in the stamp set (`modified`,
    // `modifier`, `created`, `creator`: TW5's `getModificationFields` and `getCreationFields`) loses no act, since no global
    // now lets a clock decide; it raises no draft either. A conflict touching any other field surfaces as it always did,
    // stamps riding along.
    const conflictedOps = new Map<string, Array<[string, unknown]>>();
    // A FIELD'S LINES CLASH EACH AT THEIR OWN PLACE, and one side reads as one draft: the whole field with that side's lines standing.
    const beside = new Map<string, readonly string[]>();
    for (const field of Object.keys(liveFields)) {
      const ops = getConflicts(tiddler as never, field as never) as Conflicts;
      if (!ops || Object.keys(ops).length < 2) {
        const resting = tiddler[field];
        if (doc !== undefined && formOf(liveFields, field) === "structure" && isContainer(resting)) {
          const sides = structureSides(doc, title, field, resting);
          for (const side of sides) beside.set(side.ops[0]!, side.ops);
          if (sides.length > 1) conflictedOps.set(field, sides.map((side) => [side.ops[0]!, side.held]));
          continue;
        }
        if (!holdsLines(resting) || formOf(liveFields, field) !== "lines") continue;
        const sides = lineSides(resting, (list, at) => getConflicts(list as never, at as never) as Conflicts);
        for (const side of sides) beside.set(side.ops[0]!, side.ops);
        if (sides.length > 1) conflictedOps.set(field, sides.map((side) => [side.ops[0]!, side.text]));
        continue;
      }
      // Concurrent writers who agree raise no draft: surfacing where nothing disagrees decides as
      // much as arbitrating where something does.
      const values = Object.values(ops).map((value) => fieldAt(liveFields, field, value));
      if (values.every((v) => same(v, values[0]))) continue;
      const form = formOf(liveFields, field);
      const containers = Object.values(ops).map(plain);
      if ((form === "members" || form === "structure") && containers.every(isContainer) && agree(containers) && doc !== undefined && foldsByIntent(doc, title, tiddler as Record<string, unknown>, field)) continue;
      conflictedOps.set(field, Object.entries(ops));
    }
    const settleable = [...conflictedOps.keys()].some((field) => !STAMP_FIELDS.has(field));
    for (const [field, ops] of conflictedOps) {
      if (!settleable) break;
      for (const [opId, value] of ops) {
        const actor = actorOf(opId);
        let draft = draftByOp.get(opId);
        if (!draft) {
          const actorDrafts = draftsByActor.get(actor) ?? [];
          draft = actorDrafts.find((candidate) => !candidate.conflicted.includes(field));
          if (!draft) {
            draft = { actor, opIds: [], fields: { ...liveFields }, conflicted: [], live: [] };
            actorDrafts.push(draft);
            draftsByActor.set(actor, actorDrafts);
          }
          draftByOp.set(opId, draft);
        }
        // A side that also gave the page another type reads its text in that type.
        const type = Object.entries((getConflicts(tiddler as never, "type" as never) as Conflicts) ?? {}).find(([op]) => actorOf(op) === actor)?.[1];
        const v = fieldAt(type === undefined ? liveFields : { ...liveFields, type: plain(type) }, field, value);
        draft.fields[field] = v;
        for (const op of beside.get(opId) ?? [opId]) if (!draft.opIds.includes(op)) draft.opIds.push(op);
        if (!draft.conflicted.includes(field)) draft.conflicted.push(field);
        if (same(v, liveFields[field])) draft.live.push(field);
      }
    }
    // THE KĀPAE MAKES NO DRAFT: a raised mark shadows and wins over a concurrent edit, so the mark never counts as a field two hands moved
    // (lar:///ha.ka.ba/lares/api/pono/kapae); the store reads raised as live where two values of it stand.
  }
  const drafts = [...draftsByActor.values()].flat();
  if (drafts.length < 2) return [];

  drafts.sort((x, y) => {
    const left = [...x.opIds].sort()[0] ?? "";
    const right = [...y.opIds].sort()[0] ?? "";
    return left < right ? -1 : left > right ? 1 : 0;
  });
  // THE WRITER A DRAFT NAMES IS THE WRITER OF ITS OWN SIDE. A side that moved no `modifier` (its hand already stood as the page's modifier at
  // the base, so the write set no op there) carries the live record's modifier into its draft, which names the other side's writer. Where the
  // draft's own change is known, the modifier reads at that change's heads, the version that side saw and wrote over; a side that stood with no
  // modifier there names its actor, never the other side's writer.
  const modifierAt = (d: Draft): string | null | undefined => {
    if (doc === undefined || d.conflicted.includes("modifier") || d.conflicted.includes("*")) return undefined;
    const first = [...d.opIds].sort()[0];
    const at = first === undefined ? -1 : first.indexOf("@");
    if (at < 0) return undefined;
    const counter = Number(first!.slice(0, at));
    const key = `${title}\u0000${first}`;
    const kept = MODIFIER_SEEN.get(key);
    if (kept !== undefined) return kept;
    let hash: string | undefined, startOp = -1;
    try {
      for (const meta of getChangesMetaSince(doc as never, [])) if (meta.actor === d.actor && meta.startOp <= counter && meta.startOp > startOp) { hash = meta.hash; startOp = meta.startOp; }
      if (hash === undefined) return undefined;
      const seen: LarDoc = view(doc as unknown as LarDoc, [hash]);
      const standing = ownEntry(seen.tiddlers, title);
      const modifier = standing === undefined ? undefined : ownEntry(plainRecord(standing).tiddler as Record<string, unknown>, "modifier");
      const named = typeof modifier === "string" && modifier !== "" ? modifier : null;
      if (MODIFIER_SEEN.size >= 512) MODIFIER_SEEN.delete(MODIFIER_SEEN.keys().next().value as string);
      MODIFIER_SEEN.set(key, named);
      return named;
    } catch { return undefined; }
  };
  for (const d of drafts) { const own = modifierAt(d); if (own === null) delete d.fields["modifier"]; else if (own !== undefined) d.fields["modifier"] = own; }
  const whoOf = (d: Draft): string => {
    const modifier = d.fields["modifier"];
    return typeof modifier === "string" && modifier !== "" ? modifier : d.actor;
  };
  return drafts.map((d) => {
    const opIds = [...new Set(d.opIds)].sort(), page = pageMeant(title, d.fields);
    const words = conflictWords(opIds, d.fields, d.conflicted.includes("*") ? undefined : d.conflicted);
    return Object.freeze({
      tiddler: Object.freeze({
        ...d.fields,
        ...page,
        title: clashDraftTitle(page["draft.of"], whoOf(d), words),
        "lar-conflict-actor": d.actor,
        "lar-conflict-ops": opIds.join(" "),
        "lar-conflict-fields": d.conflicted.join(" "),
        "lar-conflict-live": d.live.join(" "),
        "lar-conflict-words": words,
      }),
    });
  });
}

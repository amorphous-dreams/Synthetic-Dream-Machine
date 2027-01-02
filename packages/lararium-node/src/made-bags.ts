/**
 * made-bags — EACH BAG A FACE MADE KEEPS A FOLDER OF ITS OWN: `faces/<pet>/bags/<word>/`, beside her daemon canon.
 *
 * A bag nobody opens as a wiki stands in no view, so the face's own daemon island holds it beside its view (`CompositeStore.standBeside`)
 * and fills its folder: one hand for each folder, whichever wikis read the bag. The island looks at what her catalog names now, so a bag
 * made before this rule takes its folder at the next start.
 *
 * THE MARKS say which bag a folder holds and which bags each of her wikis reads: `<root>/config/bag-marks/<relation>.json`. They rest beside
 * the folder marks, outlive a founding as those do, and this island alone writes them while the house stands.
 */
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { bagStackFromRec } from "@lararium/mesh/bag-stack-from-rec";
import { bookOfDoc } from "@lararium/mesh/doc-book";
import { faceBagWord, wasHanded } from "@lararium/mesh/handed-wiki";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { spellsId } from "@lararium/mesh/place-book";
import { RETIRED_EVENT_ID, effectRecordUri, isRetirementMarker } from "@lararium/mesh/effect-record";
import { ownEntry, plainRecordOrNull, storedDeleted, type StoredLarRecord } from "@lararium/mesh/stored-value";
import { wordsOfWikis } from "@lararium/mesh/wiki-by-word";
import { markTaken, type MarkedFolder } from "@lararium/mesh/wiki-folder";
import { DAEMON_WIKI_SLUG, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { findOrThrow, type IslandContext } from "@lararium/tw5";
import { ENTITY_SHELVES, LABEL_SHELF_CLASS } from "./bag-paths.js";
import { readFaceLabelsHere } from "./face-labels.js";
import type { FolderFace } from "./folder-marks.js";
import { atomicWriteFileSync } from "./fs-atomic.js";

const SCHEMA = "lar-bag-marks", BAG_MARKS_DIR = "bag-marks";

/** One face's bags: the folder each rests in, and the bags each of her wikis reads, both by id. */
export interface BagMarks { readonly bags: readonly MarkedFolder[]; readonly reads: Readonly<Record<string, readonly string[]>> }

const pathOf = (root: string, relation: string): string => join(root, LABEL_SHELF_CLASS, BAG_MARKS_DIR, `${relation}.json`);
const ids = (held: unknown): held is string[] => Array.isArray(held) && held.every((id) => typeof id === "string" && spellsId(id));

/** A face's marks: none where no file stands, and null where one stands that nobody can read. */
export function bagMarksOf(root: string, relation: string): BagMarks | null {
  let bytes: string;
  try { bytes = readFileSync(pathOf(root, relation), "utf8"); } catch (error) { return (error as NodeJS.ErrnoException).code === "ENOENT" ? { bags: [], reads: {} } : null; }
  try {
    const held = JSON.parse(bytes) as { schema?: unknown; relation?: unknown; bags?: unknown; reads?: unknown } | null;
    if (held?.schema !== SCHEMA || held.relation !== relation || !Array.isArray(held.bags) || typeof held.reads !== "object" || held.reads === null) return null;
    const bags = (held.bags as ReadonlyArray<{ id?: unknown; word?: unknown } | null>).map((one) => ({ id: String(one?.id), word: String(one?.word) }));
    const reads = Object.entries(held.reads as Record<string, unknown>);
    return bags.every((one) => markTaken([], one) !== null) && reads.every(([wiki, list]) => spellsId(wiki) && ids(list)) ? { bags, reads: Object.fromEntries(reads) as Record<string, string[]> } : null;
  } catch { return null; }
}

function writeMarks(root: string, relation: string, marks: BagMarks): void {
  const path = pathOf(root, relation);
  mkdirSync(dirname(path), { recursive: true });
  atomicWriteFileSync(path, `${JSON.stringify({ schema: SCHEMA, relation, ...marks }, null, 2)}\n`, undefined, { mode: 0o600 });
}

/**
 * WHAT A POUR BRINGS BACK: this card's marks, and after them those an earlier card of the same pet name left, since a founding prints new
 * cards. Null where any of them reads torn. `former` names the earlier cards' files, which leave once everything they say stands again.
 */
export function bagMarksForPour(root: string, face: FolderFace & { readonly relation: string }): (BagMarks & { readonly former: readonly string[] }) | null {
  const earlier = readFaceLabelsHere(root).filter((one) => one.relation !== face.relation && (one.petname === face.petname || one.petname.normalize("NFC") === face.folder.normalize("NFC")));
  const bags: MarkedFolder[] = [], former: string[] = [];
  let reads: Record<string, readonly string[]> = {};
  for (const relation of [face.relation, ...earlier.map((one) => one.relation)]) {
    const held = bagMarksOf(root, relation);
    if (held === null) return null;
    for (const one of held.bags) if (!bags.some((kept) => kept.id === one.id || kept.word === one.word)) bags.push(one);
    reads = { ...held.reads, ...reads };
    if (relation !== face.relation && (held.bags.length > 0 || Object.keys(held.reads).length > 0)) former.push(relation);
  }
  return { bags, reads, former };
}

/** An earlier card's marks leave: this card's own say all of it now. */
export const dropFormerBagMarks = (root: string, former: readonly string[]): void => { for (const relation of former) rmSync(pathOf(root, relation), { force: true }); };

/** What a face's own catalog says she made: each bag no wiki publishes, with its document, and the added bags each of her wikis reads. */
export function bagsMadeIn(doc: LarDoc | null | undefined): { readonly bags: ReadonlyMap<string, string>; readonly reads: Readonly<Record<string, readonly string[]>> } {
  const bags = new Map<string, string>(), reads: Record<string, string[]> = {};
  const live = (title: string): StoredLarRecord | null => { const held = ownEntry(doc?.tiddlers, title) as StoredLarRecord | undefined; return held === undefined || storedDeleted(held) || wasHanded(held) ? null : held; };
  for (const title of Object.keys(doc?.tiddlers ?? {}).sort()) {
    const held = live(title), id = faceBagWord(title);
    if (held === null) continue;
    if (id !== null && spellsId(id)) {
      const url = plainRecordOrNull(held)?.tiddler["text"];
      if (live(recipeUri("catalog", id)) === null && typeof url === "string" && url !== "") bags.set(id, url);
      continue;
    }
    const wiki = title.startsWith(recipeUri("catalog", "")) ? title.slice(recipeUri("catalog", "").length) : "", record = spellsId(wiki) ? plainRecordOrNull(held) : null;
    const added = record === null ? [] : bagStackFromRec(record).map(faceBagWord).filter((one): one is string => one !== null && one !== wiki && spellsId(one));
    if (added.length > 0) reads[wiki] = added;
  }
  return { bags, reads };
}

const retired = (doc: LarDoc | null | undefined, bag: string): boolean =>
  isRetirementMarker(plainRecordOrNull(ownEntry(doc?.tiddlers, effectRecordUri(bag, RETIRED_EVENT_ID)))?.tiddler as Record<string, unknown> | undefined, bag);

/** The made bags this thread's island holds, or null. */
let mounted: { opens(bagId: string, word: string): Promise<boolean> } | null = null;

/**
 * THE POUR WAITS HERE for a bag it just made, whose files rest in the folder `word`: true once the bag stands beside the view with that
 * folder, false once nothing here will open it. Only a bag her catalog does not name yet keeps its asker waiting.
 */
export const madeBagOpens = (bagId: string, word: string): Promise<boolean> => mounted === null ? Promise.resolve(false) : mounted.opens(bagId, word);

/**
 * Open each made bag beside the view of this face's daemon island, and hand its folder to `join`. Undefined on every other island. A bag
 * whose catalog entry left, or that a wiki took for its canon, closes here and its files rest as they stand.
 */
export function standMadeBags(
  ctx: IslandContext, mirrors: readonly { readonly bagId: string; readonly mirrorRoot: string; readonly scope: string }[], joined: (bagId: string, mirrorRoot: string) => () => void,
): { close(): Promise<void> } | undefined {
  const canon = mirrors.find((one) => one.scope === "daemon-canon");
  if (canon === undefined || ctx.recipe.wikiSlug !== DAEMON_WIKI_SLUG) return undefined;
  const personal = ctx.handles.get(wikiSlotUri(DAEMON_WIKI_SLUG, "personal"));
  if (personal === undefined) return undefined;
  const relation = canon.bagId.slice(bagUri(`${DAEMON_WIKI_SLUG}-`).length), shelf = dirname(canon.mirrorRoot), root = dirname(dirname(dirname(shelf)));
  if (basename(shelf) !== ENTITY_SHELVES.bags) return undefined;
  const open = new Map<string, { readonly url: string; readonly leave: () => void }>(), waiting = new Map<string, Array<(stands: boolean) => void>>(), folders = new Map<string, string>();
  const tell = (id: string, stands: boolean): void => { const heard = waiting.get(id) ?? []; waiting.delete(id); for (const one of heard) one(stands); };
  const tellNobodyComes = (): void => { for (const id of [...waiting.keys()]) tell(id, false); };
  let closed = false, turning: Promise<void> = Promise.resolve(), catalogOff = (): void => {}, catalog: { doc(): LarDoc | undefined } | null = null;

  const settle = async (): Promise<void> => {
    if (closed || catalog === null) return;
    const made = bagsMadeIn(catalog.doc()), marks = bagMarksOf(root, relation);
    // Marks nobody can read stay for a person to weigh: no bag takes a folder another one may hold.
    if (marks === null) { console.warn(`[made-bags] config/${BAG_MARKS_DIR}/${relation}.json reads torn, so no bag takes a folder until it reads again`); tellNobodyComes(); return; }
    for (const [id, held] of open) if (made.bags.get(id) !== held.url) { held.leave(); open.delete(id); }
    const words = wordsOfWikis(bookOfDoc(() => personal.doc()), "bag"), bags = [...marks.bags];
    for (const id of made.bags.keys()) {
      const word = folders.get(id) ?? words.get(id), taken = word === undefined ? null : markTaken(bags, { id, word });
      if (taken !== null && !bags.includes(taken)) bags.push(taken);
    }
    // A wiki this catalog does not hold yet keeps what an earlier founding wrote of it, until the pour reads it back.
    const next: BagMarks = { bags, reads: { ...Object.fromEntries(Object.entries(marks.reads).filter(([wiki]) => ownEntry(catalog!.doc()?.tiddlers, recipeUri("catalog", wiki)) === undefined)), ...made.reads } };
    if (JSON.stringify(next) !== JSON.stringify(marks)) writeMarks(root, relation, next);
    for (const [id, url] of made.bags) {
      const folder = bags.find((one) => one.id === id)?.word;
      if (folder === undefined || open.has(id)) continue;
      const handle = await findOrThrow(ctx.repo, url, `the bag ${folder}`).catch((error: unknown) => { console.warn(`[made-bags] ${folder}: its pages wait for its document (${error instanceof Error ? error.message : String(error)})`); return null; });
      if (handle === null) continue;
      if (closed) return;
      const bag = bagUri(id), dropped = (): boolean => retired(handle.doc() as LarDoc | undefined, bag);
      // A BAG ITS PERSON DROPPED leaves the marks, so no later founding makes it again. Made afresh, it takes its mark and folder once more.
      if (dropped()) { const held = bagMarksOf(root, relation); if (held !== null) writeMarks(root, relation, { ...held, bags: held.bags.filter((one) => one.id !== id) }); continue; }
      const hearsDrop = (): void => { if (dropped()) { open.get(id)?.leave(); open.delete(id); look(); } };
      handle.on("change", hearsDrop);
      ctx.composite.standBeside(bag, new AutomergeDocStore(handle, bag));
      const leave = joined(bag, join(shelf, folder));
      open.set(id, { url, leave: () => { handle.off("change", hearsDrop); leave(); ctx.composite.standBeside(bag, null); } });
    }
    // Each asker hears how its bag stands. One the catalog does not name yet waits for the change that names it.
    for (const id of [...waiting.keys()]) if (open.has(id)) tell(id, true); else if (ownEntry(catalog.doc()?.tiddlers, bagUri(id)) !== undefined) tell(id, false);
  };
  const look = (): void => { turning = turning.then(settle).catch((error: unknown) => { console.warn(`[made-bags] ${error instanceof Error ? error.message : String(error)}`); tellNobodyComes(); }); };
  const hear = async (): Promise<void> => {
    if (closed || !ctx.faceCatalogUrl) return;
    const handle = await findOrThrow(ctx.repo, ctx.faceCatalogUrl, "the face's catalog");
    if (closed) return;
    catalogOff();
    catalog = handle as { doc(): LarDoc | undefined };
    handle.on("change", look);
    catalogOff = () => { handle.off("change", look); };
    look();
  };
  personal.on("change", look);
  const faceOff = ctx.faceCatalogWatch?.(hear) ?? ((): void => {});
  let catalogShut = !ctx.faceCatalogUrl;
  void hear().catch((error: unknown) => { catalogShut = true; console.warn(`[made-bags] the catalog did not open (${error instanceof Error ? error.message : String(error)})`); tellNobodyComes(); });
  const here = mounted = {
    opens: (bagId, word) => {
      const id = faceBagWord(bagId);
      if (closed || id === null || (catalog === null && catalogShut)) return Promise.resolve(false);
      folders.set(id, word);
      return new Promise((resolve) => { waiting.set(id, [...waiting.get(id) ?? [], resolve]); look(); });
    },
  };
  return {
    close: async () => { closed = true; if (mounted === here) mounted = null; tellNobodyComes(); personal.off("change", look); faceOff(); catalogOff(); await turning; for (const held of open.values()) held.leave(); open.clear(); },
  };
}

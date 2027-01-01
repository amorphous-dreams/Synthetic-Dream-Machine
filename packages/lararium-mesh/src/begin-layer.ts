/**
 * begin-layer: the one door a layer begins by, and the one act that joins two layers of one circle.
 *
 * ONE RELATION KEEPS ONE BAG. Everybody who shares a layer shares one CRDT, on every device. Two devices may begin that layer apart,
 * each at an address of its own, and must still come to hold one bag.
 *
 * EVERY LAYER BEGINS FROM ONE FIRST CHANGE. Automerge joins two documents page by page only where one shared change made their page
 * list. Two lists made apart also join without an error, and one whole list then hides beneath the other. So the bytes of the
 * beginning read alike everywhere (`pinnedDoc`), whatever address the layer takes, and a join reads that first.
 *
 * A JOIN STAYS INSIDE ONE CIRCLE. This act reads bytes and knows no circle: its caller joins what one circle holds, since whoever
 * reads the joined layer reads the whole past of both.
 *
 * Isomorphic: no node: imports, no DOM, no clock.
 * Meme: lar:///ha.ka.ba/lararium/mesh/begin-layer
 */
import { getHeads, getObjectId, save, type Doc } from "@automerge/automerge";
import type { AutomergeUrl, DocHandle, DocumentId, Repo } from "@automerge/automerge-repo";
import { emptyLarDoc, type LarDoc } from "./base-doc.js";
import { documentIdOfUrl } from "./document-id.js";
import { freshDocUrl } from "./layer-address.js";
import { pinnedDoc } from "./pinned-doc.js";
import { mergeGuarded } from "./prototype-key-shore.js";
import { VerbRefusal } from "./verb-refusal.js";

const blank = (): Doc<LarDoc> => pinnedDoc(emptyLarDoc() as unknown as Record<string, unknown>) as unknown as Doc<LarDoc>;
const FIRST_LIST = getObjectId(blank(), "tiddlers");
/** The one change every layer begins from, by its hash. */
export const FIRST_CHANGE: string = getHeads(blank())[0]!;

/** Whether a layer's page list grew from the shared first change. */
export const beganShared = (doc: Doc<LarDoc> | undefined): boolean => doc !== undefined && getObjectId(doc, "tiddlers") === FIRST_LIST;

/** Begin a layer at `url`, or at a fresh address of its own. */
export const beginLayer = (repo: Pick<Repo, "import">, url: AutomergeUrl = freshDocUrl()): Promise<DocHandle<LarDoc>> =>
  repo.import<LarDoc>(save(blank()), { docId: documentIdOfUrl(url) as DocumentId });

/** What a device keeps beside its own key: the secret its layers compute from, and which of them came to rest here once. */
export interface OwnRoot { readonly secret: Uint8Array; readonly stood: readonly string[] }

/**
 * The device's root: the one it kept, or a drawn one where nothing rests here yet. A STORE WITH NO ROOT REFUSES: a second secret would
 * stand an empty herm over words that still rest.
 */
export function ownRoot(kept: OwnRoot | null, storeHolds: boolean, draw: () => Uint8Array): OwnRoot {
  if (kept) return kept;
  if (storeHolds) throw new VerbRefusal("own-secret-gone", "this device's store holds words, and the secret that finds them is missing; nothing was made in its place");
  return { secret: draw(), stood: [] };
}

/**
 * Open one of the device's own layers. A computed address alone reads a first start and a lost layer alike, so the root says which came
 * to rest: one that did only opens, and its loss refuses by name; any other begins. The caller adds a layer to `stood` once it
 * rests: flush the layer, rest the root that names it, and only then pour pages from disk. A device that dies between the three pours once
 * more into a layer it still reads as fresh, and a pour that ran ahead would bring back what a person deleted.
 */
export async function openOwnLayer(repo: Pick<Repo, "import" | "find">, url: AutomergeUrl, layer: string, root: OwnRoot): Promise<DocHandle<LarDoc>> {
  if (!root.stood.includes(layer)) return beginLayer(repo, url);
  try { return await repo.find<LarDoc>(url); }
  catch (cause) { throw Object.assign(new VerbRefusal("own-layer-gone", `this device's ${layer} layer rested here once and does not open; nothing was begun in its place`), { cause }); }
}

/**
 * Take every word of `from` into `into`, and leave `from` as it stands. Answers whether a word moved, so a late word joins by the same
 * act. Page lists that began apart refuse, since the join would hide one whole list.
 */
export async function joinLayer(into: DocHandle<LarDoc>, from: DocHandle<LarDoc>): Promise<boolean> {
  const stray = [into, from].find((layer) => !beganShared(layer.doc()));
  if (stray) throw new VerbRefusal("layer-begun-apart", `the ${stray === into ? "standing" : "arriving"} layer began by a first change of its own; a join would hide one whole list of pages`);
  const heads = (): string => getHeads(into.doc()!).join(), before = heads();
  await mergeGuarded(into, from, "join-layer");
  return heads() !== before;
}

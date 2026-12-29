/**
 * closed-layer — A SAVE THAT MEANS A SHARED PAGE AND CANNOT REACH IT WAITS AS A DRAFT OF THAT PAGE. A face with no writer's seat in a wiki's
 * working layer saves by default into its own `personal` layer (`slotLayerFlags`), where a copy of a shared page would cover everyone's
 * words, unheard. So a save the routing sends to the wiki's write layer, of a title the shared layers hold and the private one does not,
 * stands as TiddlyWiki's own draft (`draft.of`, `draft.title`), and a `$:/tags/Alert` tiddler names the page and what it waits for.
 *
 * One check (`closedOver`) serves the shore's flush, the record port and the put door. A title nobody shared saves in private, a private
 * copy that stands already takes its own edits, and what the routing itself sends private (a person's view of the wiki) stays there.
 *
 * Meme: lar:///ha.ka.ba/kina/a-shared-page-saves-private-unheard
 */
import type { CompositeStore } from "@lararium/mesh/composite-store";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { isFragmentTitle, rootAddressOf } from "@lararium/mesh/family";
import { DAEMON_WIKI_SLUG, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { routeBag, type CascadeWiki } from "./bag-cascade.js";
import { withoutDraftBase } from "./draft-book.js";
import { WAITING_DRAFT_ALERT_PREFIX } from "./record-port-projection.js";
import type { TW5Engine } from "./tw5-vm.js";

type Layers = Pick<CompositeStore, "defaultWritableBagId" | "layerIndexOf" | "resolveLayered">;
/** Where a save cannot go (`waitsFor`, the shared layer it would land in with a writer's seat), the layer the page rests in, and the fields the page shows from there. */
export interface Closed { readonly waitsFor: string; readonly rests: string; readonly shows: Readonly<Record<string, unknown>> }

const PRIVATE = /^(.+\/wikis\/[^/]+)\/personal$/;
const WRITE_POINTER = "{lar:///ha.ka.ba/lararium/config/current-wiki-bag}";

/** True where a shared wiki's saves fall to a private layer: the one case any of this asks about. A face's daemon wiki has no sharers, so it saves in private for its own reasons and nothing there waits. */
export const savesPrivate = (layers: Pick<CompositeStore, "defaultWritableBagId">): boolean => {
  const own = layers.defaultWritableBagId() ?? "";
  return PRIVATE.test(own) && own !== wikiSlotUri(DAEMON_WIKI_SLUG, "personal");
};

/** The shared layer a save of `title` means and cannot reach, for a page resting in `rests`; null where the save may land. */
export function closedLayer(layers: Layers, wiki: CascadeWiki, title: string, rests: string | undefined): string | null {
  const own = layers.defaultWritableBagId(), at = PRIVATE.exec(own ?? "")?.[1];
  if (own === null || at === undefined || rests === undefined || layers.layerIndexOf(rests) >= layers.layerIndexOf(own)) return null;
  const route = routeBag(wiki, title);
  return route.kind === "gap" || (route.kind === "slot" && route.rule.includes(WRITE_POINTER)) ? `${at}/working` : null;
}

/** Whether a save of `title` waits, by the layers as they stand. A new section of a shared page waits with its page. */
export async function closedOver(layers: Layers, wiki: CascadeWiki, title: string): Promise<Closed | null> {
  if (!savesPrivate(layers)) return null;
  const top = await layers.resolveLayered(title);
  if (top === null && isFragmentTitle(title)) {
    const root = await closedOver(layers, wiki, rootAddressOf(title));
    return root && { ...root, shows: {} };
  }
  const waitsFor = top === null || top.record.meta?.deleted ? null : closedLayer(layers, wiki, title, top.bagId);
  return waitsFor === null ? null : { waitsFor, rests: top!.bagId, shows: top!.record.tiddler };
}

const NOT_WORDS = new Set(["title", "draft.of", "draft.title", "created", "modified", "modifier"]);
const wordsOf = (fields: Readonly<Record<string, string>>): string =>
  JSON.stringify(Object.entries(withoutDraftBase({ ...fields })).filter(([name]) => !NOT_WORDS.has(name)).sort(([a], [b]) => (a < b ? -1 : 1)));

/** A draft's fields as TiddlyWiki writes them: the words, under the draft's title, of the page they mean. */
export const draftFields = (draft: string, page: string, fields: Readonly<Record<string, string>>): Record<string, string> & { title: string } =>
  ({ ...fields, title: draft, "draft.of": page, "draft.title": page });

/** A draft's words read as the page they mean. */
export function wordsAsPage(page: string, fields: Readonly<Record<string, string>>): Record<string, string> {
  const { "draft.of": _of, "draft.title": _title, ...words } = fields;
  return { ...words, title: page };
}

/** Where words wait: the draft, and whether it holds them already (`stood`) or takes them over the older words of an earlier save (`renews`). */
export interface Waiting { readonly title: string; readonly fields: Record<string, string>; readonly stood: boolean; readonly renews: boolean }
interface DraftWiki { generateDraftTitle(title: string): string; filterTiddlers(filter: string): string[]; getTiddler(title: string): { fields: Record<string, unknown>; getFieldStrings(): Record<string, string> } | undefined }
const mark = (words: string): string => sha256HexBytesSync(new TextEncoder().encode(words)).slice(0, 16);

/**
 * The draft an earlier save of `page` waits in, as that save left it: the page's alert names it and marks its words. Null where none
 * waits, and where a person wrote on in it since: that draft is theirs, and a later save stands beside it.
 */
export async function filedDraft(layers: Pick<CompositeStore, "get">, tw5: Pick<TW5Engine, "$tw">, page: string): Promise<{ readonly title: string; readonly fields: Record<string, string> } | null> {
  const alert = (await layers.get(WAITING_DRAFT_ALERT_PREFIX + page))?.tiddler as Record<string, unknown> | undefined, title = String(alert?.["draft"] ?? "");
  const draft = title === "" ? undefined : (tw5.$tw.wiki as unknown as DraftWiki).getTiddler(title);
  if (!draft || draft.fields["draft.of"] !== page) return null;
  const fields = draft.getFieldStrings();
  return mark(wordsOf(fields)) === alert!["filed"] ? { title, fields } : null;
}

/**
 * AN EDIT OF A PAGE WHOSE EARLIER WORDS WAIT. The page shows the shared words again, so a hand on it hands those back beside its own
 * change: a field that still reads as the page shows it keeps what waits, and only what the hand changed or took away moves.
 */
function editedOver(tw5: Pick<TW5Engine, "$tw">, waits: Readonly<Record<string, string>>, shows: Closed["shows"], fields: Readonly<Record<string, string>>): Record<string, string> {
  const shown = new (tw5.$tw as unknown as { Tiddler: new (fields: Readonly<Record<string, unknown>>) => { getFieldStrings(): Record<string, string> } }).Tiddler(shows).getFieldStrings(), next = { ...waits };
  for (const name of new Set([...Object.keys(shown), ...Object.keys(fields)])) {
    if (fields[name] === undefined) delete next[name];
    else if (fields[name] !== shown[name]) next[name] = fields[name];
  }
  return next;
}

/**
 * `shows` rides with a hand on the page itself, whose fields hold the shared words beside its change; the put door starts from the
 * waiting words by its own law and sends none.
 *
 * The draft these words wait in: a standing draft that holds them, else the one the page's last waiting save left, else TiddlyWiki's next free draft title.
 */
export async function waitingDraft(layers: Pick<CompositeStore, "get">, tw5: Pick<TW5Engine, "$tw">, page: string, saved: Readonly<Record<string, string>>, shows?: Closed["shows"]): Promise<Waiting> {
  const filed = await filedDraft(layers, tw5, page), fields = filed && shows ? editedOver(tw5, filed.fields, shows, saved) : saved, wiki = tw5.$tw.wiki as unknown as DraftWiki, words = wordsOf(fields);
  const stood = wiki.filterTiddlers("[all[tiddlers]has[draft.of]]").find((title) => { const draft = wiki.getTiddler(title)!; return draft.fields["draft.of"] === page && wordsOf(draft.getFieldStrings()) === words; });
  const title = stood ?? filed?.title ?? wiki.generateDraftTitle(page);
  return { title, fields: draftFields(title, page, fields), stood: stood !== undefined, renews: stood === undefined && filed !== null };
}

/** The alert's words. TiddlyWiki reads the fields, so no title enters the text. */
const WORDS = `<$link to={{!!page}}><$text text={{!!page}}/></$link> still shows the words everyone shares: the face you wear holds no writer's seat in <$text text={{!!waits-for}}/>. ` +
  `<$list filter="[all[tiddlers]has[draft.of]field:draft.of{!!page}]" variable="held" emptyMessage="The draft your words waited in has left.">Your words wait in <$link to=<<held>>><$text text=<<held>>/></$link>. </$list>Save the draft once the seat returns.`;

/** Say on the alert rail that `draft` waits, one alert a page. It rests in the wiki's temp layer, so an open page hears it too (`islandSays`). */
export async function sayWaiting(layers: Pick<CompositeStore, "put">, draft: Pick<Waiting, "title" | "fields">, waitsFor: string): Promise<void> {
  const page = draft.fields["draft.of"]!;
  await layers.put(
    { tiddler: { title: WAITING_DRAFT_ALERT_PREFIX + page, tags: "$:/tags/Alert", component: "lararium", "alert-kind": "waiting-draft", page, draft: draft.title, filed: mark(wordsOf(draft.fields)), "waits-for": waitsFor, text: WORDS } },
    { kind: "lares-verb", requestId: `waiting-draft-${page}` }, { bag: waitsFor.replace(/working$/, "temp") },
  ).catch((error: unknown) => { console.warn(`[closed-layer] "${page}" waits in "${draft.title}", and its alert did not stand: ${String(error)}`); });
}

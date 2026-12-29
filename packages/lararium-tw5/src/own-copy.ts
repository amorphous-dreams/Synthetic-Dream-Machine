/**
 * own-copy — A PERSON HEARS WHEN THEIR OWN COPY COVERS A PAGE EVERYBODY SHARES. A save in a layer above the shared ones shows at once and
 * covers the page beneath, as a recipe stacks. The words stay whole in both layers, so nothing drafts; the alert rail names each page.
 *
 * The wiki's shore asks this of every save it lands, whichever road brought it, and of the whole private layer as the wiki wakes. A daemon wiki has no sharers, and a `$:/` title holds a
 * person's own view of the wiki, so neither gets a word.
 *
 * Meme: lar:///ha.ka.ba/kina/a-shared-page-saves-private-unheard
 */
import type { CompositeStore } from "@lararium/mesh/composite-store";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { COVERED_WORDS_ALERT_PREFIX, OWN_COPY_ALERT_PREFIX, STILL_STANDS_ALERT_PREFIX } from "./record-port-projection.js";

const PRIVATE = /\/wikis\/[^/]+\/personal$/;

/** Whether a layer holds a person's own copies of a wiki others share. */
export const holdsOwnCopies = (bag: string): boolean => PRIVATE.test(bag) && bag !== wikiSlotUri("daemon", "personal");

/** Whether the copy of `title` in `bag` covers a live page in a layer beneath it. */
export async function coversShared(layers: Pick<CompositeStore, "layerIndexOf" | "resolveAll">, title: string, bag: string): Promise<boolean> {
  if (!holdsOwnCopies(bag) || title.startsWith("$:/")) return false;
  const at = layers.layerIndexOf(bag);
  return (await layers.resolveAll(title)).some(({ bagId, record }) => record.meta?.deleted !== true && layers.layerIndexOf(bagId) < at);
}

/** The words over new words nobody sees. A page leaves the list once the copy above it goes, so the list always says what a copy covers now. */
const COVERED = `<$let layer={{!!bag}}><$list filter="[list[!!list]] :filter[lar.bag[]!match<layer>] +[limit[1]]" variable="any">` +
  `New words landed in <$text text=<<layer>>/> under pages this wiki shows from a copy above. Each keeps showing the copy; delete the copy to see the new words.</$list>` +
  `<ul><$list filter="[list[!!list]] :filter[lar.bag[]!match<layer>] +[limit[12]]"><li><$link/></li></$list></ul></$let>`;

/**
 * The words over a person's own copies. The list drops a page once its copy leaves, and the alert leaves with the last one (`stillSays`).
 *
 * THE QUESTION OVER THEM ALL names pages, the newest first, and carries its own words: where a copy joins or goes while it waits, TiddlyWiki
 * asks anew. A variable drawn around the button would redraw it instead, and the person's yes would reach a button that left.
 */
const OWN_COPY = `\\function copies() [list[!!list]] :filter[lar.bag[]match<layer>]\n` +
  `<$let layer={{!!bag}}><$list filter="[function[copies]limit[1]]" variable="any">` +
  `You see your own copy of these pages. Everybody else still sees the shared one, and you miss what they change there. Let your copy go to see the shared page again.</$list>` +
  `<ul><$list filter="[function[copies]limit[12]]"><li><$link/> <$button class="tc-btn-invisible tc-tiddlylink"><$action-confirm $message={{{ [[Your copy leaves, with what you wrote in it, and the shared page shows: ]addsuffix<currentTiddler>] }}}><$action-deletetiddler $tiddler=<<currentTiddler>>/></$action-confirm>Use the shared page</$button></li></$list></ul>` +
  `<$list filter="[function[copies]count[]compare:number:gt[1]then[many]]" variable="any"><$button class="tc-btn-invisible tc-tiddlylink"><$action-confirm $message={{{ [function[copies]count[]addsuffix[ copies of yours leave, with what you wrote in them, and the shared pages show: ]] [function[copies]limit[12]join[, ]] [function[copies]count[]compare:number:gt[12]then[ …]] +[join[]] }}}><$action-deletetiddler $filter="[function[copies]]"/></$action-confirm>Use the shared page for all <$text text={{{ [function[copies]count[]] }}}/></$button></$list></$let>`;

/** The words over pages a person deleted or renamed and may not take from the others. Hiding raises a mark in the person's own layer, so a page leaves the list as it leaves their view. */
const STILL_STANDS = `<$let layer={{!!bag}}><$list filter="[list[!!list]] :filter[lar.bag[]match<layer>] +[limit[1]]" variable="any">` +
  `You deleted or renamed these pages, and they still stand. Others share them, and you may not take them away for everybody. You can hide them from your own view.</$list>` +
  `<ul><$list filter="[list[!!list]] :filter[lar.bag[]match<layer>] +[limit[12]]"><li><$link/> <$button class="tc-btn-invisible tc-tiddlylink"><$action-call $word="delete" title=<<currentTiddler>> way="kapae"/>Hide it from my view</$button></li></$list></ul></$let>`;

/** The words over pages the wiki ships, deleted by a person who may write it. Hiding one there hides it from every reader, so the line offers no press for it. */
const SHIPPED_STANDS = `<$let layer={{!!bag}}><$list filter="[list[!!list]] :filter[lar.bag[]match<layer>] +[limit[1]]" variable="any">` +
  `Each page here comes with this wiki, so it still stands after you deleted or renamed it. To change what everybody reads, edit it: your words then cover the shipped ones.</$list>` +
  `<ul><$list filter="[list[!!list]] :filter[lar.bag[]match<layer>] +[limit[12]]"><li><$link/></li></$list></ul></$let>`;

const SAYS = {
  "covered-words": { prefix: COVERED_WORDS_ALERT_PREFIX, text: COVERED },
  "own-copy": { prefix: OWN_COPY_ALERT_PREFIX, text: OWN_COPY },
  "still-stands": { prefix: STILL_STANDS_ALERT_PREFIX, text: STILL_STANDS },
  "shipped-stands": { prefix: STILL_STANDS_ALERT_PREFIX, text: SHIPPED_STANDS },
} as const;

/** Name `pages` on the alert rail, one alert a layer. It rests in the wiki's temp layer, so an open page hears it too (`islandSays`). The write it speaks of stands whether it does or not. */
export async function sayPages(tw5: object, composite: Pick<CompositeStore, "layerIds" | "get" | "put">, kind: keyof typeof SAYS, bag: string, pages: readonly string[]): Promise<void> {
  const temp = composite.layerIds.find((id) => id.endsWith("/temp")), title = SAYS[kind].prefix + bag;
  if (pages.length === 0 || temp === undefined) return;
  const { utils } = (tw5 as { $tw: { utils: { parseStringArray(value: unknown): string[] | null; stringifyList(list: readonly string[]): string } } }).$tw;
  try {
    const stood = utils.parseStringArray((await composite.get(title))?.tiddler["list"] ?? "") ?? [], list = utils.stringifyList([...new Set([...pages, ...stood])]);
    await composite.put({ tiddler: { title, tags: "$:/tags/Alert", component: "lararium", "alert-kind": kind, bag, list, text: SAYS[kind].text } }, { kind: "lares-verb", requestId: `${kind}-${bag}` }, { bag: temp });
  } catch (error) { console.warn(`[own-copy] ${pages.length} page(s) of ${bag} went unnamed on the alert rail: ${String(error)}`); }
}

/** Whether a line still names a page it speaks of: one its layer shows, or, for covered words, one a copy above keeps from showing. A line that names none leaves. */
export async function stillSays(layers: Pick<CompositeStore, "resolveLayered">, kind: string, bag: string, pages: readonly string[]): Promise<boolean> {
  for (const page of pages) {
    const shows = await layers.resolveLayered(page);
    if (shows && (shows.bagId === bag) === (kind !== "covered-words")) return true;
  }
  return false;
}

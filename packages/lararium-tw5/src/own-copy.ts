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
export async function coversShared(layers: Pick<CompositeStore, "layerIds" | "storeForBag">, title: string, bag: string): Promise<boolean> {
  if (!holdsOwnCopies(bag) || title.startsWith("$:/")) return false;
  return showsBeneath(layers, title, bag);
}

/** Whether a page shows once the copy in `bag` leaves: the first record beneath it stands live, for a mark hides what lies under it. */
async function showsBeneath(layers: Pick<CompositeStore, "layerIds" | "storeForBag">, title: string, bag: string): Promise<boolean> {
  const beneath = layers.layerIds.slice(0, Math.max(0, layers.layerIds.indexOf(bag))).reverse();
  for (const layer of beneath) {
    const held = await layers.storeForBag(layer)?.get(title);
    if (held) return held.meta?.deleted !== true;
  }
  return false;
}

/** The words over new words nobody sees. A page leaves the list once the copy above it goes, so the list always says what a copy covers now. */
const COVERED = `<$let layer={{!!bag}}><$list filter="[list[!!list]] :filter[lar.bag[]!match<layer>] +[limit[1]]" variable="any">` +
  `New words landed in <$text text=<<layer>>/> under pages this wiki shows from a copy above. Each keeps showing the copy; delete the copy to see the new words.</$list>` +
  `<ul><$list filter="[list[!!list]] :filter[lar.bag[]!match<layer>] +[limit[12]]"><li><$link/></li></$list></ul></$let>`;

/**
 * The words over a person's own copies. The list drops a page once its copy leaves, or once nobody shares the page any more: a copy that
 * stands alone may hold the only words there are. The alert leaves with the last one (`trueLines`).
 *
 * EACH COPY KEEPS ITS OWN BUTTON, the list whole in a box that scrolls: a button that left while its question waits would swallow the yes.
 *
 * THE QUESTION OVER THEM ALL names pages, the newest first, and carries its own words: where a copy joins or goes while it waits, TiddlyWiki
 * asks anew. A variable drawn around the button would redraw it instead, and the person's yes would reach a button that left.
 */
const OWN_COPY = `\\function copies() [list[!!list]] :filter[lar.bag[]match<layer>]\n` +
  `<$let layer={{!!bag}}><$list filter="[function[copies]limit[1]]" variable="any">` +
  `You see your own copy of these pages. Everybody else still sees the shared one, and you miss what they change there. Let your copy go to see the shared page again.</$list>` +
  `<ul style="max-height:20em;overflow:auto;"><$list filter="[function[copies]]"><li><$link/> <$button class="tc-btn-invisible tc-tiddlylink"><$action-confirm $message={{{ [[Your copy leaves, with what you wrote in it, and the shared page shows: ]addsuffix<currentTiddler>] }}}><$action-deletetiddler $tiddler=<<currentTiddler>>/></$action-confirm>Use the shared page</$button></li></$list></ul>` +
  `<$list filter="[function[copies]count[]compare:number:gt[1]then[many]]" variable="any"><$button class="tc-btn-invisible tc-tiddlylink"><$action-confirm $message={{{ [function[copies]count[]addsuffix[ copies of yours leave, with what you wrote in them, and the shared pages show: ]] [function[copies]limit[12]join[, ]] [function[copies]count[]compare:number:gt[12]then[ …]] +[join[]] }}}><$action-deletetiddler $filter="[function[copies]]"/></$action-confirm>Use the shared page for all <$text text={{{ [function[copies]count[]] }}}/></$button></$list></$let>`;

/** The words over pages a person deleted or renamed and may not take from the others. Hiding raises a mark in the person's own layer, so a page leaves the list as it leaves their view. */
const STILL_STANDS = `<$let layer={{!!bag}}><$list filter="[list[!!list]] :filter[lar.bag[]match<layer>] +[limit[1]]" variable="any">` +
  `You deleted or renamed these pages, and they still stand. Others share them, and you may not take them away for everybody. You can hide them from your own view.</$list>` +
  `<ul><$list filter="[list[!!list]] :filter[lar.bag[]match<layer>] +[limit[12]]"><li><$link/> <$button class="tc-btn-invisible tc-tiddlylink"><$action-call $word="delete" title=<<currentTiddler>> way="kapae" family="true"/>Hide it from my view</$button></li></$list></ul></$let>`;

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
  const { utils } = (tw5 as Lists).$tw;
  await inTurn(composite, async () => {
    const stood = utils.parseStringArray((await composite.get(title))?.tiddler["list"] ?? "") ?? [], list = utils.stringifyList([...new Set([...pages, ...stood])]);
    await composite.put({ tiddler: { title, tags: "$:/tags/Alert", component: "lararium", "alert-kind": kind, bag, list, text: SAYS[kind].text } }, { kind: "lares-verb", requestId: `${kind}-${bag}` }, { bag: temp });
  }, (error) => `${pages.length} page(s) of ${bag} went unnamed on the alert rail: ${error}`);
}

type Lists = { readonly $tw: { readonly utils: { parseStringArray(value: unknown): string[] | null; stringifyList(list: readonly string[]): string } } };

/** ONE LINE GETS READ AND WRITTEN BY ONE HAND AT A TIME: two tabs and the shore name pages on it, and each write carries the whole list. */
const turns = new WeakMap<object, Promise<void>>();
function inTurn(layers: object, work: () => Promise<void>, failed: (error: string) => string): Promise<void> {
  const next = (turns.get(layers) ?? Promise.resolve()).then(work).catch((error: unknown) => { console.warn(`[own-copy] ${failed(String(error))}`); });
  turns.set(layers, next);
  return next;
}

/** Whether a line still speaks of `page`: its layer shows it (for a person's own copy, over a page others share), or, for covered words, a copy above keeps it from showing. */
async function stillSays(layers: Pick<CompositeStore, "resolveLayered" | "layerIds" | "storeForBag">, kind: string, bag: string, page: string): Promise<boolean> {
  const shows = await layers.resolveLayered(page);
  if (!shows || (shows.bagId === bag) === (kind === "covered-words")) return false;
  return kind !== "own-copy" || showsBeneath(layers, page, bag);
}

/** `moved` pages moved: each line in `lines` drops those it speaks of no more, and leaves by `retire` once it names none. */
export function trueLines(tw5: object, composite: Pick<CompositeStore, "layerIds" | "get" | "put" | "resolveLayered" | "storeForBag">, lines: readonly string[], moved: ReadonlySet<string>, retire: (line: string, temp: string) => Promise<unknown>): Promise<void> {
  const temp = composite.layerIds.find((id) => id.endsWith("/temp"));
  if (temp === undefined) return Promise.resolve();
  const { utils } = (tw5 as Lists).$tw;
  return inTurn(composite, async () => {
    for (const line of lines) {
      const held = (await composite.get(line))?.tiddler as Record<string, unknown> | undefined;
      if (!held) continue;
      const list = utils.parseStringArray(held["list"]) ?? [], gone = new Set<string>();
      for (const page of list) if (moved.has(page) && !(await stillSays(composite, String(held["alert-kind"]), String(held["bag"]), page))) gone.add(page);
      if (gone.size === 0) continue;
      if (gone.size === new Set(list).size) await retire(line, temp);
      else await composite.put({ tiddler: { ...held, title: line, list: utils.stringifyList(list.filter((page) => !gone.has(page))) } }, { kind: "lares-verb", requestId: `trues-${line}` }, { bag: temp });
    }
  }, (error) => `an alert names pages it speaks of no more: ${error}`);
}

/**
 * reader-view — THE WIKI AS ONE READER MAY READ IT (lar:///ha.ka.ba/course/a-readers-view-stands).
 *
 * A view answers from the island's own wiki (one engine, never a second parser), minus every record the reader may not read. A filter
 * operator and a widget reach records through the wiki they run on (`getTiddler`, the `each` iterators, the title lists), so a gate on
 * the ANSWER alone would let `[[withheld]get[text]]` or `{{withheld}}` carry a hidden record's words out as a value.
 *
 * ONE VIEW STANDS PER WIKI AND REACH. Each call weighs its reader's reach afresh, and that reach names the view: two readers who may
 * read the same records share one, and a reader who lost a bag names another view at the very next call. A standing view keeps what it
 * parsed, compiled and derived until a page moves, then lets go of that page's part, as the engine's own caches do. It holds nothing a
 * single call brought: a call that writes, rehearses or lends a widget lays its own object over the view (`overView`).
 */

import { SKINNY_FIELD } from "@lararium/mesh/floor-bag";
import { HOUSE_FILTERS_TITLE, houseNamesOf, houseWidgetOf, refuseUnknownHouseOperators, registeredHouseOperatorsOf } from "./house-filters.js";
import { LAZY_RESOLVES_IN_FLIGHT, floorCidOf } from "./lazy-resolver.js";
import { alertNamedTitles, isHouseAlert, isOpenAlert, redactedAlertFields, withheldFromReads } from "./stay-home.js";
import { heedChanges } from "./wiki-changes.js";

const ORIGIN_BAG = "$origin-bag";

interface Page { readonly fields: Record<string, unknown>; getFieldString(name: string): string }
type Walk = (callback: (tiddler: Page, title: string) => void) => void;
interface ViewedWiki {
  getTiddler(title: string): Page | undefined;
  tiddlerExists(title: string): boolean;
  each: Walk; eachShadow: Walk; eachTiddlerPlusShadows: Walk; eachShadowPlusTiddlers: Walk;
  allTitles(): string[];
  allShadowTitles(): string[];
}
interface FakeDocument { createElement(tag: string): unknown }

/** What one reader may read of one wiki, weighed once and never moved: a reach that changes makes another. */
export interface Reach {
  /** This reach in one string: equal strings read equal records. */
  readonly key: string;
  readonly visible: (title: string, tiddler: { readonly fields: Readonly<Record<string, unknown>> } | undefined) => boolean;
}

/** A wiki made for one call (a visit's shared reading) names itself so: nothing rests on it, since it leaves with its call. */
export const FLEETING = "laresFleeting";
const fleeting = (wiki: object): boolean => (wiki as Record<string, unknown>)[FLEETING] === true;

// ── the bag survey ──────────────────────────────────────────────────────────────────────────

/**
 * THE WIKI'S BAG SURVEY (lar:///door.stops.rewalking): each bag a record has named, and each open alert. A reach weighs these on
 * every read call. One walk makes it, then each page that moves corrects its own part; a plugin change drops it whole. A bag whose
 * last record left stays named, and weighing it once more changes no reading.
 */
interface Survey { readonly seen: Set<string>; readonly alerts: Set<string> }
const SURVEYS = new WeakMap<object, { held: Survey | null }>();

function surveyOf(wiki: ViewedWiki): Survey {
  const walked = (): Survey => {
    const fresh: Survey = { seen: new Set(), alerts: new Set() };
    for (const title of wiki.allTitles()) surveyPage(fresh, wiki, title);
    return fresh;
  };
  if (fleeting(wiki)) return walked();
  let seat = SURVEYS.get(wiki);
  if (seat === undefined) {
    const at = seat = { held: null as Survey | null };
    SURVEYS.set(wiki, at);
    heedChanges(wiki, (title) => { if (title === null) at.held = null; else if (at.held !== null) surveyPage(at.held, wiki, title); });
  }
  return seat.held ??= walked();
}

function surveyPage({ seen, alerts }: Survey, wiki: ViewedWiki, title: string): void {
  const bag = wiki.getTiddler(title)?.fields[ORIGIN_BAG];
  if (typeof bag === "string" && bag !== "") seen.add(bag);
  if (isOpenAlert(title) && wiki.tiddlerExists(title)) alerts.add(title); else alerts.delete(title);
}

// ── the reach ─────────────────────────────────────────────────────────────────────────────

/**
 * WEIGH A READER'S REACH: each bag any record names answers once, and each open alert that names a record reads absent where that
 * record stands in a bag this reader may not read, or stands nowhere this reader can weigh (a title the wiki does not hold names no
 * bag the door can check, so it shuts). The alert holds no bag of its own, so a hidden bag alone never reaches it.
 *
 * A LASTING reach (a watch's, which outlives its call's turn) reads a bag it never weighed as hidden: a record that lands in a bag the
 * reach has not answered stays out until the watch weighs again.
 */
export async function weighReach(wiki: object, home: string, mayRead: (bag: string | null) => Promise<boolean>, lasting: boolean): Promise<Reach> {
  const base = wiki as ViewedWiki;
  const { seen, alerts } = surveyOf(base);
  const open = new Set<string>(), hidden = new Set<string>(), shut = new Set<string>();
  for (const bag of [...seen]) ((await mayRead(bag)) ? open : hidden).add(bag);
  for (const title of alerts) {
    for (const named of alertNamedTitles(title, base.getTiddler(title)?.fields ?? {})) {
      const record = base.getTiddler(named), bag = record?.fields[ORIGIN_BAG];
      if (!record || (typeof bag === "string" && bag !== "" && hidden.has(bag))) { shut.add(title); break; }
    }
  }
  const weighed = (bag: string): boolean => !lasting || bag === "" || bag === home || open.has(bag);
  return {
    key: JSON.stringify([[...hidden].sort(), [...shut].sort(), lasting ? [home, ...[...open].sort()] : null]),
    visible: (title, tiddler) => {
      const bag = String(tiddler?.fields[ORIGIN_BAG] ?? "");
      return !withheldFromReads(title) && !shut.has(title) && !hidden.has(bag) && weighed(bag);
    },
  };
}

// ── the view ──────────────────────────────────────────────────────────────────────────────

/** Caches of a view's own: what the whole wiki parsed or compiled never answers here, nor what another object over the view did. */
function ownCaches(view: Record<string, unknown>): void {
  view["filterCache"] = Object.create(null);
  view["filterCacheCount"] = 0;
  view["caches"] = Object.create(null);
  view["globalCache"] = Object.create(null);
}

/** One call's own object over a standing view: it reads through the view and rests nothing there. */
export function overView<W extends object>(view: W): W {
  const over = Object.create(view) as W;
  ownCaches(over as Record<string, unknown>);
  return over;
}

/**
 * A house alert as the view answers it: its open fields alone, each secret shape redacted (`redactedAlertFields`). The reach already
 * shut every alert whose kind stays home, or that names a record this reader may not read.
 */
function redactedAlert(tiddler: Page): Page {
  const title = String(tiddler.fields["title"] ?? "");
  const fields = redactedAlertFields(title, tiddler.fields) ?? { title };
  const Make = (tiddler as unknown as { constructor: new (...fields: unknown[]) => Page }).constructor;
  return new Make(fields);
}

// ── words that rest elsewhere ──────────────────────────────────────────────────────

/** A header's page with its words, held as long as the wiki holds that very header: a header that moves makes another page. */
const WHOLE = new WeakMap<Page, Page>();

/** A header whose words rest in the content store. It answers as it stands, and tells `heard` when a reader asks for those words. */
function askedPage(header: Page, heard: () => void): Page {
  const words = (name: string | symbol): boolean => name === "text" || name === SKINNY_FIELD;
  const fields = new Proxy(header.fields, {
    get: (held, name) => { if (words(name)) heard(); return Reflect.get(held, name); },
    getOwnPropertyDescriptor: (held, name) => { if (words(name)) heard(); return Reflect.getOwnPropertyDescriptor(held, name); },
  });
  return Object.create(header, { fields: { value: fields, enumerable: true } }) as Page;
}

/**
 * DRAW WITH EVERY WORD THE DRAWING READS. Canon stands in an island as headers, and TiddlyWiki fetches a header's words only for a
 * transclusion, after the draw that asked has ended; a filter that reads them (`get[text]`) gets a blank and fetches nothing. So a
 * drawing view hears each header whose words were read, `open` brings those words from the content store, and the draw runs again until
 * it asks for nothing new. Each header opens once, so the draws end by themselves; a header whose words never come draws as it stands.
 */
export async function drawWhole<T>(view: object, open: (fields: Readonly<Record<string, unknown>>) => Promise<Record<string, unknown> | null>, draw: () => T): Promise<T> {
  const slots = view as Record<string, unknown>;
  const owed = slots["laresOwed"] as Map<string, Page> | undefined;
  if (owed === undefined) return draw();
  const asked = new Set<Page>();
  for (;;) {
    owed.clear();
    let drawn: { readonly value: T } | null = null, fault: unknown;
    try { drawn = { value: draw() }; } catch (error) { fault = error; }
    const fresh = [...owed.values()].filter((page) => !asked.has(page));
    // A blank parse leaves before anyone else draws over this view: it would hide the ask.
    if (owed.size > 0) { for (const title of owed.keys()) delete (slots["caches"] as Record<string, unknown>)[title]; slots["globalCache"] = Object.create(null); }
    if (fresh.length === 0) { if (drawn === null) throw fault; return drawn.value; }
    for (const page of fresh) asked.add(page);
    for (let at = 0; at < fresh.length; at += LAZY_RESOLVES_IN_FLIGHT) {
      await Promise.all(fresh.slice(at, at + LAZY_RESOLVES_IN_FLIGHT).map(async (page) => {
        const fields = await open(page.fields);
        const Make = (page as unknown as { constructor: new (...fields: unknown[]) => Page }).constructor;
        if (typeof fields?.["text"] === "string") WHOLE.set(page, new Make(fields));
      }));
    }
    // What a reader derived from the blanks (`laresViewKey` names its holder) answers no later draw.
    slots["laresViewKey"] = `${String(slots["laresViewKey"])}+`;
  }
}

function makeView(wiki: ViewedWiki, { key, visible }: Reach, house: { text: string; document: FakeDocument } | null, drawing: boolean): ViewedWiki {
  const view = Object.create(wiki) as ViewedWiki & Record<string, unknown>;
  view["laresViewBase"] = wiki;
  // A reader that holds a derivation across calls keys it on this.
  view["laresViewKey"] = drawing ? `${key}|drawing` : key;
  const owed = new Map<string, Page>();
  if (drawing) view["laresOwed"] = owed;
  ownCaches(view);
  const shown = (title: string): boolean => visible(title, wiki.getTiddler(title));
  const read = (title: string, tiddler: Page): Page => {
    if (isHouseAlert(title)) return redactedAlert(tiddler);
    if (!drawing || floorCidOf(tiddler.fields) === null) return tiddler;
    return WHOLE.get(tiddler) ?? askedPage(tiddler, () => owed.set(title, tiddler));
  };
  view.getTiddler = (title) => {
    const tiddler = wiki.getTiddler(title);
    return tiddler && visible(title, tiddler) ? read(title, tiddler) : undefined;
  };
  view.tiddlerExists = (title) => wiki.tiddlerExists(title) && shown(title);
  // THE VIEW READS THE WIKI'S OWN INDEXES: each iterator carries the lookups its base holds, cut to what this reader sees. A redacted
  // alert answers by its shown fields, so a lookup names it only where those still hold what was asked.
  for (const iterator of ["each", "eachShadow", "eachTiddlerPlusShadows", "eachShadowPlusTiddlers"] as const) {
    const walk: Walk = (callback) => wiki[iterator]((tiddler, title) => { if (visible(title, tiddler)) callback(read(title, tiddler), title); });
    const base = wiki[iterator] as unknown as Partial<Record<"byPrefix" | "byTag" | "byField", (...asked: string[]) => string[] | null>>;
    const cut = (by: "byPrefix" | "byTag" | "byField", still: (tiddler: Page, asked: string[]) => boolean) =>
      base[by] === undefined ? {} : { [by]: (...asked: string[]) => base[by]!(...asked)?.filter((title) => shown(title) && (!isHouseAlert(title) || still(view.getTiddler(title)!, asked))) ?? null };
    view[iterator] = Object.assign(walk, cut("byPrefix", () => true),
      cut("byTag", (tiddler, [tag]) => (tiddler.fields["tags"] as readonly string[] | undefined)?.includes(tag!) === true),
      cut("byField", (tiddler, [name, value]) => tiddler.getFieldString(name!) === value));
  }
  view.allTitles = () => wiki.allTitles().filter(shown);
  view.allShadowTitles = () => wiki.allShadowTitles().filter(shown);
  if (house) {
    // THE HOUSE'S FUNCTIONS COME FROM THE CARRIER AS THE READER'S STACK SEATS IT: a filter run with no widget of its own runs
    // under the widget that carrier's text builds (house-filters), never under the wiki's `$:/tags/Global` imports.
    let widget: unknown;
    // The operator modules count as the wiki's own registry holds them, never as a list declares them (a house skin cut
    // before `filters/stream` registers no `lares.heads`, and the filter then refuses by name rather than read as a field).
    const known = houseNamesOf(house.text, registeredHouseOperatorsOf(wiki as never));
    const run = (wiki as unknown as Record<string, unknown>)["filterTiddlers"] as (this: unknown, filter: string, widget?: unknown, source?: unknown) => string[];
    view["filterTiddlers"] = (filter: string, given?: unknown, source?: unknown): string[] => {
      refuseUnknownHouseOperators(filter, known);
      // EVERY FILTER THE CALLER GIVES NO WIDGET RUNS UNDER THE HOUSE WIDGET, an indirect one (`[subfilter{$:/x}]`) included.
      if (given === undefined) given = widget ??= houseWidgetOf(view as never, house.document, house.text);
      return run.call(view, filter, given, source);
    };
  }
  return view;
}

/** The most views one wiki holds, a reading and a drawing one for each reach; the one asked longest ago leaves first. */
const REACHES = 16;
interface Standing { readonly view: ViewedWiki; readonly text: string | null }
const STANDING = new WeakMap<object, Map<string, Standing>>();

/** The view of `wiki` this reach names: the one standing, or a new one that stands from here. A `drawing` view stands apart, for
 *  `drawWhole`: it alone hears which words a draw asks for. */
export function viewOfReach<W extends object>(wiki: W, reach: Reach, house: { text: string; document: FakeDocument } | null, drawing = false): W {
  const make = (): ViewedWiki => makeView(wiki as unknown as ViewedWiki, reach, house, drawing);
  const name = `${drawing ? "drawing" : "reading"} ${reach.key}`;
  if (fleeting(wiki)) return make() as unknown as W;
  let held = STANDING.get(wiki);
  if (held === undefined) {
    const views = held = new Map<string, Standing>();
    STANDING.set(wiki, views);
    heedChanges(wiki, (title) => {
      // A plugin that moves may bring new operators, so every view leaves with it.
      if (title === null || title === HOUSE_FILTERS_TITLE) return views.clear();
      for (const { view } of views.values()) {
        const slots = view as unknown as Record<string, unknown>;
        delete (slots["caches"] as Record<string, unknown>)[title];
        slots["globalCache"] = Object.create(null);
      }
    });
  }
  const text = house?.text ?? null, found = held.get(name);
  const standing = found !== undefined && found.text === text ? found : { view: make(), text };
  held.delete(name);
  held.set(name, standing);
  if (held.size > REACHES) held.delete(held.keys().next().value!);
  return standing.view as unknown as W;
}

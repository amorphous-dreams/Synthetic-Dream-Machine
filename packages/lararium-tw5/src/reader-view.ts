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

import { HOUSE_FILTERS_TITLE, houseNamesOf, houseWidgetOf, refuseUnknownHouseOperators, registeredHouseOperatorsOf } from "./house-filters.js";
import { alertNamedTitles, isHouseAlert, isOpenAlert, redactedAlertFields, withheldFromReads } from "./stay-home.js";
import { heedChanges } from "./wiki-changes.js";
import { bagsOf } from "./bag-of.js";
import type { CompositeStore } from "@lararium/mesh/composite-store";

interface Page { readonly fields: Record<string, unknown>; getFieldString(name: string): string }
type Walk = (callback: (tiddler: Page, title: string) => void) => void;
interface ViewedWiki {
  getTiddler(title: string): Page | undefined;
  tiddlerExists(title: string): boolean;
  getShadowSource?(title: string): string | null;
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
  /** The bag a page rests in, or null for the engine's own: a shadow, a boot tiddler. */
  readonly bagOf: (title: string, tiddler: { readonly fields: Readonly<Record<string, unknown>> } | undefined) => string | null;
  /** Whose word opens a page: its own layer, or its plugin's for a shadow; null for the engine's own, undefined where nobody can name one. */
  readonly restsAt: (title: string) => string | null | undefined;
  /** lar:///engine.residency.resolves reads the ordered layers this face may see. */
  readonly residencyOf: (title: string) => string | undefined;
}

/** A wiki made for one call (a visit's shared reading) names itself so: nothing rests on it, since it leaves with its call. */
export const FLEETING = "laresFleeting";
const fleeting = (wiki: object): boolean => (wiki as Record<string, unknown>)[FLEETING] === true;

// ── the open alerts ─────────────────────────────────────────────────

/** Each open alert the wiki holds: a reach weighs them on every read call. One walk finds them, then each page that moves corrects its own part. */
const ALERTS = new WeakMap<object, { held: Set<string> | null }>();

function openAlerts(wiki: ViewedWiki): Set<string> {
  const open = (title: string): boolean => isOpenAlert(title) && wiki.tiddlerExists(title);
  const walked = (): Set<string> => new Set(wiki.allTitles().filter(open));
  if (fleeting(wiki)) return walked();
  let seat = ALERTS.get(wiki);
  if (seat === undefined) {
    const at = seat = { held: null as Set<string> | null };
    ALERTS.set(wiki, at);
    heedChanges(wiki, (title) => { if (title === null) at.held = null; else if (open(title)) at.held?.add(title); else at.held?.delete(title); });
  }
  return seat.held ??= walked();
}

// ── the reach ─────────────────────────────────────────────────────────────────────────────

/** What a reach asks of the composition: the layers it mounts, and which one a page rests in. */
export type Stores = Pick<CompositeStore, "layerIds" | "standsNow"> & Partial<Pick<CompositeStore, "residencyNow">>;

/**
 * WEIGH A READER'S REACH: each layer the wiki mounts answers once, and a page follows the layer it rests in (`wiki.bagOf`). A page no
 * layer holds belongs to the engine itself and shows. A page whose layer this reach never opened stays out, and so does a page whose
 * layer cannot answer now: a reach opens what it weighed, and guesses at nothing.
 *
 * An open alert that names a record reads absent where that record stays out, or stands nowhere this reader can weigh. The alert rests
 * in no layer, so a hidden bag alone never reaches it.
 */
export async function weighReach(wiki: object, home: string, mayRead: (bag: string | null) => Promise<boolean>, stores: Stores): Promise<Reach> {
  const base = wiki as ViewedWiki, bagOf = bagsOf(wiki, stores);
  const open = new Set<string>([home]), shut = new Set<string>();
  for (const bag of new Set(stores.layerIds)) if (await mayRead(bag)) open.add(bag);
  // A shadow rests inside its plugin, so it follows the layer that plugin rests in; the engine's own plugins rest in none.
  const restsAt = (title: string): string | null | undefined => bagOf((base.tiddlerExists(title) ? null : base.getShadowSource?.(title)) ?? title);
  const opens = (title: string): boolean => {
    const bag = restsAt(title);
    return bag === null || (bag !== undefined && open.has(bag));
  };
  for (const title of openAlerts(base)) {
    if (alertNamedTitles(title, base.getTiddler(title)?.fields ?? {}).some((named) => !base.getTiddler(named) || !opens(named))) shut.add(title);
  }
  return {
    key: JSON.stringify([[...open].sort(), [...shut].sort()]),
    residencyOf: (title) => {
      if (withheldFromReads(title)) return undefined;
      const stack = stores.residencyNow?.(title);
      if (stack === undefined) return undefined;
      return JSON.stringify(stack.flatMap(({ bagId, record }, index) => open.has(bagId) ? [{
        bag: bagId, state: record === undefined ? "unknown" : record.meta?.deleted ? "kapae" : "live",
        answers: index === 0 && record !== undefined,
        ...(record?.meta?.changeId !== undefined ? { changeId: record.meta.changeId } : {}),
      }] : []));
    },
    bagOf: (title) => bagOf(title) ?? null,
    restsAt,
    visible: (title) => !withheldFromReads(title) && !shut.has(title) && opens(title),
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

function makeView(wiki: ViewedWiki, at: { reach: Reach }, house: { text: string; document: FakeDocument } | null): ViewedWiki {
  const { key } = at.reach, visible: Reach["visible"] = (title, tiddler) => at.reach.visible(title, tiddler);
  const view = Object.create(wiki) as ViewedWiki & Record<string, unknown>;
  view["laresViewBase"] = wiki;
  // A reader that holds a derivation across calls keys it on this.
  view["laresViewKey"] = key;
  view["residencyOf"] = (title: string) => at.reach.residencyOf(title);
  ownCaches(view);
  const shown = (title: string): boolean => visible(title, wiki.getTiddler(title));
  const read = (title: string, tiddler: Page): Page => (isHouseAlert(title) ? redactedAlert(tiddler) : tiddler);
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
    // before `filters/stream` registers no `lares.inbox`, and the filter then refuses by name rather than read as a field).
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

/** The most views one wiki holds, one for each reach; the one asked longest ago leaves first. */
const REACHES = 16;
interface Standing { readonly view: ViewedWiki; readonly text: string | null; readonly at: { reach: Reach } }
const STANDING = new WeakMap<object, Map<string, Standing>>();

/** The view of `wiki` this reach names: the one standing, or a new one that stands from here. */
export function viewOfReach<W extends object>(wiki: W, reach: Reach, house: { text: string; document: FakeDocument } | null): W {
  // A standing view asks by the newest weighing: an equal key opens equal layers, and the layers themselves may have mounted anew.
  const make = (at: { reach: Reach }): ViewedWiki => makeView(wiki as unknown as ViewedWiki, at, house);
  const name = reach.key;
  if (fleeting(wiki)) return make({ reach }) as unknown as W;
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
  let standing = found;
  if (standing === undefined || standing.text !== text) { const at = { reach }; standing = { view: make(at), text, at }; } else standing.at.reach = reach;
  held.delete(name);
  held.set(name, standing);
  if (held.size > REACHES) held.delete(held.keys().next().value!);
  return standing.view as unknown as W;
}

/**
 * shadow-bundle — what a wiki beside the face hands UP to the page's engine: its `$:/` settings, palettes, stylesheets, macros
 * and wikitext plugins, as ONE plugin-typed tiddler per wiki, so every one of them reads in the face as a shadow.
 *
 * The core already ranks plugins: `unpackPluginTiddlers` sorts by `plugin-priority` and the later plugin's shadow wins, and a
 * real tiddler always stands over a shadow. So the order "face > pinned > loaded > beneath (the herm)" needs no code of its
 * own: the face's records are real, and each bundle carries its rank as a priority. The core's own plugins sit at 0 and 1, so a
 * setting a lower wiki holds stands over the core's default for it, as that wiki's person meant.
 *
 * The bundle's own tiddler rests under `$:/temp/`, which the page keeps to itself and no port carries.
 *
 * WHAT NEVER FALLS THROUGH (`fallsThrough`): a wiki's pages (every title outside `$:/`), its story and history, `$:/state`,
 * `$:/temp`, `$:/status`, `$:/info`, drafts, its default tiddlers and site title, plugin switches, JavaScript, packed plugins
 * themselves, and the house's own namespaces (`$:/lares/`, `$:/config/lares/`), which hold what a vessel knows of who wore it.
 * So the herm's bundle carries settings and never a word of which faces a device wore.
 *
 * A JavaScript plugin in a lower wiki loads nothing here: its code would need a reload to run, so the bundle leaves the plugin
 * whole and names it (`wantsReload`), and the caller raises the core's own reload alert.
 *
 * DAM: pure reads of one store; no clock, no timer.
 */
import type { StockWiki } from "./beside-store.js";

export type BundleRank = "pinned" | "loaded" | "beneath";
/** The core's `plugin-priority` for each rank: the higher shadow wins. */
export const BUNDLE_PRIORITY: Readonly<Record<BundleRank, number>> = { pinned: 30, loaded: 20, beneath: 10 };
/**
 * The priority of a wiki whose skin the face does not wear: beneath the vendored TW5 core (0) and every plugin of the face, in
 * the same order among themselves. Such a bundle fills only what the face and the core both lack.
 */
export const BUNDLE_PRIORITY_UNWORN: Readonly<Record<BundleRank, number>> = { pinned: -10, loaded: -20, beneath: -30 };
export const BUNDLE_PREFIX = "$:/temp/lares/bundle/";
export const bundleTitle = (word: string): string => `${BUNDLE_PREFIX}${word}`;
/** The core's own flag: the page template shows the reload alert while it reads `yes`. */
export const RELOAD_FLAG = "$:/status/RequireReloadDueToPluginChange";

const NEVER_TITLES = new Set(["$:/StoryList", "$:/HistoryList", "$:/DefaultTiddlers", "$:/SiteTitle", "$:/SiteSubtitle", "$:/Import", "$:/isEncrypted"]);
const NEVER_PREFIXES = ["$:/state/", "$:/temp/", "$:/status/", "$:/info/", "$:/boot/", "$:/config/Plugins/Disabled/", "$:/config/RegisterPluginType/", "$:/lares/", "$:/config/lares/"];

/** Whether one record of a lower wiki may read in the face as a shadow. */
export function fallsThrough(title: string, fields: Readonly<Record<string, unknown>>): boolean {
  if (!title.startsWith("$:/") || NEVER_TITLES.has(title) || NEVER_PREFIXES.some((prefix) => title.startsWith(prefix))) return false;
  if (fields["draft.of"] !== undefined || fields["plugin-type"] !== undefined) return false;
  return fields["type"] !== "application/javascript" && fields["module-type"] === undefined;
}

type Fields = Record<string, string>;
interface BundleSource {
  each(callback: (tiddler: { fields: Record<string, unknown>; getFieldStrings?(): Fields }, title: string) => void): void;
  getTiddlerText(title: string, fallback?: string): string | undefined;
}
export interface BundleOptions {
  /** The face already holds a plugin of this title: its copy stands, and the lower wiki's copy adds nothing. */
  faceHolds?(pluginTitle: string): boolean;
  /** A raised kāpae hides this title of the wiki: it stays out of the bundle. */
  hidden?(title: string): boolean;
}

const strings = (tiddler: { fields: Record<string, unknown>; getFieldStrings?(): Fields }): Fields =>
  tiddler.getFieldStrings ? tiddler.getFieldStrings() : Object.fromEntries(Object.entries(tiddler.fields).map(([name, value]) => [name, String(value)]));

/** Read one wiki's own records into its bundle: what falls through, and which plugins would need a reload to run. */
export function bundleOf(wiki: BundleSource, options: BundleOptions = {}): { tiddlers: Record<string, Fields>; wantsReload: string[] } {
  const fromPlugins: Record<string, Fields> = {}, own: Record<string, Fields> = {}, wantsReload: string[] = [];
  const keep = (title: string, fields: Fields): boolean => fallsThrough(title, fields) && !options.hidden?.(title);
  wiki.each((tiddler, title) => {
    const fields = strings(tiddler);
    if (fields["plugin-type"] === undefined) { if (keep(title, fields)) own[title] = { ...fields, title }; return; }
    // A packed plugin: only an ordinary plugin, switched on in its wiki, that the face does not already hold.
    if (fields["plugin-type"] !== "plugin" || fields["type"] !== "application/json" || options.faceHolds?.(title)) return;
    if ((wiki.getTiddlerText(`$:/config/Plugins/Disabled/${title}`, "") ?? "").trim() === "yes") return;
    let packed: Record<string, Fields>;
    try { packed = (JSON.parse(fields["text"] ?? "") as { tiddlers?: Record<string, Fields> }).tiddlers ?? {}; } catch { return; }
    if (Object.values(packed).some((inner) => inner["type"] === "application/javascript" || inner["module-type"] !== undefined)) { wantsReload.push(title); return; }
    for (const [inner, innerFields] of Object.entries(packed)) if (keep(inner, innerFields)) fromPlugins[inner] = { ...innerFields, title: inner };
  });
  // The wiki's own record stands over its plugin's shadow, as it does inside that wiki.
  const tiddlers = Object.fromEntries(Object.entries({ ...fromPlugins, ...own }).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  return { tiddlers, wantsReload: wantsReload.sort() };
}

export interface BundleTw {
  wiki: StockWiki & {
    addTiddler(tiddler: unknown): void;
    deleteTiddler(title: string): void;
    getPluginInfo(title: string): { tiddlers?: Record<string, unknown> } | undefined;
    readPluginInfo(titles?: string[]): unknown;
    registerPluginTiddlers(type: string | null, titles?: string[]): unknown;
    unregisterPluginTiddlers(type: string | null, titles?: string[]): unknown;
    unpackPluginTiddlers(): void;
    enqueueTiddlerEvent(title: string, isDeleted?: boolean, isShadow?: boolean): void;
  };
  Tiddler: new (...fields: Array<Record<string, unknown>>) => unknown;
}

/**
 * Lay records into the engine's shadow layer as one plugin, or take that plugin away (`records` null). Every title the plugin
 * held before or holds now gets a change event, so a live render repaints both what arrived and what left: the core's own
 * plugin listener raises events only for the titles that remain.
 */
export function layShadowBundle(tw: BundleTw, pluginTitle: string, records: ReadonlyArray<Record<string, string | string[]>> | null, priority?: number): void {
  const wiki = tw.wiki;
  const packed = new Map<string, Record<string, string | string[]>>((records ?? []).map((record) => [String(record["title"]), { ...record }]));
  const before = Object.keys(wiki.getPluginInfo(pluginTitle)?.tiddlers ?? {});
  if (records === null) {
    wiki.unregisterPluginTiddlers(null, [pluginTitle]);
    wiki.deleteTiddler(pluginTitle);
  } else {
    wiki.addTiddler(new tw.Tiddler({ title: pluginTitle, type: "application/json", "plugin-type": "plugin", ...(priority === undefined ? {} : { "plugin-priority": priority }), text: JSON.stringify({ tiddlers: Object.fromEntries(packed) }) }));
  }
  wiki.readPluginInfo([pluginTitle]);
  if (records !== null) wiki.registerPluginTiddlers(null, [pluginTitle]);
  wiki.unpackPluginTiddlers();
  for (const title of new Set([...before, ...packed.keys()])) wiki.enqueueTiddlerEvent(title, !packed.has(title), true);
}

/**
 * port-census — the two censuses a page engine runs over what its record port handed it, before TiddlyWiki boots.
 *
 * `censusPreloads` reads the verified boot set; `censusRecords` reads the wiki's own records from the first whole snapshot. Both
 * lean on `boot-census.ts` for what the boot set owns; this file adds the one refusal a port-fed engine needs, a syncer.
 */
import type { PortWireRecord } from "@lararium/mesh/record-port";
import { glassFedTitle, glassLocalTitle } from "./glass-port-adaptor.js";
import { bootSetOwns } from "./boot-census.js";

/** Why a census holds a plugin or a module back out loud: each kind names one alert. */
export type CensusRefusalKind = "boot-set-shadow" | "plugin-syncadaptor" | "module-syncadaptor";
export interface CensusRefusal { title: string; kind: CensusRefusalKind }

/** What each kind says to the person, in plain words. */
const ALERT_WORDS: Readonly<Record<CensusRefusalKind, (title: string) => string>> = {
  "boot-set-shadow": title => `The house starts this page with its own copy of the plugin ${title}. Your copy waited, and landed once the page had started.`,
  "plugin-syncadaptor": title => `The plugin ${title} did not start here: it brings its own way to sync or save, and this page saves through the house.`,
  "module-syncadaptor": title => `The module ${title} did not start here: it brings its own way to sync or save, and this page saves through the house.`,
};

/** The alert tiddlers a stand raises for what its censuses refused, each titled by its kind and the title it held back. */
export function censusAlerts(refused: readonly CensusRefusal[]): { title: string; text: string; tags: string[] }[] {
  return refused.map(({ title, kind }) => ({ title: `$:/temp/lares/alert/refused/${kind}/${title}`, text: ALERT_WORDS[kind](title), tags: ["$:/tags/Alert"] }));
}

/** A plugin or loose module that would stand a syncer in the engine: a port-fed engine takes its truth from the port alone. */
const SYNCER_TYPES: readonly string[] = ["syncadaptor", "saver"];
const shadowsOf = (text: unknown): Record<string, unknown>[] | null => {
  try {
    const tiddlers = (JSON.parse(String(text ?? "{}")) as { tiddlers?: Record<string, unknown> }).tiddlers ?? {};
    return Object.values(tiddlers).filter((value): value is Record<string, unknown> => !!value && typeof value === "object");
  } catch { return null; }
};
const standsSyncer = (fields: Readonly<Record<string, unknown>>): boolean => {
  if (fields["plugin-type"] === undefined) return SYNCER_TYPES.includes(String(fields["module-type"]));
  return (shadowsOf(fields["text"]) ?? []).some(value => SYNCER_TYPES.includes(String(value["module-type"])));
};

/**
 * THE BOOT SET'S CENSUS. The page boots its boot set the way TiddlyWiki boots any store: every plugin unpacks and every module
 * it packs defines. One kind refuses: a plugin carrying a `syncadaptor` or `saver` shadow, or a loose module of either type
 * (`plugin-syncadaptor`, `module-syncadaptor`). The page takes its records from the port alone, and a syncer standing in the engine fails the
 * stand (`syncer-stood`): that guards the house's own sync architecture.
 */
export function censusPreloads(preloads: Record<string, unknown>[]) {
  const refused: CensusRefusal[] = [];
  const accepted = preloads.filter(preload => {
    if (!standsSyncer(preload)) return true;
    refused.push({ title: String(preload.title ?? ""), kind: preload["plugin-type"] === undefined ? "module-syncadaptor" : "plugin-syncadaptor" });
    return false;
  });
  return { accepted, refused };
}

/**
 * THE RECORD CENSUS: which of the wiki's own records the page's engine boots with. The whole handoff lands before the engine
 * stands, so a record reaches `$tw.preloadTiddlers` and TW5 unpacks a person's plugin, defines a module, runs a startup action,
 * and lays a theme, palette or language at boot, the way it boots a store a server handed it. A record boots with the engine
 * unless one of these holds it back:
 *
 *   boot-set-shadow     its title names a tiddler of the verified boot set (the core, the house plugin, a stock theme): the boot
 *                       set carries it already, and a record never replaces code the vessel named by CID. A held plugin raises
 *                       this alert; a held record that packs no plugin waits with none, since it lands whole after boot.
 *   (module's namesake) a record that shares its title with a module the boot set packs, or sits under `$:/core/modules/` or
 *                       `$:/boot/`: held with no alert, so the engine's own module stays defined.
 *   plugin-syncadaptor  a plugin carrying a `syncadaptor` or `saver` shadow, or a loose module of either type: the page takes
 *   module-syncadaptor  its truth from the port alone.
 *   (unreadable)        a plugin whose packed text will not parse: no engine boots bytes it cannot read.
 *
 * A PERSON'S PLAIN SETTING BOOTS. Where the boot set carries a title as plain data (`bootPlain`: the stock `$:/palette`) and the
 * record carries plain data too, the record boots and its copy wins the boot store, so the first paint wears the person's choice.
 * The boot blobs verified against their CIDs before this census reads a title, and neither copy holds code.
 *
 * A held record still LANDS, after boot, as an ordinary record: the person sees it, edits it, deletes it.
 */
export function censusRecords(records: readonly PortWireRecord[], bootTitles: ReadonlySet<string>, localFilter: readonly string[] = [],
  bootModules: ReadonlySet<string> = new Set(), bootPlain: ReadonlySet<string> = new Set()) {
  const preloaded: PortWireRecord[] = [];
  const held: PortWireRecord[] = [];
  const refused: CensusRefusal[] = [];
  for (const record of records) {
    // A bag's arriving tiddler boots with the engine, so the first paint already says which pages have not arrived.
    if (record.deleted || (glassLocalTitle(record.title, localFilter) && !glassFedTitle(record.title))) continue;
    const fields = record.fields;
    const hold = (kind: CensusRefusalKind): void => { held.push(record); refused.push({ title: record.title, kind }); };
    if (bootTitles.has(record.title)) {
      const packs = fields["plugin-type"] !== undefined;
      if (packs) hold("boot-set-shadow");
      else if (fields["module-type"] === undefined && bootPlain.has(record.title)) preloaded.push(record);
      else held.push(record);
      continue;
    }
    // A record that shares its title with a MODULE the boot set packs (house canon names a carrier and its module alike) waits out
    // the boot: TW5 defines no shadow module an ordinary tiddler overrides, so the record in the boot store would unseat the
    // engine's own code. Landed after boot it overrides the shadow's text and the module stands, exactly as in the island
    // (`bootSetOwns`, the rule the island's wave zero shares).
    if (bootSetOwns(record.title, bootTitles, bootModules)) { held.push(record); continue; }
    if (fields["plugin-type"] === undefined) {
      if (SYNCER_TYPES.includes(String(fields["module-type"]))) hold("module-syncadaptor");
      else preloaded.push(record);
      continue;
    }
    const shadows = shadowsOf(fields["text"]);
    if (shadows === null) { held.push(record); continue; }
    if (shadows.some(value => SYNCER_TYPES.includes(String(value["module-type"])))) hold("plugin-syncadaptor");
    else preloaded.push(record);
  }
  return { preloaded, held, refused };
}

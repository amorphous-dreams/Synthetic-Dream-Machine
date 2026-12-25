/**
 * plugin-watch — the plugins a floor offers, read beside the plugins this island mounted (isomorphic).
 *
 * The engine-watch's sibling, on the engine-watch's own law: an update loads first, then arrives as an offer. The island booted
 * a plugin set by CID (`ctx.bootSet.pluginCids`); the floor its recipe mounts names a signed offering, each plugin by `{id,
 * sha256}`. Two readings ride that pair:
 *
 *   - AT BOOT, WHAT LEFT. A plugin this wiki's recipe names (`floor-plugins`), or one the founding record's boot set names, that
 *     the mounted set carries no more: the wiki loads without it, and one alert per plugin says so by name. Nothing written
 *     here leaves with a plugin: a plugin carries shadows alone, and every record a person wrote rests in its own layer.
 *     The alert speaks ONCE per plugin per floor: its title carries the floor, and a mark in the wiki's own state
 *     (`$:/state/lares/plugin-left/<floor>/<id>`) rests beside it, so a reload on that floor says nothing more and a
 *     person's delete stands. Another floor that still lacks the plugin speaks again.
 *   - WHILE IT STANDS, WHAT WAITS. The vessel moves this recipe's floor entry in the floor document (`floorMountOf`); once the
 *     floor it names resolves here, offering verified and every blob re-hashed, each plugin that floor would mount with other
 *     bytes, or newly, or no more, raises one alert. Alert-only: the island keeps the set it booted, and a reload takes the
 *     waiting floor. A floor whose bytes rest short here raises nothing; the next change reads it again.
 *
 * ONE ALERT SPEAKS FOR ONE MOVE. A waiting floor that also moves canon (its record indexes differ from the standing floor's)
 * belongs to the canon offer (`$:/temp/lares/alert/canon-waiting/<floor>`): there this watch raises no alert of its own and
 * rests the plugins that change as one plain record, `$:/temp/lares/canon/plugins-waiting/<floor>` (no alert tag; `list` the
 * ids, `text` one line each), for that alert to list. A plugin alert stands alone only where the canon stays: a floor that
 * moves its plugins alone, and every plugin-left reading, which speaks of the floor already mounted.
 *
 * An offered plugin a recipe must name (`recipe-plugin`) counts only where this wiki's recipe names it. A mounted CID no
 * offering and no founding record names (a Crossroads offering, a promoted blob) rides outside this watch.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/engine-watch
 */

import { BAG_IDS } from "@lararium/mesh/lar-uris";
import { ENGINE_CORE_ID, type LarDoc } from "@lararium/mesh/base-doc";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { readFloorManifest } from "@lararium/mesh/floor-manifest";
import { resolveFloorOffering } from "@lararium/mesh/floor-offering";
import { floorMountOf, genesisFloorCidOf } from "@lararium/mesh/floor-pin";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { type ChangeOrigin } from "@lararium/mesh/tiddler-store";
import { type DocHandle } from "@lararium/mesh/automerge";
import type { IslandContext } from "./island-context.js";

/** One alert per waiting plugin: `<prefix><plugin id>`. Volatile (temp): the reload that takes the floor clears it. */
export const PLUGIN_WAITING_ALERT_PREFIX = "$:/temp/lares/alert/plugin-waiting/";
/** One alert per plugin this wiki loads without, per floor: `<prefix><floor, short>/<plugin id>` (`pluginLeftAlertTitle`). */
export const PLUGIN_LEFT_ALERT_PREFIX = "$:/temp/lares/alert/plugin-left/";
/** The mark a spoken plugin-left alert leaves in the wiki's state: `<prefix><floor>/<plugin id>` (`pluginLeftMarkTitle`). */
export const PLUGIN_LEFT_MARK_PREFIX = "$:/state/lares/plugin-left/";
/** The floor's place in a title where the island mounts none. */
const NO_FLOOR = "no-floor";

/** The plugin-left alert's title for one plugin on one floor. */
export function pluginLeftAlertTitle(floor: string | null, id: string): string {
  return `${PLUGIN_LEFT_ALERT_PREFIX}${floor ? floor.slice(0, 12) : NO_FLOOR}/${id}`;
}
/** The mark that alert leaves once it lands, under the floor's whole CID. */
export function pluginLeftMarkTitle(floor: string | null, id: string): string {
  return `${PLUGIN_LEFT_MARK_PREFIX}${floor ?? NO_FLOOR}/${id}`;
}
/** The plugins that change with a waiting canon floor, for the canon offer's one alert to list: `<prefix><floor>`. */
export const PLUGINS_RIDING_CANON_PREFIX = "$:/temp/lares/canon/plugins-waiting/";
/** TW5's built-in alert tag: tiddlers carrying it surface in the alerts area. */
const TW5_ALERT_TAG = "$:/tags/Alert";

/** One plugin as a floor's offering or a founding record names it. `optional` marks a plugin only a recipe's own naming mounts. */
export interface PluginPair { readonly id: string; readonly sha256: string; readonly version?: string; readonly optional?: boolean }

/** A plugin this wiki loads without, and who names it: the wiki's recipe, or the founding record's boot set. */
export interface PluginLeft { readonly id: string; readonly namedBy: "recipe" | "record" }

/** A plugin the waiting floor would mount otherwise: other bytes (`was` and `sha256`), newly (`was` null), or no more (`sha256` null). */
export interface PluginWaiting { readonly id: string; readonly sha256: string | null; readonly was: string | null; readonly version?: string }

const short = (sha: string): string => sha.slice(0, 12);
const label = (version: string | undefined): string => (version ? ` (labelled ${version})` : "");

/** The founding record's boot set as pairs: every non-core JSON blob it names. */
export function recordPluginPairs(doc: LarDoc | null | undefined): PluginPair[] {
  const out: PluginPair[] = [];
  for (const b of Object.values(doc?.blobs ?? {})) {
    if (!b || typeof b.id !== "string" || typeof b.sha256 !== "string" || b.id === ENGINE_CORE_ID || b.mimeType !== "application/json") continue;
    out.push({ id: b.id, sha256: b.sha256, ...(typeof b.version === "string" && b.version ? { version: b.version } : {}), ...(b.kind === "recipe-plugin" ? { optional: true } : {}) });
  }
  return out;
}

/** The mounted CIDs as `{id, sha256}` pairs, each named by the first source that carries its bytes; a CID no source names drops out. */
export function mountedPluginsOf(pluginCids: readonly string[], ...sources: ReadonlyArray<readonly PluginPair[]>): PluginPair[] {
  const out: PluginPair[] = [];
  const seen = new Set<string>();
  for (const cid of pluginCids) {
    const named = sources.map((s) => s.find((p) => p.sha256 === cid)).find((p) => p !== undefined);
    if (!named || seen.has(named.id)) continue;
    seen.add(named.id);
    out.push(named);
  }
  return out;
}

/** The plugins this wiki loads without: each the recipe names, then each the founding record's boot set names, absent from the mount. */
export function pluginsLeft(args: { readonly mounted: readonly PluginPair[]; readonly wanted: readonly string[]; readonly record: readonly PluginPair[] }): PluginLeft[] {
  const has = new Set(args.mounted.map((p) => p.id));
  const out: PluginLeft[] = [];
  for (const id of new Set(args.wanted)) if (!has.has(id)) out.push({ id, namedBy: "recipe" });
  for (const p of args.record) if (!p.optional && !has.has(p.id) && !out.some((l) => l.id === p.id)) out.push({ id: p.id, namedBy: "record" });
  return out;
}

/** What the waiting floor's offering would mount otherwise than this island mounted: changed, new, then leaving, each by id. */
export function pluginsWaiting(args: { readonly mounted: readonly PluginPair[]; readonly offered: readonly PluginPair[]; readonly wanted: readonly string[] }): PluginWaiting[] {
  const next = args.offered.filter((p) => !p.optional || args.wanted.includes(p.id));
  const out: PluginWaiting[] = [];
  for (const p of next) {
    const was = args.mounted.find((m) => m.id === p.id)?.sha256 ?? null;
    if (was !== p.sha256) out.push({ id: p.id, sha256: p.sha256, was, ...(p.version ? { version: p.version } : {}) });
  }
  for (const m of args.mounted) if (!next.some((p) => p.id === m.id)) out.push({ id: m.id, sha256: null, was: m.sha256 });
  return out;
}

/** The words a waiting plugin's alert carries, in the engine alert's own voice. */
export function pluginWaitingWords(w: PluginWaiting): string {
  if (w.sha256 === null) return `${w.id} leaves at the next reload: the floor that waits offers no such plugin. Everything written here stays.`;
  if (w.was === null) return `A new plugin waits: ${w.id} ${short(w.sha256)}${label(w.version)} — reload to take it.`;
  return `A different ${w.id} waits: ${short(w.sha256)}${label(w.version)} — reload to take it (running ${short(w.was)}).`;
}

/** The words a left plugin's alert carries. */
export function pluginLeftWords(l: PluginLeft): string {
  return `This wiki loads without ${l.id}: the floor it mounts offers no such plugin, and ${l.namedBy === "recipe" ? "this wiki's recipe names it" : "the founding record names it"}. ` +
    `Everything written here stays; whatever that plugin drew reads plain until a floor offers it again.`;
}

/**
 * startPluginWatch — read what left at boot, then follow the island's floor entry and alert each plugin a moved floor holds
 * waiting. Returns a cleanup (unsubscribe), or undefined where the island carries no floor slot, no boot set or no CID shore.
 */
export function startPluginWatch(ctx: IslandContext): (() => void) | undefined {
  const handle = ctx.handles.get(BAG_IDS.floor) as DocHandle<LarDoc> | undefined;
  const resolve = ctx.resolveByCid;
  const cids = ctx.bootSet?.pluginCids;
  if (!handle || !resolve || !cids) return undefined;

  const slug = ctx.recipe.wikiSlug;
  const wanted = ctx.recipe.floorPlugins ?? [];
  const floorNow = (): string | null => floorMountOf(handle.doc(), slug) ?? genesisFloorCidOf(handle.doc());
  const standing = floorNow();

  /** A floor's offering as pairs, verified (signature, fold, every blob re-hashed), beside its canon (the record indexes it
   *  names, as one comparable word), or null where this shore reaches it short. */
  const offeredBy = async (floor: string): Promise<{ readonly pairs: PluginPair[]; readonly canon: string } | null> => {
    try {
      const bytes = await resolve(floor);
      if (!bytes || sha256HexBytesSync(bytes) !== floor) return null;
      const opened = readFloorManifest(bytes);
      if ("refusal" in opened) return null;
      const offered = await resolveFloorOffering(opened.manifest, resolve, { required: [] });
      if ("refusal" in offered) return null;
      const records = opened.manifest.records;
      return {
        pairs: offered.offering.blobs.map((b) => ({ id: b.id, sha256: b.sha256, ...(b.version ? { version: b.version } : {}), ...(b.kind === "recipe-plugin" ? { optional: true } : {}) })),
        canon: Object.keys(records).sort().map((slug) => `${slug}=${records[slug]}`).join(" "),
      };
    } catch { return null; }
  };

  // One guard per alert title: the mark it last raised. It advances SYNCHRONOUSLY (repeat change events coalesce to one put)
  // and rolls back on a failed write while it still names that mark, so the next change retries; the failure surfaces LOUD.
  const raised = new Map<string, string>();
  // Answers whether the record landed. `alert` false rests a plain record, untagged, that some other alert lists.
  const raise = (title: string, mark: string, kind: string, text: string, fields: Record<string, string>, alert = true): Promise<boolean> => {
    if (raised.get(title) === mark) return Promise.resolve(false);
    const prev = raised.get(title);
    raised.set(title, mark);
    const origin: ChangeOrigin = { kind: "lares-verb", requestId: `plugin-watch-${kind}-${fields["plugin-id"] ?? "floor"}-${mark}` };
    return ctx.composite.put(
      { tiddler: { title, text, ...(alert ? { tags: TW5_ALERT_TAG, "alert-kind": kind } : {}), ...fields } },
      origin,
      { bag: wikiSlotUri(slug, "temp") },
    ).then(() => true, (err: unknown) => {
      if (raised.get(title) === mark) { if (prev === undefined) raised.delete(title); else raised.set(title, prev); }
      console.warn(`[plugin-watch] FAILED to write the ${kind} ${alert ? "alert" : "record"} for ${fields["plugin-id"] ?? title}; rolled back — will retry on the next floor-doc change: ${String(err)}`);
      return false;
    });
  };

  let stopped = false;
  let mounted: PluginPair[] | null = null;
  /** The standing floor's canon word; null where no floor stands or this shore reaches it short (a move then reads as canon's). */
  let standingCanon: string | null = null;

  const boot = async (): Promise<void> => {
    const record = recordPluginPairs(handle.doc());
    const offered = standing ? await offeredBy(standing) : null;
    if (stopped) return;
    standingCanon = offered?.canon ?? null;
    mounted = mountedPluginsOf(cids, offered?.pairs ?? [], record);
    for (const left of pluginsLeft({ mounted, wanted, record })) {
      // SPOKEN ONCE PER PLUGIN PER FLOOR: a mark that stands means this floor already said it; the alert stays wherever a
      // person left it, deleted or read.
      const said = pluginLeftMarkTitle(standing, left.id);
      if (await ctx.composite.get(said).catch(() => null)) continue;
      if (stopped) return;
      void raise(pluginLeftAlertTitle(standing, left.id), "left", "plugin-left", pluginLeftWords(left), { "plugin-id": left.id, "named-by": left.namedBy, ...(standing ? { floor: standing } : {}) })
        .then((landed) => landed
          ? ctx.composite.put({ tiddler: { title: said, text: "", "plugin-id": left.id, ...(standing ? { floor: standing } : {}) } }, { kind: "lares-verb", requestId: `plugin-watch-left-said-${left.id}-${standing ?? NO_FLOOR}` })
          : undefined)
        // A wiki with no layer to rest the mark in says the alert again at its next boot.
        .catch((err: unknown) => console.warn(`[plugin-watch] the plugin-left mark for ${left.id} did not rest; the alert returns at the next boot: ${String(err)}`));
    }
  };

  const step = async (): Promise<void> => {
    if (stopped || mounted === null) return;
    const next = floorNow();
    // The entry names the floor this island booted on: nothing waits, and a later move alerts afresh.
    if (next === null || next === standing) { for (const title of [...raised.keys()]) if (title.startsWith(PLUGIN_WAITING_ALERT_PREFIX)) raised.delete(title); return; }
    const offered = await offeredBy(next);
    if (stopped || offered === null) return;
    const waiting = pluginsWaiting({ mounted, offered: offered.pairs, wanted });
    // THE CANON MOVES TOO: the canon offer's one alert speaks, and this watch hands it the plugins that change.
    if (offered.canon !== standingCanon) {
      if (waiting.length === 0) return;
      void raise(`${PLUGINS_RIDING_CANON_PREFIX}${next}`, waiting.map((w) => `${w.id}=${w.sha256 ?? "leaves"}`).join(" "), "plugins-riding-canon",
        waiting.map((w) => `* ${pluginWaitingWords(w)}`).join("\n"),
        { "waiting-floor": next, list: waiting.map((w) => (/\s/.test(w.id) ? `[[${w.id}]]` : w.id)).join(" ") }, false);
      return;
    }
    for (const w of waiting) {
      void raise(`${PLUGIN_WAITING_ALERT_PREFIX}${w.id}`, w.sha256 ?? "leaves", "plugin-waiting", pluginWaitingWords(w), {
        "plugin-id": w.id, "waiting-floor": next,
        ...(w.sha256 ? { "waiting-sha256": w.sha256 } : {}), ...(w.was ? { "mounted-sha256": w.was } : {}),
      });
    }
  };

  // Reads run one at a time, each against the entry as it reads then: the boot reading first, then one step per change.
  let turn: Promise<void> = boot().then(step);
  const onChange = (): void => { turn = turn.then(step, step); };
  handle.on("change", onChange);
  return () => { stopped = true; handle.off("change", onChange); };
}

import { standRefusedWords, type RefusedWrite } from "./refused-words.js";
import { TW5Engine } from "./tw5-vm.js";
import { MIRROR_TOKEN } from "./glass-token.js";
import { glassLocalTitle, makeGlassPortAdaptor, shownFields } from "./glass-port-adaptor.js";
import type { GlassPortOptions } from "./glass-port-adaptor.js";
import type { PortWireRecord } from "@lararium/mesh/record-port";
import type { GlassDoor } from "./glass-root.js";
import { mountGlassCamera } from "./glass-camera.js";
import { openDefaultStory } from "./default-story.js";
import { tendOrphanAlerts } from "./place-meme.js";
import { bootSetModuleTitles, bootSetOwns, bootSetTitles } from "./boot-census.js";
import { naluFieldsOf } from "./nalu-form.js";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { CallPlan } from "./modules/call.js";

export interface MirrorSeams {
  bootEngine?: () => void | Promise<void>; paint?: () => void;
  /** Runs on each record an adaptor of this mirror lands; the listener stands before the port's first message can arrive. */
  landed?: (change: { title: string }) => void;
  /** Runs when the island refuses a write the mirror sent: the person's edit did not stand. */
  refused?: (result: RefusedWrite) => void;
  /**
   * THE STOCK-BOOT WITNESS SEAM (`stock-boot-witness.page.test.ts`): `disabled` replaces the page boot's disabled startup set (an
   * empty one runs every stock startup over the page's own document), and `onInstance` hands the engine over before its boot runs,
   * so a witness can count what each startup touches. A caller that passes it defers the paint and never calls it: the core's own
   * `render` startup paints the page, and no camera mounts.
   */
  stockBoot?: { disabled: readonly string[]; onInstance?: (tw: unknown) => void };
}
type Adaptor = ReturnType<typeof makeGlassPortAdaptor>;
const nameOf = (error: unknown): string => error instanceof Error ? error.name : "Error";

/** A plugin or loose module that would stand a syncer in the engine: the mirror takes its truth from the port alone. */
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
 * THE BOOT SET'S CENSUS. The mirror boots its boot set the way TiddlyWiki boots any store: every plugin unpacks and every module
 * it packs defines. One kind refuses: a plugin carrying a `syncadaptor` or `saver` shadow, or a loose module of either type
 * (`plugin-syncadaptor`, `module-syncadaptor`). The mirror is fed by the port alone, and a syncer standing in the engine fails the
 * mount (`syncer-stood`): that guards the house's own sync architecture.
 */
export function censusPreloads(preloads: Record<string, unknown>[]) {
  const refused: { title: string; kind: string }[] = [];
  const accepted = preloads.filter(preload => {
    if (!standsSyncer(preload)) return true;
    refused.push({ title: String(preload.title ?? ""), kind: preload["plugin-type"] === undefined ? "module-syncadaptor" : "plugin-syncadaptor" });
    return false;
  });
  return { accepted, refused };
}

/**
 * THE RECORD CENSUS: which of the wiki's own records the mirror's engine boots with. The whole handoff lands before the engine
 * stands, so a record reaches `$tw.preloadTiddlers` and TW5 unpacks a person's plugin, defines a module, runs a startup action,
 * and lays a theme, palette or language at boot, the way it boots a store a server handed it. A record boots with the engine
 * unless one of these holds it back:
 *
 *   boot-set-shadow     its title names a tiddler of the verified boot set (the core, the house plugin, a stock theme): the boot
 *                       set carries it already, and a record never replaces bytes the vessel named by CID.
 *   (module's namesake) a record that shares its title with a module the boot set packs, or sits under `$:/core/modules/` or
 *                       `$:/boot/`: held with no alert, so the engine's own module stays defined.
 *   plugin-syncadaptor  a plugin carrying a `syncadaptor` or `saver` shadow, or a loose module of either type: the mirror takes
 *   module-syncadaptor  its truth from the port alone.
 *   (unreadable)        a plugin whose body the port left out (a skinny open) or whose packed text will not parse: no engine
 *                       boots bytes it never received.
 *
 * A held record still LANDS, after boot, as an ordinary record: the person sees it, edits it, deletes it.
 */
export function censusRecords(records: readonly PortWireRecord[], bootTitles: ReadonlySet<string>, localFilter: readonly string[] = [],
  bootModules: ReadonlySet<string> = new Set()) {
  const preloaded: PortWireRecord[] = [];
  const held: PortWireRecord[] = [];
  const refused: { title: string; kind: string }[] = [];
  for (const record of records) {
    if (record.deleted || glassLocalTitle(record.title, localFilter)) continue;
    const fields = record.fields;
    const hold = (kind: string): void => { held.push(record); refused.push({ title: record.title, kind }); };
    if (bootTitles.has(record.title)) { hold("boot-set-shadow"); continue; }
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
    const shadows = record.omitted?.includes("text") ? null : shadowsOf(fields["text"]);
    if (shadows === null) { held.push(record); continue; }
    if (shadows.some(value => SYNCER_TYPES.includes(String(value["module-type"])))) hold("plugin-syncadaptor");
    else preloaded.push(record);
  }
  return { preloaded, held, refused };
}
// The boot set's titles and modules live in the census's one home (`boot-census.ts`), which the island's wave zero reads too.
export { bootSetModuleTitles, bootSetTitles } from "./boot-census.js";

/**
 * The one door through which a main-thread engine boots: engine, port adaptor and camera open together and close
 * in reverse. The caller holds the D2 port binding and passes it as the transport; the mirror reads and writes
 * through that port alone. `deferPaint` leaves the camera unmounted until `paint()` runs, so a caller can
 * wait for the port's first snapshot before it paints.
 */
export async function openMirror(options: Omit<GlassPortOptions, "wiki" | "Tiddler" | "adopt" | "inheritTags" | "inheritDeferred" | "opened"> & {
  inputs: { coreBytes: Uint8Array; coreCid: string; preloadedTiddlers: Record<string, unknown>[] };
  shadowRoot: ShadowRoot;
  deferPaint?: boolean;
  /** The first whole snapshot the boot's handoff read off the already-open port: the engine boots with these records. */
  opened?: { records: readonly PortWireRecord[] };
  /** The surface's host doors; the camera lends them to the engine's root. */
  door?: GlassDoor;
}, seams: MirrorSeams = {}) {
  const engine = new TW5Engine();
  let adaptor: Adaptor | undefined;
  let camera: ReturnType<typeof mountGlassCamera> | undefined;
  let closed = false;
  let refusedWords: ReturnType<typeof standRefusedWords> | undefined;
  let wikiCensus: ReturnType<typeof censusRecords> | null = null;
  // The titles the port landed since the camera last refreshed: a refresh that carries one is a repaint the person never asked for, and it keeps their focus.
  const landedSince = new Set<string>();
  // THE ORPHAN FLAG, THE BROWSER'S HALF (wiki-surface-scout #/meme-aware-actions). A slot record whose root
  // reads absent lands here as the plain tiddler it stands as, and this device raises its own flag from its
  // own view: `$:/temp/lares/alert/meme-orphan/<root>`, by the predicate the node projector reads
  // (`orphanFamilies`). The flag lives in `$:/temp`, crosses no port, and re-derives at each boot and after
  // each landing. One pass answers a whole batch of landings: the pass waits a microtask, never a clock.
  let orphanPass = false;
  const tendOrphans = (): void => {
    if (orphanPass || closed) return;
    orphanPass = true;
    queueMicrotask(() => {
      orphanPass = false;
      if (closed) return;
      try { tendOrphanAlerts(engine.$tw.wiki as never); }
      catch (error) { console.warn(`[glass-mirror] the orphan flags could not re-derive (${nameOf(error)}); the next landing reads them again`); }
    });
  };
  const noteLanding = (change: { title: string }): void => { landedSince.add(change.title); tendOrphans(); };
  const keepsFocus = (changes: Record<string, unknown>): boolean => {
    const landing = Object.keys(changes).some(title => landedSince.has(title));
    landedSince.clear();
    return landing;
  };
  const unmount = () => {
    if (closed) return;
    closed = true;
    camera?.unmount(); refusedWords?.stop(); adaptor?.close(); engine.dispose(); engine.releaseGlass();
  };
  const paint = () => {
    // A stock boot painted the page already: the core's own `render` startup owns the document, and no camera mounts over it.
    if (camera || closed || seams.stockBoot) return;
    try { seams.paint?.(); camera = mountGlassCamera({ tw: engine.$tw, shadowRoot: options.shadowRoot, keepsFocus, ...(options.door ? { door: options.door } : {}) }); }
    catch (error) { options.shadowRoot.replaceChildren(); throw new Error(`mirror-paint-threw:${nameOf(error)}`); }
  };
  try {
    try {
      await seams.bootEngine?.();
      const census = censusPreloads(options.inputs.preloadedTiddlers);
      wikiCensus = options.opened ? censusRecords(options.opened.records, bootSetTitles(census.accepted), options.localFilter, bootSetModuleTitles(census.accepted)) : null;
      // THE STORE A SERVER HANDS A BROWSER: the verified boot set, then the wiki's own records, all in `$tw.preloadTiddlers`
      // before TW5 unpacks a plugin or defines a module.
      // THE NALU FORM, as the island's wave zero hands its seed to `bootTw5`: one boot shape, census -> form -> preloads. A port
      // record names no envelope bag (its fields already carry the node's own `$origin-bag`), so the form stamps none.
      const wikiPreloads: Record<string, unknown>[] = (wikiCensus?.preloaded ?? []).map(record => naluFieldsOf({ title: record.title, record: { tiddler: shownFields(record.fields, record.omitted) } }));
      const store = [...census.accepted, ...wikiPreloads];
      await engine.boot({ bytes: options.inputs.coreBytes, sha256: options.inputs.coreCid }, store, MIRROR_TOKEN,
        seams.stockBoot ? { pageDisabledStartups: seams.stockBoot.disabled, ...(seams.stockBoot.onInstance ? { onInstance: seams.stockBoot.onInstance } : {}) } : undefined);
      const tw = engine.$tw;
      census.refused.push(...(wikiCensus?.refused ?? []));
      for (const refusal of census.refused) tw.wiki.addTiddler(new tw.Tiddler({ title: `$:/temp/lares/alert/refused/${refusal.kind}/${refusal.title}`, text: `Plugin refused: ${refusal.title}`, tags: ["$:/tags/Alert"] }));
      if (census.refused.length) options.shadowRoot.host.setAttribute("data-lar-refused-plugins", String(census.refused.length));
      const runtime = tw as unknown as { syncer?: unknown; syncadaptor?: unknown };
      if (runtime.syncer !== undefined || runtime.syncadaptor !== undefined) throw new Error("syncer-stood");
    } catch (error) { if (error instanceof Error && error.message === "syncer-stood") throw error; throw new Error(`mirror-engine-refused:${nameOf(error)}`); }
    const tw = engine.$tw;
    const { opened: _opened, door: _door, ...portOptions } = options;
    // THE ENGINE'S CREST DOOR: the house plugin's applier stands in the mirror's engine too, so every port landing crosses it.
    const engineLares = (tw as unknown as { lares?: { applyNaluCrest?: GlassPortOptions["crest"] } }).lares;
    const crest: GlassPortOptions["crest"] = typeof engineLares?.applyNaluCrest === "function" ? engineLares.applyNaluCrest.bind(engineLares) : undefined;
    adaptor = makeGlassPortAdaptor({ ...portOptions, wiki: tw.wiki, Tiddler: tw.Tiddler, ...(crest ? { crest } : {}),
      ...(wikiCensus ? { opened: { preloaded: wikiCensus.preloaded, held: wikiCensus.held } } : {}) });
    adaptor.onLanded(noteLanding);
    if (seams.landed) adaptor.onLanded(seams.landed);
    refusedWords = standRefusedWords(tw as never);
    adaptor.onRefused(refusedWords.keep);
    if (seams.refused) adaptor.onRefused(seams.refused);
    // THE GLASS SEATS ITS CALL DOOR (comms-ux 12): `$tw.lares.call` plans over the glass's own wiki and dispatches the bound plan
    // through the record port's `call` ask, so the island runs it under the port's face gate and lent cap, as the CLI's call runs.
    // The door reads the CURRENT adaptor, so a reopened port carries the next call; a refusal throws the island's code.
    const lares = ((tw as unknown as { lares?: Record<string, unknown> }).lares ??= {});
    // THE WORD THIS GLASS STANDS UNDER: an address that names it opens here (`lar-navigate`), one that names another wiki opens nothing here.
    lares["here"] = options.wikiUri;
    lares["callDoor"] = async (plan: CallPlan): Promise<Record<string, unknown>> => {
      // The words as spoken cross, never what the bind filled: the wiki a card binds inside reads there as a word nobody may speak.
      const reply = await adaptor!.call(plan.address, plan.said ?? plan.params);
      if (reply.status === "refused") {
        throw Object.assign(new VerbRefusal(reply.reason, reply.detail ?? `the island's door refused the call: ${reply.reason}`), reply.cure === undefined ? {} : { cure: reply.cure });
      }
      return reply.answer;
    };
    // The boot's own records already stand: the flags re-derive from them before any landing.
    tendOrphans();
    if (!options.deferPaint) paint();
    return {
      tw, get adaptor() { return adaptor!; }, paint, unmount,
      /** Open the wiki's default story; the caller runs it once the port's first whole snapshot has landed, never inside engine boot. */
      openStory: () => (seams.stockBoot && !seams.stockBoot.disabled.includes("story") ? null : openDefaultStory(tw as never)),
      /** Close the port and open a fresh one on the same engine; unsettled writes resend under their txId. */
      reopen(next: { transport: GlassPortOptions["transport"]; portId: string; width: GlassPortOptions["width"] }) {
        const adopt = adaptor!.pendingWrites();
        const inheritTags = adaptor!.tagImages();
        const inheritDeferred = adaptor!.deferredTitles();
        const inheritLanded = adaptor!.landedTitles();
        const inheritUnkept = adaptor!.unkeptDrafts();
        adaptor!.close();
        adaptor = makeGlassPortAdaptor({ ...portOptions, ...next, wiki: tw.wiki, Tiddler: tw.Tiddler, ...(crest ? { crest } : {}), adopt, inheritTags, inheritDeferred, inheritLanded, inheritUnkept });
        adaptor.onLanded(noteLanding);
        if (seams.landed) adaptor.onLanded(seams.landed);
        if (refusedWords) adaptor.onRefused(refusedWords.keep);
        if (seams.refused) adaptor.onRefused(seams.refused);
        return adaptor;
      },
    };
  } catch (error) { unmount(); throw error; }
}

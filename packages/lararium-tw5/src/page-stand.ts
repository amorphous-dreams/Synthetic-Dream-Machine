/**
 * page-stand — ONE stock TiddlyWiki engine over the page's own document, fed by a record port.
 *
 * The engine boots the way TiddlyWiki boots a store a server handed it: the verified boot set and the wiki's own records ride
 * `$tw.preloadTiddlers`, and EVERY stock startup runs (`story`, `rootwidget`, `render`, `favicon`, `windows`, `password`), so the
 * core's own `render` paints `document.body`, removes each `tc-remove-when-wiki-loaded` element, and the stock story opens
 * `$:/DefaultTiddlers`. No camera, no shadow root, no second paint.
 *
 * WHAT THE HOUSE ADDS, and only this: the record port adaptor (`glass-port-adaptor.ts`) carries every change of the store to the
 * vessel and lands the vessel's records, and `$tw.lares` seats `here` (the word this engine's wiki answers to) and `callDoor`
 * (a bound call crosses the port's `call` ask, so the island runs it under the port's face gate).
 *
 * LATER LAYERS ADD HERE WITHOUT REWORK. The engine's store may hold more than one wiki's records: a second port takes its own
 * adaptor over the same `tw.wiki` with `owns` and `titles` (`GlassPortOptions`), which `addPort` does. A per-tree store, a
 * shadow bundle and a kāpae act all work on `tw` as it stands here.
 */
import { seatLayerAnswers } from "./bag-of.js";
import { standRefusedWords } from "./refused-words.js";
import { TW5Engine } from "./tw5-vm.js";
import { MIRROR_TOKEN } from "./glass-token.js";
import { makeGlassPortAdaptor } from "./glass-port-adaptor.js";
import type { GlassPortOptions } from "./glass-port-adaptor.js";
import type { GlassBootInputs } from "./glass-handoff.js";
import type { PortWireRecord } from "@lararium/mesh/record-port";
import { bootSetModuleTitles, bootSetPlainTitles, bootSetTitles } from "./boot-census.js";
import { censusAlerts, censusPreloads, censusRecords } from "./port-census.js";
import { naluFieldsOf } from "./nalu-form.js";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { CallPlan } from "./modules/call.js";

type Adaptor = ReturnType<typeof makeGlassPortAdaptor>;
type PortOptions = Omit<GlassPortOptions, "wiki" | "Tiddler" | "opened" | "crest">;

export interface StockPageOptions {
  /** The verified boot set: the engine blob and the plugins the vessel named by CID. */
  inputs: GlassBootInputs;
  /** The page's first port: the wiki this engine stands as. */
  port: PortOptions;
  /** The first whole snapshot that port's handoff already read: the engine boots with these records. */
  opened: { records: readonly PortWireRecord[] };
  /**
   * What the PAGE adds to its wiki, as preload tiddlers beside the boot set: its own plugin. The caller keeps their titles off the port (`port.localFilter`), since no island holds them.
   */
  pageWiki?: readonly Record<string, unknown>[];
}

/** The core's page paint: the startup that renders the page template into the document's body and removes the splash. */
const STOCK_RENDER = "$:/core/modules/startup/render.js";

/** Stand the page: boot the stock engine over the document from the handoff, then seat the port adaptor and the house doors. */
export async function standStockPage(options: StockPageOptions) {
  const engine = new TW5Engine();
  const adaptors: Adaptor[] = [];
  const stops: Array<() => void> = [];
  let closed = false;
  const close = (): void => {
    if (closed) return;
    closed = true;
    for (const stop of stops) stop();
    for (const adaptor of adaptors) adaptor.close();
    engine.dispose(); engine.releaseGlass();
  };
  try {
    const census = censusPreloads(options.inputs.preloadedTiddlers);
    const wikiCensus = censusRecords(options.opened.records, bootSetTitles(census.accepted), options.port.localFilter, bootSetModuleTitles(census.accepted), bootSetPlainTitles(census.accepted));
    // THE NALU FORM, as the island's wave zero hands its seed to its own boot: census -> form -> preloads.
    const wikiPreloads: Record<string, unknown>[] = wikiCensus.preloaded.map(record => naluFieldsOf({ title: record.title, record: { tiddler: record.fields } }));
    // EVERY STOCK STARTUP RUNS: the page boot env disables none (`makePageBootEnv`), and the page takes the core's own `render`.
    // The house's boot set still carries an empty stand-in over that module (`lararium-boot-shadows`, written for a camera that
    // mounted the root widget itself); a worker island never runs a browser startup, so the stand-in serves no engine, and the
    // page leaves it out of its boot store.
    const bootSet = census.accepted.filter(record => record["title"] !== STOCK_RENDER);
    // The wiki's records ride after the boot set: TiddlyWiki adds preloads in order, so a person's plain setting wins over the stock one.
    await engine.boot({ bytes: options.inputs.coreBytes, sha256: options.inputs.coreCid }, [...bootSet, ...(options.pageWiki ?? []), ...wikiPreloads], MIRROR_TOKEN);
    const tw = engine.$tw;
    for (const alert of censusAlerts([...census.refused, ...wikiCensus.refused])) tw.wiki.addTiddler(new tw.Tiddler(alert));
    const runtime = tw as unknown as { syncer?: unknown; syncadaptor?: unknown };
    if (runtime.syncer !== undefined || runtime.syncadaptor !== undefined) throw new Error("syncer-stood");
    // THE ENGINE'S CREST DOOR: the house plugin's applier stands in this engine, so every port landing crosses it.
    const engineLares = (tw as unknown as { lares?: { applyNaluCrest?: GlassPortOptions["crest"] } }).lares;
    const crest: GlassPortOptions["crest"] = typeof engineLares?.applyNaluCrest === "function" ? engineLares.applyNaluCrest.bind(engineLares) : undefined;
    // A WRITE THE ISLAND REFUSES KEEPS ITS WORDS: the refused-words keeper holds the person's text where the store let it go.
    const refusedWords = standRefusedWords(tw as never);
    stops.push(() => refusedWords.stop());
    const seat = (port: PortOptions, opened?: GlassPortOptions["opened"]): Adaptor => {
      const adaptor = makeGlassPortAdaptor({ ...port, wiki: tw.wiki, Tiddler: tw.Tiddler, ...(crest ? { crest } : {}), ...(opened ? { opened } : {}) });
      adaptor.onRefused(refusedWords.keep);
      adaptors.push(adaptor);
      return adaptor;
    };
    const first = seat(options.port, { preloaded: wikiCensus.preloaded, held: wikiCensus.held, ...(options.inputs.at ? { at: options.inputs.at } : {}) });
    // The page's own store answers for the canon marks its first port heard (a page that stands in the herm); they rest beside its records.
    seatLayerAnswers(tw.wiki, first);
    (tw.wiki as unknown as { canonHidden?: (title: string) => string[] }).canonHidden = first.canonHidden;
    const lares = ((tw as unknown as { lares?: Record<string, unknown> }).lares ??= {});
    // THE WORD THIS ENGINE STANDS UNDER: an address that names it opens here, one that names another wiki opens nothing here.
    lares["here"] = options.port.wikiUri;
    // THE CALL DOOR: `$tw.lares.call` plans over this engine's wiki and sends the bound plan through the port's `call` ask. The
    // words as spoken cross, never what the bind filled; a refusal throws the island's own code.
    lares["callDoor"] = async (plan: CallPlan): Promise<Record<string, unknown>> => {
      const reply = await first.call(plan.address, plan.said ?? plan.params);
      if (reply.status === "refused") {
        throw Object.assign(new VerbRefusal(reply.reason, reply.detail ?? `the island's door refused the call: ${reply.reason}`), reply.cure === undefined ? {} : { cure: reply.cure });
      }
      return reply.answer;
    };
    // WHAT STANDS ONLY IN THIS PAGE: every title the adaptor still owes the house (a write in flight, an edit deferred behind
    // one, a write waiting to go again after a reset, a waiting hide) and every draft that holds the words of a refused write.
    const unkept = (): string[] => [...new Set(adaptors.flatMap(adaptor => [...adaptor.waitingTitles(), ...adaptor.unkeptDrafts()]))];
    // TIDDLYWIKI'S OWN DIRTY STATE SAYS IT. With no syncer, the core's saver handler holds the page's dirty state: its
    // `isDirty()` feeds the `tc-dirty` class on the body (the core's dirty indicator reads that class) and the core's own unload
    // task, which warns with TiddlyWiki's "unsaved changes" words. The page's own plugin blanks the saver's filter, so the core counts
    // nothing; here `isDirty` answers from what this page still owes the house, and the handler repaints the class at every
    // store change (its own listener) and at every port message (an acknowledgement changes no tiddler). No second unload
    // task stands beside the core's.
    const saver = (tw as unknown as { saverHandler?: { isDirty(): boolean; updateDirtyStatus(): void } }).saverHandler;
    if (saver) {
      saver.isDirty = () => !closed && unkept().length > 0;
      const repaint = (): void => { if (!closed) saver.updateDirtyStatus(); };
      // After the adaptor's own listener on the same message ran: it seated first, so it hears each message first.
      stops.push(options.port.transport.onMessage(() => repaint()));
      // The core's saver handler seated its change listener at boot, before the adaptor seated its own, so on a change it
      // repaints before the adaptor has counted the write. This listener seats after the adaptor's and repaints again, once
      // now and once after the adaptor's own microtasks ran.
      const onChange = (): void => { repaint(); queueMicrotask(repaint); };
      tw.wiki.addEventListener("change", onChange);
      stops.push(() => tw.wiki.removeEventListener("change", onChange));
      repaint();
    }
    // THE PAGE'S WORD TO THE PERSON rides the core's alert tiddlers: one title per subject, so a repeat replaces its last.
    const alert = (subject: string, text: string): void => {
      tw.wiki.addTiddler(new tw.Tiddler({ title: `$:/temp/lares/alert/page/${subject}`, text, tags: ["$:/tags/Alert"], component: "lararium", modified: new Date() }));
    };
    const settle = (subject: string): void => { tw.wiki.deleteTiddler(`$:/temp/lares/alert/page/${subject}`); };
    return {
      tw,
      /** The titles whose latest change no island has acknowledged yet. */
      unkept,
      /** Raise, replace or clear one of the page's alerts (the core's `$:/tags/Alert` rail shows them). */
      alert, settle,
      /** The first port's adaptor: the wiki this engine stands as. */
      adaptor: first,
      /** Seat another port over the same store; its `owns` and `titles` keep each wiki's records to its own port. */
      addPort: (port: PortOptions): Adaptor => seat(port),
      close,
    };
  } catch (error) { close(); throw error; }
}

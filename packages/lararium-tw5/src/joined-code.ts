/**
 * A LAYER THAT JOINS AFTER BOOT RUNS ITS CODE AS IT JOINS (lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage#/promote: every wiki
 * but the herm runs code natively). TW5 defines modules and runs startup work once, over the records its boot store holds; a
 * daemon-face wiki adds its face canon (`bags/daemon-<F>`) and its working layer after its engine boots, so without this road a
 * module there never defines and a StartupAction there never runs. The shore hands each join's code records here once they land,
 * and they take TW5's own late road, in boot's order:
 *
 *   1. a plugin bundle registers and unpacks (`readPluginInfo` · `registerPluginTiddlers` · `unpackPluginTiddlers`);
 *   2. each module the join brings (its own tiddler, or a constituent of a joined plugin) defines, unless TW5 already defined that
 *      title (a defined module stays as boot left it, as TW5's own `defineTiddlerModules` keeps it);
 *   3. each `$:/tags/StartupAction` the join brings runs, as the core `startup` module runs them;
 *   4. each startup module the join defined joins `$tw.boot.remainingStartupModules`, and TW5's own task walk
 *      (`executeNextStartupTask`) runs it, its `after`/`before` read against the tasks boot already ran.
 *
 * The herm, the one warded wiki, never takes this road: its code waits on a hand's promotion and boots in the promoted set.
 */

import type { TW5Wiki } from "./types/tiddlywiki.js";

const STARTUP_ACTION_TAG = "$:/tags/StartupAction";

interface TwTiddler { readonly fields: Record<string, unknown>; hasField(name: string): boolean }
interface StartupTask { readonly name?: string; readonly startup?: unknown }
/** The narrow face of a booted `$tw` this road reads. */
export interface JoinedCodeTw {
  readonly wiki: {
    getTiddler(title: string): TwTiddler | undefined;
    getTiddlerText(title: string): string | undefined;
    readPluginInfo(titles: string[]): unknown;
    registerPluginTiddlers(type: string | null, titles: string[]): string[];
    unpackPluginTiddlers(): void;
    getPluginInfo: TW5Wiki["getPluginInfo"];
  };
  readonly modules: {
    readonly titles: Record<string, unknown>;
    define(title: string, type: string, text: unknown): void;
    execute(title: string): StartupTask;
  };
  readonly utils: { parseJSONSafe(text: string): unknown; parseFields(text: string): unknown };
  readonly boot: {
    remainingStartupModules?: StartupTask[];
    executedStartupModules?: Record<string, boolean>;
    executeNextStartupTask?(callback?: () => void): boolean;
  };
  readonly rootWidget: { invokeActionString(actions: string, widget: unknown, event: unknown, variables: Record<string, string>): void };
}

/** What one join's code did: the modules it defined, the StartupActions it ran, the startup modules it handed TW5's task walk. */
export interface JoinedCodeRun {
  readonly defined: string[];
  readonly actions: string[];
  readonly started: string[];
}

const textOf = (t: TwTiddler): string => String(t.fields["text"] ?? "");
const tagsOf = (t: TwTiddler): readonly string[] => { const tags = t.fields["tags"]; return Array.isArray(tags) ? tags.map(String) : []; };

/** Run the code `titles` brought into the wiki as their layer joined (each title already landed). */
export function runJoinedCode(tw: JoinedCodeTw, titles: Iterable<string>): JoinedCodeRun {
  const run: JoinedCodeRun = { defined: [], actions: [], started: [] };
  const landed = [...new Set(titles)].map((title) => ({ title, tiddler: tw.wiki.getTiddler(title) }))
    .filter((e): e is { title: string; tiddler: TwTiddler } => e.tiddler !== undefined && !e.tiddler.hasField("draft.of"));

  // 1. PLUGINS register and unpack; their constituents join the module candidates.
  const plugins = landed.filter(({ tiddler }) => tiddler.fields["type"] === "application/json" && tiddler.hasField("plugin-type")).map((e) => e.title);
  const candidates = landed.map((e) => e.title);
  if (plugins.length > 0) {
    tw.wiki.readPluginInfo(plugins);
    tw.wiki.registerPluginTiddlers(null, plugins);
    tw.wiki.unpackPluginTiddlers();
    for (const plugin of plugins) candidates.push(...Object.keys(tw.wiki.getPluginInfo(plugin)?.tiddlers ?? {}));
  }

  // 2. MODULES define, a title TW5 already defined left as boot left it.
  const startups: string[] = [];
  for (const title of new Set(candidates)) {
    const tiddler = tw.wiki.getTiddler(title);
    if (!tiddler || !tiddler.hasField("module-type") || tiddler.hasField("draft.of")) continue;
    if (Object.prototype.hasOwnProperty.call(tw.modules.titles, title)) continue;
    const type = String(tiddler.fields["module-type"]);
    const body = tiddler.fields["type"] === "application/javascript" ? textOf(tiddler)
      : tiddler.fields["type"] === "application/json" ? tw.utils.parseJSONSafe(textOf(tiddler))
      : tiddler.fields["type"] === "application/x-tiddler-dictionary" ? tw.utils.parseFields(textOf(tiddler))
      : undefined;
    if (body === undefined) continue;
    try {
      tw.modules.define(title, type, body);
      run.defined.push(title);
      if (type === "startup") startups.push(title);
    } catch (error) {
      console.warn(`[joined-code] ${title} did not define: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  // 3. STARTUP ACTIONS the join brought run, as the core `startup` module runs them at boot.
  for (const { title, tiddler } of landed) {
    if (!tagsOf(tiddler).includes(STARTUP_ACTION_TAG)) continue;
    tw.rootWidget.invokeActionString(tw.wiki.getTiddlerText(title) ?? "", tw.rootWidget, undefined, {});
    run.actions.push(title);
  }

  // 4. STARTUP MODULES join TW5's own task walk.
  const boot = tw.boot;
  if (startups.length > 0 && boot.remainingStartupModules && boot.executeNextStartupTask) {
    for (const title of startups) {
      let task: StartupTask;
      try { task = tw.modules.execute(title); }
      catch (error) { console.warn(`[joined-code] ${title} did not load: ${error instanceof Error ? error.message : String(error)}`); continue; }
      if (typeof task.startup !== "function" || (task.name && boot.executedStartupModules?.[task.name])) continue;
      boot.remainingStartupModules.push(task);
      run.started.push(title);
    }
    if (run.started.length > 0) {
      try { boot.executeNextStartupTask(); }
      catch (error) { console.warn(`[joined-code] a joined startup module threw: ${error instanceof Error ? error.message : String(error)}`); }
    }
  }
  return run;
}

/**
 * wait-glass — THE WAIT BOARDS AS TIDDLERS in the mirror's own engine (lar:///waits.stand-on-one-board): every wait a person may
 * end stands as `$:/temp/lares/waits/<wait>` (fields `wait`, `waits-on`, `blocker`, `ends`, `console`), written and cleared as
 * the boards move, and the lararium plugin's wait board lists them in the glass pane beside the alerts
 * (`lar:///ha.ka.ba/lararium/tw5/ui/wait-board`). A `$:/temp/` title never crosses the port, so a wait stays in this tab.
 *
 * ONE ACT, TWO HANDS. Each listed wait carries a button whose action writes the glass's own verb tiddler
 * (`lar:///lararium.local.vm/glass/verb/vessel-end`, `verb`, `lares-dispatch`, `arg-wait`); the reaction router fires it as a
 * `tm-verse-event`, and the mount answers it through the console door's own `vessel end <wait>`, the same call a person types.
 * The end's named outcome (or its refusal) lands as `$:/temp/lares/alert/wait-ended/<wait>`, and the wait's tiddler leaves
 * once its board clears it. The glass's verb plane stays in the tab too (`glass-port-adaptor.ts`): the island never hears it.
 */
import { waitWords, type StandingWait } from "@lararium/mesh/nalu";
import { volatileVmUri } from "@lararium/mesh/lar-uris";
import type { ConsoleResult } from "./console-verbs.js";

export const WAIT_TIDDLER_PREFIX = "$:/temp/lares/waits/";
export const WAIT_ENDED_PREFIX = "$:/temp/lares/alert/wait-ended/";
/** The verb the wait board's button dispatches, and the glass verb tiddler its action writes. */
export const WAIT_END_VERB = "vessel-end";
export const WAIT_END_TITLE = volatileVmUri(`glass/verb/${WAIT_END_VERB}`);

/** The console call that ends a wait, as a person types it. */
export const waitEndCall = (wait: string): string =>
  `lares(${["vessel", "end", ...waitWords(wait)].map((word) => JSON.stringify(word)).join(", ")})`;

/** One standing wait as its tiddler's fields. */
export function waitTiddlerFields(w: StandingWait): Record<string, string> {
  return { title: WAIT_TIDDLER_PREFIX + w.wait, wait: w.wait, "waits-on": w.waitsOn, blocker: w.blocker ?? "", ends: w.ends, console: waitEndCall(w.wait) };
}

/** The page's waits, as the boards stand them now; each mirror the page stands mounts it. */
export interface WaitsModel {
  set(waits: readonly StandingWait[]): void;
  list(): readonly StandingWait[];
  subscribe(listener: () => void): () => void;
}

export function createWaits(): WaitsModel {
  let standing: readonly StandingWait[] = [];
  const listeners = new Set<() => void>();
  return {
    set(waits) { standing = [...waits]; for (const listener of [...listeners]) listener(); },
    list: () => standing,
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  };
}

/** The slice of a TW5 engine the mount reads and writes through. */
export interface WaitsEngine {
  wiki: {
    addTiddler(tiddler: unknown): void; deleteTiddler(title: string): void; filterTiddlers(filter: string): string[];
    addEventListener(type: string, listener: (event: unknown) => void): void; removeEventListener(type: string, listener: (event: unknown) => void): void;
  };
  Tiddler: new (fields: Record<string, unknown>) => unknown;
}

/**
 * Mount the waits on a mirror's engine: stand one tiddler per wait now and at every move, clearing those the boards let go, and
 * answer the wait board's dispatch through `end` (the console door's `vessel end <wait>`). The answer unmounts.
 */
export function mountWaits(tw: WaitsEngine, model: WaitsModel, end: (argv: readonly string[]) => Promise<ConsoleResult>): () => void {
  const write = (): void => {
    const standing = new Set<string>();
    for (const w of model.list()) {
      const fields = waitTiddlerFields(w);
      standing.add(fields["title"]!);
      tw.wiki.addTiddler(new tw.Tiddler(fields));
    }
    for (const title of tw.wiki.filterTiddlers(`[all[tiddlers]prefix[${WAIT_TIDDLER_PREFIX}]]`)) if (!standing.has(title)) tw.wiki.deleteTiddler(title);
  };
  const heard = (event: unknown): void => {
    const e = event as { uri?: unknown; verb?: unknown; args?: Record<string, unknown> };
    if (e.uri !== WAIT_END_TITLE || e.verb !== WAIT_END_VERB) return;
    tw.wiki.deleteTiddler(WAIT_END_TITLE);
    const wait = typeof e.args?.["wait"] === "string" ? e.args["wait"] : "";
    if (!wait) return;
    const alert = (text: string, outcome: string): void => tw.wiki.addTiddler(new tw.Tiddler({
      title: WAIT_ENDED_PREFIX + wait, text, tags: ["$:/tags/Alert"], component: "wait-board", wait, outcome }));
    void end(["vessel", "end", ...waitWords(wait)]).then(
      (answer) => answer.ok
        ? alert(`ended ${wait}: ${JSON.stringify((answer.data as { outcome?: unknown } | null)?.outcome ?? answer.data ?? null)}`, "ended")
        : alert(`${wait} did not end: ${answer.error.message}`, answer.error.code),
      (err: unknown) => alert(`${wait} did not end: ${err instanceof Error ? err.message : String(err)}`, "error"));
  };
  write();
  const off = model.subscribe(write);
  tw.wiki.addEventListener("tm-verse-event", heard);
  return () => { off(); tw.wiki.removeEventListener("tm-verse-event", heard); };
}

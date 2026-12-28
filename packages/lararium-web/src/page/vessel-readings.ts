/**
 * vessel-readings — what the page knows of its vessel, as two page-local tiddlers the vessel console lists
 * (`lar:///ha.ka.ba/lararium/tw5/ui/vessel-console`):
 *
 *   `$:/temp/lares/vessel/readings`  an array of `{k, v, tone?}`, in the order the boot first said each;
 *   `$:/temp/lares/vessel/phases`    an array of `{p, ms}`, each boot phase with the page's own milliseconds beside it.
 *
 * TWO MARKS A KEEPER WAITS ON rest in the phases beside the boot's own: `{p: "painted"}` once the story river first paints, and
 * `{p: "fault", wiki, error}` where an island faulted before its ea (the wiki's name and the fault's first line), the page's own
 * wiki failed to stand, or the vessel ended. `painted()` answers one promise for both: `{ painted: true }` or `{ fault }`,
 * whichever lands first. No clock settles it.
 *
 * The boot's events feed it (`vessel-boot.ts`); it writes into the engine once one stands, and again on each change. A
 * `$:/temp/` title never crosses the record port, so a reading stays in this tab.
 *
 * WHAT IT SAYS: the wiki, the tab's role, the relay, custody, how the seed rests, whether a face stands worn, the waits, an
 * end. The storage floor and the boot's notes rest as `$:/info/lares/…` tiddlers (the page wiki's `info.js`), so they stay
 * out of here. It says no key and no face id: the did, the verifying key and the PersonaGroup id stay off these tiddlers.
 *
 * DAM: the milliseconds annotate a phase and decide nothing.
 */
import { readIslandFaultPhase } from "@lararium/mesh/lararium-vessel";
import type { VesselBootEvent } from "./vessel-boot.js";

export const READINGS_TITLE = "$:/temp/lares/vessel/readings";
export const PHASES_TITLE = "$:/temp/lares/vessel/phases";

/** What `painted()` answers. */
export type PaintOutcome = { readonly painted: true } | { readonly fault: { readonly wiki: string; readonly error: string } };

type Tone = "ok" | "warn" | "err";
interface Reading { readonly k: string; readonly v: string; readonly tone?: Tone }
/** The slice of the page's engine the readings write through. */
export interface ReadingsEngine {
  wiki: { addTiddler(tiddler: unknown): void };
  Tiddler: new (fields: Record<string, unknown>) => unknown;
}

export function makeVesselReadings(clock: () => number = () => performance.now()) {
  const lines: Reading[] = [];
  const phases: Array<{ p: string; ms: number; wiki?: string; error?: string }> = [];
  let tw: ReadingsEngine | null = null;
  /** What a keeper waits on: the first of a paint and a fault. */
  let settle!: (outcome: PaintOutcome) => void;
  let settled = false;
  const outcome = new Promise<PaintOutcome>((resolve) => { settle = resolve; });
  const mark = (entry: { p: "painted" } | { p: "fault"; wiki: string; error: string }): void => {
    phases.push({ ...entry, ms: Math.round(clock()) });
    if (settled) return;
    settled = true;
    settle(entry.p === "painted" ? { painted: true } : { fault: { wiki: entry.wiki, error: entry.error } });
  };
  const write = (): void => {
    if (!tw) return;
    tw.wiki.addTiddler(new tw.Tiddler({ title: READINGS_TITLE, type: "application/json", text: JSON.stringify(lines) }));
    tw.wiki.addTiddler(new tw.Tiddler({ title: PHASES_TITLE, type: "application/json", text: JSON.stringify(phases) }));
  };
  /** A key said before keeps its place and takes the new value. */
  const say = (k: string, v: string | null | undefined, tone?: Tone): void => {
    const line: Reading = { k, v: v ?? "absent", ...(tone ? { tone } : {}) };
    const at = lines.findIndex((reading) => reading.k === k);
    if (at >= 0) lines[at] = line; else lines.push(line);
  };
  return {
    /** Hear one boot event; seat this as a `boot.on` listener. */
    hear(event: VesselBootEvent): void {
      if (event.kind === "phase") {
        const fault = readIslandFaultPhase(event.phase);
        if (fault) mark({ p: "fault", ...fault }); else phases.push({ p: event.phase, ms: Math.round(clock()) });
      }
      else if (event.kind === "relay") say("relay", event.relayUrl ?? "none: this page started without the house");
      else if (event.kind === "waits") say("waits", String(event.waits.length));
      else if (event.kind === "status") {
        const { custody, seedRest, face, unworn, rest } = event.status;
        if (custody !== undefined) say("custody", custody, custody === "unreadable" || custody === "no-slot-opens" ? "err" : custody === "declined" ? "warn" : "ok");
        if (seedRest !== undefined) say("seed", seedRest);
        if (face !== undefined) say("face", face ? "worn" : "none");
        if (unworn !== undefined) say("drawn", unworn ? "lit, not drawn here" : "drawn here", unworn ? "warn" : "ok");
        if (rest !== undefined) say("rest", typeof rest === "string" ? rest : JSON.stringify(rest));
      }
      else if (event.kind === "stood") {
        say("status", "standing", "ok");
        say("wiki", event.stood.activeWikiId);
        if (event.stood.wikiAwaits !== null) say("wiki awaits", event.stood.wikiAwaits, "warn");
        say("tab", event.stood.tab);
      }
      else if (event.kind === "ended") { say("status", `ended (${event.stage}): ${event.why}`, "err"); mark({ p: "fault", wiki: `vessel (${event.stage})`, error: event.why.split("\n")[0]! }); }
      else return;
      write();
    },
    /** The story river painted: the page's own engine stands and drew. Marks once. */
    paint(): void { if (!phases.some((phase) => phase.p === "painted")) { mark({ p: "painted" }); write(); } },
    /** The page's own wiki failed to stand: the mark names it and the failure's first line. */
    fault(wiki: string, error: string): void { mark({ p: "fault", wiki, error: error.split("\n")[0]! }); write(); },
    /** One promise for a keeper: `{ painted: true }` or `{ fault }`, whichever lands first. */
    painted: (): Promise<PaintOutcome> => outcome,
    /** The engine stands: write both tiddlers now, and on every change from here on. */
    seat(engine: ReadingsEngine): void { tw = engine; write(); },
    readings: (): readonly Reading[] => lines.map((line) => ({ ...line })),
    phases: (): ReadonlyArray<{ p: string; ms: number; wiki?: string; error?: string }> => phases.map((phase) => ({ ...phase })),
  };
}

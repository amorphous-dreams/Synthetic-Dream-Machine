/**
 * vessel-readings — what the page knows of its vessel, as two page-local tiddlers the vessel console lists
 * (`lar:///ha.ka.ba/lararium/tw5/ui/vessel-console`):
 *
 *   `$:/temp/lares/vessel/readings`  an array of `{k, v, tone?}`, in the order the boot first said each;
 *   `$:/temp/lares/vessel/phases`    an array of `{p, ms}`, each boot phase with the page's own milliseconds beside it.
 *
 * The boot's events feed it (`vessel-boot.ts`); it writes into the engine once one stands, and again on each change. A
 * `$:/temp/` title never crosses the record port, so a reading stays in this tab.
 *
 * WHAT IT SAYS: the wiki, the tab's role, the relay, the storage floor, custody, how the seed rests, the worn face's public
 * name, the waits, an end. It says no key: neither the did nor the verifying key lands here, so no tiddler binds a face's name
 * to a key.
 *
 * DAM: the milliseconds annotate a phase and decide nothing.
 */
import type { VesselBootEvent } from "./vessel-boot.js";

export const READINGS_TITLE = "$:/temp/lares/vessel/readings";
export const PHASES_TITLE = "$:/temp/lares/vessel/phases";

type Tone = "ok" | "warn" | "err";
interface Reading { readonly k: string; readonly v: string; readonly tone?: Tone }
/** The slice of the page's engine the readings write through. */
export interface ReadingsEngine {
  wiki: { addTiddler(tiddler: unknown): void };
  Tiddler: new (fields: Record<string, unknown>) => unknown;
}

export function makeVesselReadings(clock: () => number = () => performance.now()) {
  const lines: Reading[] = [];
  const phases: Array<{ p: string; ms: number }> = [];
  let tw: ReadingsEngine | null = null;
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
      if (event.kind === "phase") phases.push({ p: event.phase, ms: Math.round(clock()) });
      else if (event.kind === "relay") say("relay", event.relayUrl ?? "none: this page started without the house");
      else if (event.kind === "storage") say("storage", event.floor);
      else if (event.kind === "note" && event.tone === "warn") say("note", event.text, "warn");
      else if (event.kind === "waits") say("waits", String(event.waits.length));
      else if (event.kind === "status") {
        const { custody, seedRest, face, rest } = event.status;
        if (custody !== undefined) say("custody", custody, custody === "unreadable" || custody === "no-slot-opens" ? "err" : custody === "declined" ? "warn" : "ok");
        if (seedRest !== undefined) say("seed", seedRest);
        if (face !== undefined) say("face", face);
        if (rest !== undefined) say("rest", typeof rest === "string" ? rest : JSON.stringify(rest));
      }
      else if (event.kind === "stood") {
        say("status", "standing", "ok");
        say("wiki", event.stood.activeWikiId);
        if (event.stood.wikiAwaits !== null) say("wiki awaits", event.stood.wikiAwaits, "warn");
        say("tab", event.stood.tab);
      }
      else if (event.kind === "ended") say("status", `ended (${event.stage}): ${event.why}`, "err");
      else return;
      write();
    },
    /** The engine stands: write both tiddlers now, and on every change from here on. */
    seat(engine: ReadingsEngine): void { tw = engine; write(); },
    readings: (): readonly Reading[] => lines.map((line) => ({ ...line })),
    phases: (): ReadonlyArray<{ p: string; ms: number }> => phases.map((phase) => ({ ...phase })),
  };
}

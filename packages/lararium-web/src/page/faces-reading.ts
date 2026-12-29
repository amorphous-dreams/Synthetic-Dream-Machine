/**
 * faces-reading — the faces this browser holds, as page-local tiddlers the faces pane draws
 * (`lar:///ha.ka.ba/lararium/templates/faces-pane/pane`):
 *
 *   `$:/temp/lares/faces/face/h<N>`  one face: `short` (`face h<N>`), `ordinal`, `here` (yes where this tab wears it),
 *                                    `stands` (`lit`, `dark` or `unsaid`), `name` (its pet name from this browser's own
 *                                    store), `key` (the worn face's trail key, on this tab's face alone where the vessel paints
 *                                    it, so the reader's book can name it);
 *   `$:/temp/lares/faces/reading`    `known` yes once the list arrived, `drawn` `here` or `elsewhere`.
 *
 * ONE ANSWER FEEDS IT: the vessel's `vessel faces` (`{h, mine, lit?, worn?, name?}` a face), which names every face by its
 * ordinal and carries no id. A session with nothing open to read hears no `lit`, and its siblings stand `unsaid`. A switch goes
 * back as `vessel choose h<N>`: the vessel tells this tab alone which face to wear, and the boot reloads under it.
 *
 * A SWITCH REFUSED FOR ANOTHER OPEN TAB (`face-switch-needs-lone-tab`) rests as `$:/temp/lares/faces/refused` (`ordinal`,
 * `code`), and the pane's lines draw their words for that code beside the face's arrow; the next press, and the tab's return,
 * clear it.
 *
 * A SIBLING'S PET NAME RESTS IN PAGE TEMP STATE ALONE (`$:/temp/`, which no record port carries): no sibling's name, and no
 * joining of faces, lands in a record that syncs or travels.
 *
 * THE TAB'S OWN PET NAME REACHES THE READER'S BOOK. Where this tab's face stands painted, the answer carries its pet name, the
 * book (`$:/lares/names/<key>`) holds no entry for its key, this module writes one. An entry the reader keeps, a blank one too,
 * stays as it stands.
 */
import type { VesselBootEvent } from "./vessel-boot.js";

export const FACES_PREFIX = "$:/temp/lares/faces/face/";
export const FACES_READING = "$:/temp/lares/faces/reading";
export const FACES_REFUSED = "$:/temp/lares/faces/refused";
/** The reader's book, one tiddler a writer's key (`lar.who`). */
const BOOK_PREFIX = "$:/lares/names/";

export interface FacesEngine {
  wiki: { addTiddler(tiddler: unknown): void; deleteTiddler(title: string): void; getTiddler(title: string): unknown };
  Tiddler: new (fields: Record<string, unknown>) => unknown;
}
export interface FacesReadingEnv {
  /** The origin the vessel's verbs read the porch at. */
  readonly readFace: () => string;
  /** The page's unsent writes, once they stand: the worn face takes its ordinal, and the writes waiting for other faces count. */
  readonly unsent?: () => { seat?(h: number): void; waiting?(): ReadonlyArray<{ readonly h: number | null; readonly n: number }> } | null;
}
type Verb = (argv: readonly string[], readFace: string) => Promise<unknown>;
interface HeldFace { readonly h: number; readonly mine: boolean; readonly lit?: boolean; readonly worn?: boolean; readonly name?: string }

export function makeFacesReading(env: FacesReadingEnv) {
  let engine: FacesEngine | null = null;
  let verb: Verb | null = null;
  let face: string | undefined;
  let unworn = false;
  let trailKey: string | null = null;
  let held: readonly HeldFace[] | null = null;
  let latest = 0;
  const written = new Set<string>();

  const write = (): void => {
    if (!engine || held === null) return;
    const titles = new Set<string>();
    const kept = env.unsent?.();
    const mine = held.find((one) => one.mine);
    if (mine) kept?.seat?.(mine.h);
    const waiting = kept?.waiting?.() ?? [];
    const owedTo = (h: number): number => waiting.filter((w) => w.h === h).reduce((sum, w) => sum + w.n, 0);
    /** The waiting writes no listed line takes: kept under no face. */
    const bare = waiting.filter((w) => w.h === null || !held!.some((one) => one.h === w.h)).reduce((sum, w) => sum + w.n, 0);
    for (const one of held) {
      const title = `${FACES_PREFIX}h${one.h}`;
      titles.add(title);
      const key = one.mine && one.worn === true && trailKey !== null ? trailKey : "";
      engine.wiki.addTiddler(new engine.Tiddler({
        title, short: `face h${one.h}`, ordinal: String(one.h), here: one.mine ? "yes" : "no",
        stands: one.lit === undefined ? "unsaid" : one.lit ? "lit" : "dark", key, name: one.name ?? "",
        ...(owedTo(one.h) > 0 ? { owed: String(owedTo(one.h)) } : {}),
      }));
      if (key !== "" && one.name && !engine.wiki.getTiddler(`${BOOK_PREFIX}${key}`)) {
        engine.wiki.addTiddler(new engine.Tiddler({ title: `${BOOK_PREFIX}${key}`, text: one.name }));
      }
    }
    for (const title of written) if (!titles.has(title)) engine.wiki.deleteTiddler(title);
    written.clear();
    for (const title of titles) written.add(title);
    const elsewhere = held.some((one) => one.mine && one.worn === false);
    engine.wiki.addTiddler(new engine.Tiddler({ title: FACES_READING, known: "yes", drawn: elsewhere ? "elsewhere" : "here", ...(bare > 0 ? { bare: String(bare) } : {}) }));
  };
  /** Ask the vessel afresh; the latest ask wins, and an ask it refuses leaves the pane as it stood. */
  const read = async (): Promise<void> => {
    const ask = verb;
    if (!ask) return;
    const run = ++latest;
    try {
      const answer = await ask(["vessel", "faces"], env.readFace()) as { faces?: readonly HeldFace[] } | null;
      if (run !== latest || !Array.isArray(answer?.faces)) return;
      held = answer.faces;
      write();
    } catch (error) { console.warn(`[page] the faces went unread: ${error instanceof Error ? error.message : String(error)}`); }
  };

  return {
    /** Hear one boot event; seat this as a `boot.on` listener. */
    hear(event: VesselBootEvent): void {
      if (event.kind === "stood") {
        verb = (argv, readFace) => event.stood.vessel.verb(argv, readFace);
        trailKey = event.stood.trailKey;
        void read();
      } else if (event.kind === "status") {
        const { status } = event;
        let moved = false;
        if (status.face !== undefined && status.face !== face) { face = status.face; moved = true; }
        if (status.unworn !== undefined && status.unworn !== unworn) { unworn = status.unworn; moved = true; }
        if (status.vessel !== undefined && status.vessel.trailKey !== trailKey) { trailKey = status.vessel.trailKey; moved = true; }
        if (moved) void read();
      }
    },
    /** The engine stands: write the tiddlers, and on every change from here on. */
    seat(tw: FacesEngine): void { engine = tw; write(); },
    read,
    /** The person came back to this tab: a refusal's line leaves, and the list reads afresh. */
    async returned(): Promise<void> { engine?.wiki.deleteTiddler(FACES_REFUSED); await read(); },
    /** Ask the vessel to move this tab to `h<ordinal>`; the face the tab wears, and one the answer never listed, ask nothing. */
    async choose(ordinal: number): Promise<void> {
      if (!verb || !held?.some((one) => one.h === ordinal && !one.mine)) return;
      engine?.wiki.deleteTiddler(FACES_REFUSED);
      try { await verb(["vessel", "choose", `h${ordinal}`], env.readFace()); } catch (error) {
        const refusal = (error as { refusal?: unknown }).refusal;
        if (refusal !== "face-switch-needs-lone-tab" || !engine) throw error;
        engine.wiki.addTiddler(new engine.Tiddler({ title: FACES_REFUSED, ordinal: String(ordinal), code: refusal }));
      }
    },
  };
}

/**
 * faces-reading — the faces this browser holds, as page-local tiddlers the faces pane draws
 * (`lar:///ha.ka.ba/lararium/templates/faces-pane/pane`):
 *
 *   `$:/temp/lares/faces/face/h<N>`  one face: `short` (`face h<N>`), `ordinal`, `here` (yes where this tab wears it),
 *                                    `stands` (`lit`, `dark` or `unsaid`), `key` (the worn face's trail key, this tab's face
 *                                    alone, so the reader's book can name it), `switch` (yes where the page can name the target);
 *   `$:/temp/lares/faces/reading`    `known` yes once the list arrived, `drawn` `here` or `elsewhere`.
 *
 * NO FACE ID REACHES A TIDDLER. A PersonaGroup stays in this module's memory and in the tab's own `sessionStorage`, beside the
 * selection `vessel-port.ts` already keeps there.
 *
 * WHAT FEEDS IT. The vessel's `help` names one `vessel wear h<N>` line per face it holds; `vessel read` names the lit set (the
 * worn face and the lit siblings, to a tab wearing the worn one alone); the ceremony's ask leads with `face h<N>` beside the
 * face it speaks for, which pairs that face with its ordinal. A face no ask named for this tab stays unpaired.
 *
 * OWED. No reading pairs every ordinal with its face or its standing (`workers/vessel-host.ts` holds both, `indexDigests` and
 * `litFaces`). Until one does, a sibling in a partly lit set reads `unsaid`, and an unpaired face offers no switch.
 */
import type { VesselBootEvent } from "./vessel-boot.js";

export const FACES_PREFIX = "$:/temp/lares/faces/face/";
export const FACES_READING = "$:/temp/lares/faces/reading";
/** This tab's pairings, `{"<ordinal>": "<face>"}`. */
export const FACES_SEEN_KEY = "lares:tab-faces-seen";

export interface FacesEngine {
  wiki: { addTiddler(tiddler: unknown): void; deleteTiddler(title: string): void };
  Tiddler: new (fields: Record<string, unknown>) => unknown;
}
export interface FacesReadingEnv {
  /** This tab's sessionStorage, or null where the browser withholds it. */
  readonly storage: () => Pick<Storage, "getItem" | "setItem"> | null;
  /** The origin the vessel's verbs read the porch at. */
  readonly readFace: () => string;
}
type Verb = (argv: readonly string[], readFace: string) => Promise<unknown>;
type Standing = "lit" | "dark" | "unsaid";

/** The ordinals `help` names a wear line for. */
export function faceOrdinalsOf(help: unknown): number[] {
  const entries = (help as { entries?: readonly { verb?: unknown }[] } | null)?.entries ?? [];
  return entries.flatMap(({ verb }) => { const at = /^vessel wear h(\d+)$/.exec(String(verb)); return at ? [Number(at[1])] : []; }).sort((a, b) => a - b);
}
/** How many faces stand lit (the worn one and its lit siblings), or null where the answer says none of it. */
export function litCountOf(read: unknown): number | null {
  const faces = (read as { faces?: { worn?: unknown; siblings?: unknown } } | null)?.faces;
  return typeof faces?.worn === "string" && Array.isArray(faces.siblings) ? 1 + faces.siblings.length : null;
}

export function makeFacesReading(env: FacesReadingEnv) {
  let engine: FacesEngine | null = null;
  let verb: Verb | null = null;
  let face: string | null = null;
  let unworn = false;
  let trailKey: string | null = null;
  let ordinals: number[] | null = null;
  let lit: number | null = null;
  let latest = 0;
  const written = new Set<string>();
  const seen = new Map<number, string>();

  try {
    const kept = JSON.parse(env.storage()?.getItem(FACES_SEEN_KEY) ?? "{}") as Record<string, unknown>;
    for (const [ordinal, id] of Object.entries(kept)) if (typeof id === "string") seen.set(Number(ordinal), id);
  } catch { /* storage withheld or unreadable: the pairings start empty */ }

  const pair = (ordinal: number, id: string): void => {
    if (seen.get(ordinal) === id) return;
    seen.set(ordinal, id);
    try { env.storage()?.setItem(FACES_SEEN_KEY, JSON.stringify(Object.fromEntries(seen))); } catch { /* the pairing lasts this load */ }
  };
  /** This tab's own ordinal: the one paired with its face, or the sole face where one stands. */
  const mine = (): number | null => {
    if (face === null || ordinals === null) return null;
    const paired = ordinals.find((o) => seen.get(o) === face);
    if (paired !== undefined) return paired;
    return ordinals.length === 1 ? ordinals[0]! : null;
  };
  const standingOf = (ordinal: number, own: number | null): Standing => {
    if (ordinals === null) return "unsaid";
    if (ordinal === own) return "lit";
    // A tab the vessel draws elsewhere leaves two faces lit at least: its own and the worn one.
    if (unworn) return ordinals.length === 2 && own !== null ? "lit" : "unsaid";
    if (lit === null) return "unsaid";
    if (lit >= ordinals.length) return "lit";
    return lit === 1 && own !== null ? "dark" : "unsaid";
  };
  const write = (): void => {
    if (!engine || ordinals === null) return;
    const own = mine();
    if (own !== null) pair(own, face!);
    const titles = new Set<string>();
    for (const ordinal of ordinals) {
      const title = `${FACES_PREFIX}h${ordinal}`;
      titles.add(title);
      const here = ordinal === own;
      engine.wiki.addTiddler(new engine.Tiddler({
        title, short: `face h${ordinal}`, ordinal: String(ordinal), here: here ? "yes" : "no", stands: standingOf(ordinal, own),
        key: here && !unworn && trailKey !== null ? trailKey : "", switch: !here && seen.has(ordinal) ? "yes" : "no",
      }));
    }
    for (const title of written) if (!titles.has(title)) engine.wiki.deleteTiddler(title);
    written.clear();
    for (const title of titles) written.add(title);
    engine.wiki.addTiddler(new engine.Tiddler({ title: FACES_READING, known: "yes", drawn: unworn ? "elsewhere" : "here" }));
  };
  /** Ask the vessel afresh; the latest ask wins, and an ask it refuses leaves the pane as it stood. */
  const read = async (): Promise<void> => {
    const ask = verb;
    if (!ask) return;
    const run = ++latest;
    try {
      const [help, vesselRead] = [await ask(["help"], env.readFace()), await ask(["vessel", "read"], env.readFace())];
      if (run !== latest) return;
      ordinals = faceOrdinalsOf(help);
      lit = litCountOf(vesselRead);
      write();
    } catch (error) { console.warn(`[page] the faces went unread: ${error instanceof Error ? error.message : String(error)}`); }
  };

  return {
    /** Hear one boot event; seat this as a `boot.on` listener. */
    hear(event: VesselBootEvent): void {
      if (event.kind === "ask") {
        const at = /^face h(\d+)(?= |$)/.exec(event.ask.words);
        if (at && event.ask.face) { pair(Number(at[1]), event.ask.face); write(); }
      } else if (event.kind === "stood") {
        verb = (argv, readFace) => event.stood.vessel.verb(argv, readFace);
        trailKey = event.stood.trailKey;
        void read();
      } else if (event.kind === "status") {
        const { status } = event;
        let moved = false;
        if (status.face !== undefined && status.face !== face) { face = status.face; moved = true; }
        if (status.unworn !== undefined && status.unworn !== unworn) { unworn = status.unworn; moved = true; }
        if (status.vessel !== undefined && status.vessel.trailKey !== trailKey) { trailKey = status.vessel.trailKey; moved = true; }
        if (moved) { write(); void read(); }
      }
    },
    /** The engine stands: write the tiddlers, and on every change from here on. */
    seat(tw: FacesEngine): void { engine = tw; write(); },
    read,
    /** The face a switch to `h<ordinal>` selects, or null where the page cannot name it or the tab wears it already. */
    targetOf(ordinal: number): string | null {
      const id = seen.get(ordinal);
      return id !== undefined && id !== face && (ordinals === null || ordinals.includes(ordinal)) ? id : null;
    },
  };
}

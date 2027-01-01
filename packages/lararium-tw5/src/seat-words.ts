/**
 * seat-words — a turn of the seat closes workers, and a worker the store refuses holds words nothing else holds. So the turn asks each
 * one it would close first, and waits where any answers with words.
 */
import { waitsHere } from "@lararium/mesh/document-backend";
import type { OwedWords } from "./words-owed.js";

/** One island the turn would close, and the road that asks it. */
export interface ClosingIsland { readonly island: string; readonly ask: () => Promise<Record<string, unknown>> }

/** Which titles each wiki holds alone, which of its titles already wait sealed in this vessel, and the store's reasons. `words`: what a person calls
 * each wiki, by its id, as an answering island's book says. */
export interface HeldWords { readonly held: ReadonlyMap<string, ReadonlySet<string>>; readonly waiting: ReadonlyMap<string, ReadonlySet<string>>; readonly whys: ReadonlySet<string>; readonly words?: ReadonlyMap<string, string> }

/** Ask each island. One that gives no answer (it fell, or it left meanwhile) names nothing: closing it loses nothing its fall kept. */
export async function askHeldWords(closing: readonly ClosingIsland[], log: (line: string) => void): Promise<HeldWords> {
  const held = new Map<string, Set<string>>(), waiting = new Map<string, Set<string>>(), whys = new Set<string>(), words = new Map<string, string>();
  await Promise.all(closing.map(async ({ island, ask }) => {
    let owed: readonly OwedWords[];
    try {
      const said = await ask();
      owed = said["owed"] as readonly OwedWords[] ?? [];
      for (const [wiki, word] of Object.entries(said["words"] as Record<string, string> | undefined ?? {})) words.set(wiki, word);
    }
    catch (error) { log(`[wear] ${island} did not say whether its words rest: ${error instanceof Error ? error.message : String(error)}`); return; }
    for (const { wiki, titles, why, waits } of owed) {
      const into = waits ? waiting : held, named = into.get(wiki) ?? into.set(wiki, new Set()).get(wiki)!;
      for (const title of titles) named.add(title);
      whys.add(why);
    }
  }));
  return { held, waiting, whys, words };
}
/** A wiki speaks by its person's word; one with no word here speaks by its id. */
const holding = (held: HeldWords["held"], words: HeldWords["words"]): string => [...held].map(([wiki, titles]) => `${words?.get(wiki) ?? wiki} holds ${titles.size > 0 ? [...titles].map((title) => JSON.stringify(title)).join(", ") : "words with no title"}`).join("; ");
const reasons = (whys: ReadonlySet<string>): string => whys.size > 0 ? ` (${[...whys].join("; ")})` : "";

/** Null where every island's words rest; else the sentence that refuses the turn, naming each wiki, its titles and the store's reason. */
export async function wordsHoldTheTurn(closing: readonly ClosingIsland[], log: (line: string) => void): Promise<string | null> {
  const { held, whys, words } = await askHeldWords(closing, log);
  return held.size === 0 ? null : `words-wait-on-the-disk: ${holding(held, words)}, and the store takes no word${reasons(whys)}. Nothing closed. Once the disk has room, wear the face again and the turn goes through`;
}

/**
 * What a lock says of the words it leaves waiting, sealed, in this process (`hive-waits`): `before` names what the disk refused, `after`
 * what still finds no home once the hives hold. Null where nothing waits. Said once, in the lock's own answer, and kept nowhere.
 */
export function wordsLeftWaiting(before: HeldWords, after: HeldWords, files: number): string | null {
  const words = new Map([...before.words ?? [], ...after.words ?? []]), waits = new Map<string, Set<string>>(), lost = after.held.size > 0 ? ` These found no home at all: ${holding(after.held, words)}${reasons(after.whys)}.` : "";
  for (const [wiki, titles] of [...before.held, ...before.waiting]) {
    const still = after.held.get(wiki), kept = new Set([...waits.get(wiki) ?? [], ...titles].filter((title) => still?.has(title) !== true));
    if (kept.size > 0 || still === undefined) waits.set(wiki, kept);
  }
  if (waits.size === 0 && files === 0) return lost === "" ? null : lost.trim();
  return `${waitsHere([...before.whys].join("; "), waits.size > 0 ? holding(waits, words) : "words with no title")}.${lost}`;
}

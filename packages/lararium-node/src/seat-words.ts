/**
 * seat-words — a turn of the seat closes workers, and a worker the store refuses holds words nothing else holds. So the turn asks each
 * one it would close first, and waits where any answers with words.
 */
import type { OwedWords } from "@lararium/tw5";

/** One island the turn would close, and the road that asks it. */
export interface ClosingIsland { readonly island: string; readonly ask: () => Promise<Record<string, unknown>> }

/**
 * Null where every island's words rest; else the sentence that refuses the turn, naming each wiki, its titles and the store's reason.
 * An island that gives no answer (it fell, or it left meanwhile) holds no turn: closing it loses nothing its fall kept.
 */
export async function wordsHoldTheTurn(closing: readonly ClosingIsland[], log: (line: string) => void): Promise<string | null> {
  const held = new Map<string, Set<string>>(), whys = new Set<string>();
  await Promise.all(closing.map(async ({ island, ask }) => {
    let owed: readonly OwedWords[];
    try { owed = (await ask())["owed"] as readonly OwedWords[] ?? []; }
    catch (error) { log(`[wear] ${island} did not say whether its words rest: ${error instanceof Error ? error.message : String(error)}`); return; }
    for (const { wiki, titles, why } of owed) {
      const named = held.get(wiki) ?? held.set(wiki, new Set()).get(wiki)!;
      for (const title of titles) named.add(title);
      whys.add(why);
    }
  }));
  if (held.size === 0) return null;
  const said = [...held].map(([wiki, titles]) => `${wiki} holds ${titles.size > 0 ? [...titles].map((title) => JSON.stringify(title)).join(", ") : "words with no title"}`).join("; ");
  return `words-wait-on-the-disk: ${said}, and the store takes no word (${[...whys].join("; ")}). Nothing closed. Once the disk has room, wear the face again and the turn goes through`;
}

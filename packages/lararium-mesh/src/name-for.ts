/**
 * name-for — ONE WORD TO SHOW FOR A KEY (persona-policy#/two-layer-petnames, lar-uri "Key on the wire, petname in view").
 *
 * A thing carries three names, each with one job: its KEY decides, the NICKNAME its maker sent suggests, and the PETNAME its
 * reader gave shows. This reads all three and answers the word a screen, a list or a folder draws. It stores nothing, and
 * nothing may store its answer as a title, an address or a key: another reader draws another word for the same key.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/lar-uri
 */

export interface NameAsk {
  readonly key: string;
  /** The word its maker suggests. Whoever sends it chooses it, so it decides nothing. */
  readonly nickname?: string | null | undefined;
  /** The word this reader gave it. */
  readonly petname?: string | null | undefined;
  /** The words this reader's other things already show. */
  readonly taken: { has(word: string): boolean };
  /** The word to show where another thing holds the nickname: `<maker>-<wiki>`. */
  readonly beside?: string | null | undefined;
}

const SHORT = 8;
/** The head of a key: eight characters past any scheme or `0x`. */
export const shortKey = (key: string): string => key.replace(/^(?:[a-z][a-z0-9+.-]*:|0x)/i, "").slice(0, SHORT);

/** My own word first, then the maker's where nothing else shows it, then the word beside, then the head of the key. */
export function nameFor({ key, nickname, petname, taken, beside }: NameAsk): string {
  const mine = petname?.trim();
  if (mine) return mine;
  for (const word of [nickname?.trim(), beside?.trim()]) if (word && !taken.has(word)) return word;
  return shortKey(key);
}

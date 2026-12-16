/**
 * floor-wiki — a TW5 wiki as the floor ledger's wiki (`floor-ledger.ts`): fields read as strings, titles listed by prefix. The
 * judge cap (`floor-judge-cap.ts`) reads the ledger through it; kilo's `floor` pass reads it through kilo's own view.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/floor-judge-cap
 */
import type { Fields, LedgerWiki } from "./floor-ledger.js";

/** The slice of a TW5 wiki the adapter reaches. */
export interface FloorTw5Wiki {
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  addTiddler(fields: Record<string, unknown>): void;
  deleteTiddler(title: string): void;
  filterTiddlers(filter: string): string[];
  addEventListener(type: string, fn: (changes: Record<string, unknown>) => void): void;
}

const asString = (v: unknown): string => (Array.isArray(v) ? v.join(" ") : v instanceof Date ? v.toISOString() : String(v));

/** A TW5 wiki as the ledger's wiki: fields read as strings, titles listed by prefix. */
export function ledgerWikiOf(wiki: FloorTw5Wiki): LedgerWiki {
  return {
    get(title) {
      const t = wiki.getTiddler(title);
      if (!t) return undefined;
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(t.fields)) if (v !== undefined && v !== null) out[k] = asString(v);
      return out as Fields;
    },
    put(fields) { wiki.addTiddler({ ...fields }); },
    remove(title) { wiki.deleteTiddler(title); },
    titles(prefix) { return wiki.filterTiddlers(`[prefix[${prefix}]sort[title]]`); },
  };
}

/**
 * kept-packs — THE COMMANDS A WIKI'S ISLAND LAST HANDED (lar:///ha.ka.ba/course/the-herm-stands-first). Each ask carries the hash of the
 * pack held, and the island sends the pack again only where it moved, so no watch hangs on the wiki.
 *
 * A SILENT ISLAND COSTS NO COMMAND: where one goes unanswered past `patience`, or its road breaks, the pack held answers and its
 * receipts say so (`silent`). The ask runs on, and the next call reads what it brought. With no pack held the call waits on the
 * island and takes its fault. The wait paces an answer and decides nothing about the island.
 */
import { callReaderOfPack, type CallPack, type CallReader } from "./modules/call.js";

/** How long a held pack waits for the island's word before it answers. */
export const PACK_PATIENCE_MS = 2_000;

export type PackAsk = (slug: string, as: string | undefined) => Promise<{ readonly pack?: CallPack }>;

export function keepPacks(patience: number = PACK_PATIENCE_MS): (slug: string, ask: PackAsk) => Promise<CallReader> {
  const packs = new Map<string, { readonly as: string; readonly reader: CallReader; readonly silent: CallReader }>();
  return async (slug, ask) => {
    const held = packs.get(slug);
    const fresh = ask(slug, held?.as).then(({ pack }): CallReader => {
      if (pack === undefined) return packs.get(slug)!.reader;
      const reader = callReaderOfPack(pack);
      packs.set(slug, { as: pack.as, reader, silent: { ...reader, receiptOf: (title) => ({ ...reader.receiptOf(title), silent: slug }) } });
      return reader;
    });
    if (held === undefined) return fresh;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const waited = new Promise<CallReader>((resolve) => { timer = setTimeout(() => resolve(held.silent), patience); });
    return Promise.race([fresh.catch(() => held.silent), waited]).finally(() => clearTimeout(timer));
  };
}

/**
 * kept-packs — THE COMMANDS A WIKI'S ISLAND LAST HANDED (lar:///ha.ka.ba/course/the-herm-stands-first). Each ask carries the hash of the
 * pack held, and the island sends the pack again only where it moved, so no watch hangs on the wiki.
 *
 * A SILENT ISLAND COSTS NO COMMAND, AND NO CLOCK DECIDES IT: a standing island's word gets waited for. Where the vessel says the island
 * does not stand (vessel-residency-wiring), or the island goes while the ask waits, the road refuses, and the pack
 * held answers with `silent` on its receipts. With no pack held the ask waits for the wake, and takes its fault.
 */
import { callReaderOfPack, type CallPack, type CallReader } from "./modules/call.js";

export type PackAsk = (slug: string, as: string | undefined) => Promise<{ readonly pack?: CallPack }>;

export function keepPacks(): (slug: string, ask: PackAsk) => Promise<CallReader> {
  const packs = new Map<string, { readonly as: string; readonly reader: CallReader }>();
  return async (slug, ask) => {
    const held = packs.get(slug);
    try {
      const { pack } = await ask(slug, held?.as);
      if (pack === undefined) return held!.reader;
      const reader = callReaderOfPack(pack);
      packs.set(slug, { as: pack.as, reader });
      return reader;
    } catch (fault) {
      if (held === undefined) throw fault;
      return { ...held.reader, receiptOf: (title) => ({ ...held.reader.receiptOf(title), silent: slug }) };
    }
  };
}

/**
 * retired-prekeys — walk one face's Archive stale: every prekey whose secret it holds leaves the live set.
 *
 * A card rotates one live prekey, and the new secret rests only in an Archive taken after that card. Keyhive 0.11 keys a
 * document's owner to any live prekey whose secret the stand holds, so an Archive reads stale only once cards retired ALL
 * of the ones it carries. Each stand here restores one kept Archive and rotates on Keyhive's own surface (the provider
 * mints one card a stand), which stands for as many stands that each lost their Archive.
 *
 * Keyhive picks the key to rotate by rank, so a stubborn key can outlast any one lineage (measured: 22 of 23 lineages went
 * stale within 200 rotations, one outlasted 1200). A lineage that outlasts its share gives way to a fresh one.
 */
import type * as KH from "@keyhive/keyhive/slim";
import { InMemoryEventStore, KeyhiveProvider, registerBagsDurably, type BagDocLedger } from "../src/index.js";

const LINEAGES = 12, STANDS = 6, CARDS = 40;

export function ledgerOf(): BagDocLedger & { readonly entries: Map<string, string> } {
  const entries = new Map<string, string>();
  return { entries, get: async (bag) => entries.get(bag) ?? null, put: async (bag, docId) => { entries.set(bag, docId); } };
}

export interface StaleFace { readonly store: InMemoryEventStore; readonly ledger: ReturnType<typeof ledgerOf>; readonly archive: Uint8Array; readonly refusal: unknown }

/** The stale face, and the fault its last stand met registering a fresh bag. */
export async function walkStale(seed: Uint8Array, bag: string): Promise<StaleFace> {
  for (let lineage = 0; lineage < LINEAGES; lineage++) {
    const store = new InMemoryEventStore(), ledger = ledgerOf();
    const standing = async (archiveBytes: Uint8Array | null, act: (p: KeyhiveProvider) => Promise<void>) => {
      const p = new KeyhiveProvider();
      await p.init({ seed, eventStore: store, ...(archiveBytes ? { archiveBytes } : {}) });
      try { await p.hydrateFromEventStore(); await act(p); await p.settleEvents(); } finally { await p.dispose(); }
    };
    let archive!: Uint8Array;
    await standing(null, async (p) => { await registerBagsDurably({ provider: p, bags: [bag], ledger }); archive = await p.exportArchive(); });
    for (let i = 0; i < STANDS; i++) {
      let refusal: unknown = null;
      await standing(archive, async (p) => {
        try { await registerBagsDurably({ provider: p, bags: [bag, `${bag}.stand-${i}`], ledger }); } catch (error) { refusal = error; return; }
        const kh = (p as unknown as { requireKh(): KH.Keyhive }).requireKh();
        for (let card = 0; card < CARDS; card++) await kh.contactCard();
      });
      if (refusal !== null) return { store, ledger, archive, refusal };
    }
  }
  throw new Error("no lineage walked stale within the bound");
}

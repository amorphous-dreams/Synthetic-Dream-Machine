/**
 * hand-pages: one home hands every document it made to another home of the same face.
 *
 * One card typed at two devices founds two circles. Once a device joins the other's circle, its older home holds words no other
 * device can open. Seating the two circles on each other would share them, and would leave a device sent away from one its seat in
 * the other. So the newer home takes each document over and seals it under its own circle, and the older one rests.
 *
 * NOTHING LEAVES THE OLDER HOME. Each record gets copied, and a run that stops midway goes on at the next: a home keeps one copy of a
 * record it already holds. So whoever rests the older home reads `stuck` first, and rests it only where that stands empty.
 *
 * ANOTHER KEEPER'S DOCUMENT STAYS. A wiki somebody lent opens by a seat its keeper gave the older circle; a copy under this face's own
 * lock would drift from that wiki unheard. `lent` names them, so the face can ask its keeper again. `guests` names the face's own
 * documents whose readers outside the face hold no seat in the newer home yet.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/hand-pages
 */
import type { DocumentAddress, DocumentBackend, DocumentRecord } from "@lararium/mesh/document-backend";
import type { HiveBackend } from "./hive-backend.js";

export interface PagesHanded {
  readonly handed: readonly DocumentAddress[];
  /** Documents whose words did not all arrive, each with its reason; the next run asks for them again. */
  readonly stuck: readonly { readonly document: DocumentAddress; readonly why: string }[];
  readonly lent: readonly DocumentAddress[];
  readonly guests: readonly DocumentAddress[];
}

/** Every record a home holds of one document, read at rest: it waits on no peer. */
async function recordsOf(home: Pick<DocumentBackend, "open">, id: DocumentAddress): Promise<DocumentRecord[]> {
  const records: DocumentRecord[] = [], reading = home.open(id);
  try {
    for await (const event of reading.events) {
      if (event.type === "records") records.push(...event.records);
      if (event.type === "failure") throw event.error;
      if (event.type === "local-load-complete") return records;
    }
    throw new Error("the older home closed with this document unread");
  } finally { await reading.close(); }
}

export async function handPages(older: Pick<HiveBackend, "documents" | "open">, newer: Pick<HiveBackend, "store" | "flush">): Promise<PagesHanded> {
  const { own, lent, guests } = await older.documents(), handed: DocumentAddress[] = [], stuck: { document: DocumentAddress; why: string }[] = [];
  for (const document of own) {
    try {
      const records = await recordsOf(older, document);
      if (records.length > 0) { await newer.store(document, records as [DocumentRecord, ...DocumentRecord[]]); await newer.flush([document]); }
      handed.push(document);
    } catch (error) { stuck.push({ document, why: error instanceof Error ? error.message : String(error) }); }
  }
  return { handed, stuck, lent, guests };
}

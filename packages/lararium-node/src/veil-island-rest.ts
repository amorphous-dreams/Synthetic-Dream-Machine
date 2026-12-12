/**
 * veil-island-rest — the node vessel's reach into its daemon island's veil rest, for the ceremonies that run in this process.
 *
 * Each face's veil archive rests in its island's custody (`@lararium/mesh/veil-rest`): beneath the island's rest grant (this
 * vessel's storage root, `sealed/`), sealed under the key the face's atom seed derives, beside the card the island last
 * minted. The island reads and writes it at every light; no manifest carries it and no port moves it.
 *
 * WHERE THE VESSEL STILL TOUCHES IT. The founding and the admit ceremonies (`lares found`, `lares fleet join land`) run in
 * this process: a founding mints the face's Archive here and lands it sealed at the island's rest; an admit opens the
 * joinee's Archive from that rest so the founder's card keeps its prekeys, and lands the Archive after the admit back
 * sealed. Each ceremony rests the face's first card beside the Archive it lands (the Archive taken after that card's
 * mint, so its prekey stays openable), so a face answers a gate presentation before its island first lights it. A gate
 * presentation (the leaf identity, a face-join summons) reads the CARD alone, which carries public keys.
 */
import { InMemoryEventStore, KeyhiveProvider } from "@lararium/keyhive";
import { readVeilCard, readVeilRest, restVeilArchive } from "@lararium/mesh/veil-rest";
import type { SealedStoreRest } from "@lararium/mesh/sealed-store-rest";
import { fsSealedStoreRest, sealedStoreDir } from "./sealed-store-fs.js";
import { larDataDir } from "./vessel-paths.js";

/** The island's rest beneath a vessel's storage root, as the island's own grant names it (`islandRestDirOf`). */
export function islandVeilRest(storageDir: string = larDataDir()): SealedStoreRest {
  return fsSealedStoreRest(sealedStoreDir(storageDir));
}

/**
 * A ceremony lands the Archive it minted or restored, sealed under the face's atom-derived key, with the face's card beside
 * it. A stand over the Archive proves it the face's own (it refuses another identity's by name), mints the card, and hands
 * back the Archive after that mint, so the card's prekey rests inside what lands.
 */
export async function landCeremonyVeil(personaGroup: string, atomSeed: Uint8Array, archive: Uint8Array, storageDir?: string): Promise<void> {
  const stand = new KeyhiveProvider();
  let card: Uint8Array, after: Uint8Array;
  try {
    await stand.init({ seed: atomSeed, eventStore: new InMemoryEventStore(), archiveBytes: archive });
    after = await stand.exportArchiveAfterTheCard();
    card = await stand.contactCard();
  } finally { await stand.dispose().catch(() => undefined); }
  await restVeilArchive(islandVeilRest(storageDir), atomSeed, personaGroup, after, card);
}

/** The Archive an admit restores from: the island's own, where its atom opens it; null otherwise. */
export async function openCeremonyVeil(personaGroup: string, atomSeed: Uint8Array, storageDir?: string): Promise<Uint8Array | null> {
  const reading = await readVeilRest(islandVeilRest(storageDir), atomSeed, personaGroup);
  return reading.state === "opens" ? reading.archive : null;
}

/** The card the face's island last rested (public bytes), or null where its island has rested none yet. */
export function readFaceVeilCard(personaGroup: string, storageDir?: string): Promise<Uint8Array | null> {
  return readVeilCard(islandVeilRest(storageDir), personaGroup);
}

/**
 * browser-keyhive-archive — the browser vessel's reach into its daemon island's veil rest, for the ceremonies that run in it.
 *
 * A keyhive Archive holds an identity's prekey secrets and the key agreement state of every document it created. Each face's
 * Archive rests in its island's custody (`@lararium/mesh/veil-rest`): in the island's own IndexedDB database beneath its rest
 * grant (`<prefix>:sealed-store:<atom>`), sealed under the key the face's atom seed derives, never in the vessel's keystore.
 * The island reads it at each light and writes it after each card; no manifest carries it and no port moves it.
 *
 * WHERE THE VESSEL STILL TOUCHES IT. The founding and the admit ceremonies run in this worker: a founding lands the Archive it
 * minted sealed at the island's rest; an admit opens the joinee's Archive there (the card its summons presented keeps its
 * prekeys) and lands the Archive after the admit back sealed. Every landing proves the bytes the face's own first
 * (`requireArchiveOf`), so an Archive of another identity refuses with nothing moved.
 *
 * THE KEYSTORE KEEPS NONE. A `veil-archive-g<PersonaGroup>` record an earlier custody left in the keystore (resting as
 * `face-sealed/<custodyId>/veil-archive`) stays orphaned and unread: nothing here opens it, and removing it stays the operator's
 * hand act (founding-runbook#/veil-orphans).
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-keyhive-archive
 */
import { requireArchiveOf } from "@lararium/keyhive";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { readVeilRest, restVeilArchive } from "@lararium/mesh/veil-rest";
import type { SealedStoreRest } from "@lararium/mesh/sealed-store-rest";
import { requireBrowserFaceAtomSeed } from "./browser-face-atom.js";
import { BROWSER_ISLAND_REST_PREFIX, idbSealedStoreShore, sealedStoreDbName } from "./browser-sealed-store.js";


/** The island's rest for one face's atom: the database its island stands its holder's shelves in. */
export function browserIslandVeilRest(atomSeed: Uint8Array, personaGroup: string, prefix: string = BROWSER_ISLAND_REST_PREFIX): SealedStoreRest {
  return idbSealedStoreShore(sealedStoreDbName(prefix, faceAtomKeyFromSeed(atomSeed, personaGroup).key)).rest;
}

/** The Archive an admit restores from: the island's own, where the face's atom opens it; `undefined` otherwise. */
export async function openBrowserCeremonyVeil(idbName: string, personaGroup: string, atomSeed: Uint8Array): Promise<Uint8Array | undefined> {
  void idbName;
  const reading = await readVeilRest(browserIslandVeilRest(atomSeed, personaGroup), atomSeed, personaGroup);
  return reading.state === "opens" ? reading.archive : undefined;
}

/**
 * A ceremony lands the Archive it minted or restored at the island's rest, sealed under the face's atom-derived key. THE SEAL
 * PROVES THE BYTES: the face's atom seed stands a throwaway provider over them before anything moves.
 */
export async function landBrowserCeremonyVeil(idbName: string, personaGroup: string, bytes: Uint8Array): Promise<void> {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) throw new Error("[browser-keyhive-archive] refusing to rest an empty Archive");
  const seed = await requireBrowserFaceAtomSeed(idbName, personaGroup);
  try {
    await requireArchiveOf(seed, bytes);
    await restVeilArchive(browserIslandVeilRest(seed, personaGroup), seed, personaGroup, bytes, null);
  } finally { seed.fill(0); }
}


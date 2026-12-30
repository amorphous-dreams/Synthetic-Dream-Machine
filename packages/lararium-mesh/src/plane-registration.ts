/**
 * plane-registration: how a vessel's catalog names the documents a face's planes rest in.
 *
 * A bootstrap url proves nothing alone, so a plane registers only as the face's signed log names it. The persona plane rests as a
 * private home (`private-synced`): the catalog's store road passes it by, and only its own readers open it.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/plane-registration
 */
import { CATALOG_ENTRY_TIER_FIELD } from "./catalog-view.js";
import type { ProvenFacePlanes } from "./face-boot-proof.js";
import { nameInCatalog } from "./catalog-entry.js";
import { personaBagIdFor, personaSiblingBagIds } from "./persona-scope.js";

export type RegisterPlane = (bagId: string, url: string | null | undefined, privateSynced?: boolean) => void;

/** Write one entry into a catalog, which may close under the write where its face locks: that refusal gets said here, and ends nothing. A bag whose own declaration reads `public` stamps that tier, so the floor lists it; a private home never does. */
export function planeRegistrar(into: Parameters<typeof nameInCatalog>[0], tierOf: (bagId: string) => string | null | undefined): RegisterPlane {
  return (bagId, url, privateSynced = false) => {
    if (!url) return;
    const tier = !privateSynced && tierOf(bagId) === "public" ? "public" : null;
    void nameInCatalog(into, bagId, url, { kind: privateSynced ? "private-synced" : "registry", [CATALOG_ENTRY_TIER_FIELD]: tier }, "vessel-boot")
      .catch((e: unknown) => console.warn(`[catalog] ${bagId} took no entry (${e instanceof Error ? e.message : String(e)}); the next stand of its face names it again`));
  };
}

/** Register each face's persona plane whose url a proof vouched for, through that face's own registrar. */
export function registerPersonaPlanes(planes: readonly { readonly personaGroupId: string; readonly url: string }[], proven: ReadonlyMap<string, string>, registerOf: (group: string) => RegisterPlane): void {
  for (const { personaGroupId, url } of planes) if (proven.get(personaGroupId) === url) registerOf(personaGroupId)(personaBagIdFor(personaGroupId), url, true);
}

/** Register the planes a face's proof names, under the names its persona plane gives them; answers the bags it named. */
export function registerProvenPlanes(register: (bagId: string, url: string) => void, group: string, planes: ProvenFacePlanes | null): string[] {
  const ids = personaSiblingBagIds(personaBagIdFor(group)), registered: string[] = [];
  if (!planes || !ids) return registered;
  for (const key of ["circles", "identities", "sessions", "intents"] as const) {
    const url = planes[key];
    if (url) { register(ids[key], url); registered.push(ids[key]); }
  }
  return registered;
}

/** A relay carries a face's planes only while that face lends it the intent road. */
export async function registerFacePlanesForRelay(ports: {
  group: string;
  relayEnabled: (group: string) => Promise<boolean>;
  prove: (group: string) => Promise<ProvenFacePlanes | null>;
  register: (bagId: string, url: string) => void;
}): Promise<string[]> {
  try { if (!await ports.relayEnabled(ports.group)) return []; } catch { return []; }
  const planes = await ports.prove(ports.group);
  // The proof awaits: a relay disabled meanwhile registers nothing (the ring is read again at the commit boundary).
  try { if (!await ports.relayEnabled(ports.group)) return []; } catch { return []; }
  return registerProvenPlanes(ports.register, ports.group, planes);
}

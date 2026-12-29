/**
 * persona-selves: a face's own names, resting in one record beside its plane.
 *
 * The record's address derives, so this file loads the document engine. `persona-planes` reads strings alone and stays apart:
 * a terminal line asks it whether a face stands and opens no store (lar:///ha.ka.ba/kina/every-terminal-line-opens-the-store-engine).
 */
import { personaScopeTag, personaSelvesBagIdFor } from "./persona-scope.js";
import { privateDocUrl } from "./layer-address.js";
import { documentIdOfUrl } from "./document-id.js";
import type { LarDoc } from "./base-doc.js";
import { PERSONA_SELF_TITLE } from "./lar-uris.js";
import { ownEntry, plainField } from "./stored-value.js";

/**
 * One face's SELVES RECORD (persona-selves-sealed#/design): the document that holds the face's two own names, split off
 * the plane by document. The plane stays clear and holds the signed public acts the locked floor folds; the record rests
 * sealed under the face's key group and opens after the lift. Its bag registers with the capability ring per membership
 * (`register-bags`), beside the plane and never under the plane's path.
 */
export interface SelvesRecordRef {
  /** The PersonaGroup whose record this is. */
  readonly personaGroupId: string;
  /** The record's own bag (`personaSelvesBagIdFor`). */
  readonly bagId: string;
  /** The record's ONE document, every vessel of the face computing it alike. */
  readonly url: string;
}

/** The address family of the selves records: one document per face, named off the face's tag. */
const SELVES_RECORD_URI = "lar:///ha.ka.ba/lararium/persona-selves-record" as const;

/**
 * A face's selves record, derived off its group. The document derives off the plane's tag, so every vessel of the face
 * finds the same record with no url carried and no mint race (a blank under the derived id merges with every replica),
 * and its address names the group's MAC alone: no pet-name, no group id.
 */
export function selvesRecordOf(personaGroupId: string): SelvesRecordRef {
  return {
    personaGroupId,
    bagId: personaSelvesBagIdFor(personaGroupId),
    url: privateDocUrl(`${SELVES_RECORD_URI}/${personaScopeTag(personaGroupId)}`),
  };
}

/** The pet name a face's own record holds, whichever number a device counts the face by; null where it holds none. */
export function petnameInSelves(record: LarDoc | null): string | null {
  const held = plainField(ownEntry(record?.tiddlers, PERSONA_SELF_TITLE), "petname");
  return typeof held === "string" && held.trim() !== "" ? held.trim() : null;
}

/** Whether a face's own record ever held a pet name: the stamp stays where the name got cleared since. */
export const petnameEverHeld = (record: LarDoc | null): boolean => typeof plainField(ownEntry(record?.tiddlers, PERSONA_SELF_TITLE), "petname@") === "string";

/** One face lit on a vessel, as the bag map reads it: its group and the subject its session wears. */
export interface LitSelvesFace { readonly group: string | null; readonly face: string | null }

/**
 * The sealed bag a vessel files `documentId` under when it holds a carried face's selves record, or null when no carried
 * face's record holds it. ONE RECORD, ONE FACE: the record files under its own face's subject while that face stands lit,
 * and under no face while it stands shut, so its document neither loads nor rests clear until the lift
 * (`sealedBagMap`'s floor law). Never under another face's subject: the map reads the record's own group alone.
 */
export function selvesRecordBagOf(
  documentId: string, carried: readonly string[], lit: readonly LitSelvesFace[],
): { readonly bagId: string; readonly face: string | null } | null {
  for (const group of carried) {
    const record = selvesRecordOf(group);
    if (documentIdOfUrl(record.url) !== documentId) continue;
    return { bagId: record.bagId, face: lit.find((f) => f.group === group)?.face ?? null };
  }
  return null;
}

/**
 * Where a selves record rests by the bag its vessel files it under: `sealed` under a lit face, `shut` under none (the
 * face stands unlifted, so the record neither opens nor takes a name), `clear` where no sealed bag names it.
 */
export function selvesRestOf(bag: { readonly face: string | null } | null): "clear" | "sealed" | "shut" {
  if (bag === null) return "clear";
  return bag.face === null ? "shut" : "sealed";
}

/**
 * persona-selves-plane — read and write a human's own-persona names on the persona plane's store.
 *
 * The pet-name and the declared Handle ride the PersonaGroup's own private plane, which fleet-syncs among that
 * face's vessels and never reaches a published or federating surface. This module holds the two store-level
 * moves and nothing about who calls them: one write of ONE name's value+stamp pair, and the read of the
 * names the record holds.
 *
 * NOTHING HERE ANSWERS A VERB. A verb's output rests in the daemon's document as an outcome and the digest of
 * its arguments rests in a receipt, so a name on that road would leave its private plane for an unsealed
 * document. The vessel's main thread calls these moves from its custody door instead (the node package's
 * `sealed-acts`, entries `selves.read` and `selves.carry`).
 *
 * THE SEAT NEVER RIDES: no move here carries a seat claim or a chair label.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/persona-policy
 */
import { PERSONA_SELF_TITLE } from "@lararium/mesh/lar-uris";
import { type LarTiddlerStore, type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import {
  foldPersonaSelf, withPersonaSelfName, withoutPersonaSelfName,
  type PersonaSelf, type PersonaSelfFields, type PersonaSelfName,
} from "./persona-selves.js";

/** The names a face's own record holds; null where it holds none, a fully cleared one among them. */
export async function readPersonaSelf(store: LarTiddlerStore): Promise<PersonaSelf | null> {
  const self = foldPersonaSelf(((await store.get(PERSONA_SELF_TITLE))?.tiddler ?? {}) as PersonaSelfFields);
  return self.petname === undefined && self.handle === undefined ? null : self;
}

/**
 * Write ONE name onto a face's own record; an empty `value` clears it. Only that name's value+stamp pair
 * moves, so a fleet-mate's concurrent rename of the other name survives the merge.
 * `stamp` rides beside the value as a witness and decides nothing: every write lands its value, and concurrent
 * writes from two vessels settle by Automerge's merge of the field. Answers `written: false` only under `fill`
 * where a name already stood.
 *
 * `fill` writes only where the plane never held this name (no stamp stands for it): a vessel that carries up a
 * name it set long ago never replaces a name, or a clear, some other vessel of the face wrote since.
 */
export async function writePersonaSelfName(
  store: LarTiddlerStore, name: PersonaSelfName, value: string, stamp: string,
  opts: { readonly fill?: boolean } = {},
): Promise<{ readonly written: boolean }> {
  const prev = ((await store.get(PERSONA_SELF_TITLE))?.tiddler ?? {}) as PersonaSelfFields;
  if (opts.fill === true && typeof prev[`${name}@`] === "string") return { written: false };
  const trimmed = value.trim();
  const fields = trimmed.length > 0
    ? withPersonaSelfName(prev, name, trimmed, stamp)
    : withoutPersonaSelfName(prev, name, stamp);
  const next: LarTiddlerRecord = {
    tiddler: { ...fields, title: PERSONA_SELF_TITLE } as LarTiddlerRecord["tiddler"],
    meta: { authority: "lares-verb" },
  };
  await store.put(next, { kind: "lares-verb", requestId: `persona-self-${name}-${stamp}` });
  return { written: true };
}

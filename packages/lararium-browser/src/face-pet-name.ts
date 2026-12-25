/**
 * face-pet-name — EVERY FACE WEARS A PET NAME A PERSON GAVE IT (`lar:///ha.ka.ba/memory/rulings/a-face-reads-who-at-daemon`).
 *
 * The vessel's two roads that make a face root (the founding and `persona-mint`) take the name through this one seam. A road
 * that carries no name refuses by code and writes no word of its own in its place. The founding rests the name at the face's
 * own ordinal BEFORE anything of the face gets made, so no reading of the face (its label, the persona surface, a line that
 * speaks `<pet-name>@daemon`) ever finds it unnamed; a name that does not rest makes no face, and a making that fails leaves
 * the shelf as it read before.
 *
 * Platform-blind: the caller hands in the pet-name shelf and the readings of the face index.
 */
import { renameOwnPersona, type OwnPersonaPetnameStore } from "@lararium/mesh/persona-petname";
import { ownerPetnameRefusal } from "@lararium/mesh/realm-prefix";

/** A road that makes a face carried no pet name. */
export const FACE_NEEDS_A_PET_NAME = "face-needs-a-pet-name";
/** The word a person gave cannot stand before `@daemon` (the owner-petname law, `realm-prefix.ts`). */
export const FACE_NAME_UNFIT = "face-name-unfit";

export class FacePetNameRefused extends Error {
  readonly refusal: typeof FACE_NEEDS_A_PET_NAME | typeof FACE_NAME_UNFIT;
  constructor(refusal: typeof FACE_NEEDS_A_PET_NAME | typeof FACE_NAME_UNFIT, words: string) {
    super(`${refusal}: ${words}`);
    this.name = "FacePetNameRefused";
    this.refusal = refusal;
  }
}

/** The pet name a road carries, trimmed; refuses by code where it carries none or one that names no face. `act` says what asked. */
export function petNameOrRefuse(typed: unknown, act: string): string {
  const name = typeof typed === "string" ? typed.trim() : "";
  if (name === "") throw new FacePetNameRefused(FACE_NEEDS_A_PET_NAME, `to ${act}, give the face a pet name first`);
  if (ownerPetnameRefusal(name) !== null) throw new FacePetNameRefused(FACE_NAME_UNFIT, `"${name}" cannot name a face: a pet name runs 2 to 32 characters, lowercase letters, digits and hyphens, opening on a letter, and the house keeps a few words for itself`);
  return name;
}

/**
 * Clear every name that rests at or past `from`, the ordinal the face index gives its next face. A founding that died after its
 * name rested and before its face stood (a tab that closed) left such a name; no face ever took that ordinal, so the name
 * speaks for nobody, and the next face to take it (a founding, or a join that carries no name) must never read as the dead one.
 */
export async function clearNamesNoFaceTook(names: OwnPersonaPetnameStore, from: number): Promise<void> {
  for (const [ordinal] of await names.entries()) if (ordinal >= from) await names.clear(ordinal);
}

/**
 * Make a face that wears its name from its first moment. The name rests at `slot` (the ordinal the face index gives its next
 * face) before `make` runs; a name that does not rest makes nothing. A making that fails leaves the slot as it read before the act. A face that landed on another ordinal takes its name with it.
 */
export async function foundFaceNamed<T>(o: {
  readonly names: OwnPersonaPetnameStore;
  readonly typed: unknown;
  /** The ordinal the next face takes on this browser's face index. */
  readonly slot: () => Promise<number>;
  readonly make: () => Promise<T>;
  /** The ordinal the made face took, or null where the index does not read. */
  readonly ordinalOf: (made: T) => Promise<number | null>;
  readonly act?: string;
  /** True where `slot` reads the face index's own length (a founding): every name past it then names no face. */
  readonly slotEndsTheIndex?: boolean;
}): Promise<T> {
  const name = petNameOrRefuse(o.typed, o.act ?? "found a face");
  const slot = await o.slot();
  const before = await o.names.get(slot);
  // A founding that died here earlier left its name at this slot or past it: none of those names a face that stood. Only a
  // slot that ends the face index may say so; a mint into a slot among standing faces clears nothing beside it.
  if (o.slotEndsTheIndex) await clearNamesNoFaceTook(o.names, slot + 1);
  await renameOwnPersona(o.names, slot, name);
  let made: T;
  try { made = await o.make(); } catch (err) {
    // The slot reads as it read before this act: empty, or the name that already rested there.
    await (before === undefined ? o.names.clear(slot) : o.names.set(slot, before)).catch(() => { /* the making's own failure speaks */ });
    throw err;
  }
  const at = await o.ordinalOf(made);
  if (at !== null && at !== slot) { await renameOwnPersona(o.names, at, name); await o.names.clear(slot); }
  return made;
}

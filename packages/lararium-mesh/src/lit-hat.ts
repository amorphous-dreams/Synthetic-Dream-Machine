/**
 * lit-hat — one lit hat as one value, and the one pointer that names the worn one.
 *
 * A HAT stands as a value from the moment sealed custody names it. Each later stage of its opening replaces that value
 * with one more field filled, so `null` marks a stage not reached yet. Three readings stay apart, and no one of them
 * answers for another:
 *
 *   · the hat stands NAMED: `worn()` answers it, off sealed custody alone;
 *   · its atom stands OPEN: `hat.atom`, so it signs;
 *   · it stands LIT AND PROVED: `hat.session`, which opens only behind `hat.proof` and `hat.atom`, and somewhat after both.
 *
 * WHO ASKS THE POINTER, AND WHO KEEPS A HAT:
 *
 *   · A closure THE VESSEL owns asks `worn()` when it runs, and keeps no answer. The gates, the share verdicts, the
 *     pool's grants and every ask signed for "whoever stands here now" read this way, so they follow the pointer.
 *   · A closure A HAT owns keeps its hat, by group, and reads that hat's own value (`of(group)`) or a part it already
 *     holds. The promote wiring, the lease reader, a sibling channel and the anchor writes read this way: a wear moves the
 *     pointer beneath them, and they go on serving the hat that opened them.
 *
 * A closure that takes `worn()` once and holds it past an await belongs to neither kind: it answers for the wrong hat
 * once the pointer moves.
 *
 * CHANGE A HAT THROUGH `dress`, which reads the standing value at the write. A value read earlier and spread back drops
 * every field another hand filled since.
 *
 * NO SECRET RIDES A HAT. The atom's seed and the address secret stay in custody, by group; a hat prints and copies safely.
 *
 * Imports types alone, so the node and the browser load one module. Called by `open-node-vessel`.
 *
 * Canon: lar:///ha.ka.ba/lares/docs/pono/residency-follows-the-contract#/faces-sit-flat
 */
import type { DeviceDelegationTiddler } from "./device-delegation.js";
import type { FaceAnchor } from "./face-anchor.js";
import type { FaceAtomKey } from "./face-atom.js";
import type { ProvenFacePlanes } from "./face-boot-proof.js";
import type { PersonaProjection } from "./persona-act.js";
import type { PersonaKelEvent } from "./persona-kel.js";
import type { FaceMount } from "./persona-vault.js";

/** What the hat's own signed log proved. */
export interface HatProof {
  readonly projection: PersonaProjection;
  /** The relation the projection pins (`faceRelationOf`); null where it pins none. */
  readonly relation:   string | null;
  /** The identifier the proof walked: its prefix, and the chain as this vessel held it then. */
  readonly kel:        { readonly prefix: string; readonly chain: readonly PersonaKelEvent[] };
}

/** The hat's persona plane, and the sibling planes its signed log names beside it. */
export interface HatPlane {
  readonly url:    string;
  /** Null where the log names no intents plane, which voids the set (`provenPlaneUrls`). */
  readonly proved: ProvenFacePlanes | null;
}

/** The hat's own documents, each null until it stands, and null for good where a vessel holds none. */
export interface HatDocs {
  /** Its daemon canon bag (`bags/daemon-<F>`). */
  readonly canonBag: string | null;
  /** Its kahua stage's document url. */
  readonly stage:    string | null;
  /** Its promote board's document url. */
  readonly board:    string | null;
  /** Its daemon wiki's working document: the wiki a page shows. */
  readonly working:  string | null;
  readonly plane:    HatPlane | null;
}

/** No document stands yet. */
const NO_DOCS: HatDocs = Object.freeze({ canonBag: null, stage: null, board: null, working: null, plane: null });

/** The hat lit and proved. */
export interface HatSession {
  /** Its subject at this vessel's own place; null before the place session stands, or where the vessel names no place. */
  readonly place: string | null;
}

export interface LitHat {
  /** h<N>. */
  readonly ordinal:   number;
  /** Its PersonaGroup, from sealed custody alone. */
  readonly group:     string;
  readonly mount:     FaceMount;
  readonly atom:      FaceAtomKey | null;
  /** The device edge its opening read; the fleet root reads off it (`fleetRootOf`). */
  readonly edge:      DeviceDelegationTiddler | null;
  /** The anchor it stands on: the latest one this vessel kept, raised only on verified evidence. */
  readonly anchor:    FaceAnchor | null;
  readonly proof:     HatProof | null;
  /** Its folder's name under `faces/`; null while it stands unlit or its pet name makes no folder. */
  readonly folder:    string | null;
  readonly docs:      HatDocs;
  readonly session:   HatSession | null;
}

/** The fields an opening fills; the mount alone decides the other three. */
export type HatDress = Partial<Omit<LitHat, "ordinal" | "group" | "mount">>;

export interface LitHats {
  /** THE ONE POINTER: null at the floor and on a herm. */
  worn(): LitHat | null;
  of(group: string): LitHat | null;
  all(): readonly LitHat[];
  /** Seat a hat, or replace the value standing for its group. */
  stand(hat: LitHat): void;
  /** Fill fields of the value standing for `group` right now. A group that stands no hat throws. */
  dress(group: string, fields: HatDress): void;
  /** Move the pointer and touch no hat; null wears none, and never throws. A group that stands no hat throws, and the pointer stays. */
  wear(group: string | null): void;
  /** Hear each move of the pointer, once it moved, with the hat before and the hat after. The answer stops the hearing. */
  onWear(fn: WearHeard): () => void;
  /** The hat leaves; the pointer names none where it named this one. */
  leave(group: string): void;
}

export type WearHeard = (before: LitHat | null, after: LitHat | null) => void;

/** The fleet root a hat's device edge names, lowercase hex; null until its edge reads. */
export function fleetRootOf(hat: LitHat | null): string | null {
  return hat?.edge?.personaRootDid?.trim().toLowerCase().replace(/^0x/, "") || null;
}

/** A hat at its first stage: named by its mount entry, nothing opened yet. */
export function hatOfMount(mount: FaceMount): LitHat {
  return Object.freeze({
    ordinal: mount.handleIndex, group: mount.personaGroupId, mount,
    atom: null, edge: null, anchor: null, proof: null, folder: null, docs: NO_DOCS, session: null,
  });
}

/** A map of the lit hats by group, and the pointer over it. */
export function litHats(): LitHats {
  const hats = new Map<string, LitHat>();
  const hearing = new Set<WearHeard>();
  let pointer: string | null = null;
  const of = (group: string): LitHat | null => hats.get(group) ?? null;
  const standing = (group: string): LitHat => {
    const hat = of(group);
    if (hat === null) throw new Error(`lit-hat: no hat stands for ${group.slice(0, 10)}…`);
    return hat;
  };
  const worn = (): LitHat | null => (pointer === null ? null : of(pointer));
  const point = (group: string | null): void => {
    const before = worn();
    pointer = group;
    if ((before?.group ?? null) === group) return;
    const after = worn();
    for (const fn of [...hearing]) {
      // The pointer moved already, so one hearer's fault stops neither the wear nor the next hearer.
      try { fn(before, after); }
      catch (error) { console.error(`[lit-hat] a wear's hearer faulted: ${error instanceof Error ? error.message : String(error)}`); }
    }
  };
  return Object.freeze({
    worn,
    of,
    all: () => [...hats.values()],
    stand(hat: LitHat) { hats.set(hat.group, Object.freeze({ ...hat })); },
    dress(group: string, fields: HatDress) { hats.set(group, Object.freeze({ ...standing(group), ...fields })); },
    wear(group: string | null) { point(group === null ? null : standing(group).group); },
    onWear(fn: WearHeard) { hearing.add(fn); return () => { hearing.delete(fn); }; },
    leave(group: string) { if (pointer === group) point(null); hats.delete(group); },
  });
}

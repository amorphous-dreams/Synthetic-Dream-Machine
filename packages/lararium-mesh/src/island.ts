/**
 * island — AN ISLAND NAMES A GROUP HOLDING A SPACE (lar:///ha.ka.ba/memory/rulings/who-at-island#/islands).
 *
 * `lar://<island>/t1.t2.t3/…` reads "the place, as the island I call <island> names it". The authority slot names a standpoint:
 * a GROUP (a face's fleet, its PersonaGroup; or a CabalGroup, when the space runs shared) holding a SPACE (a wiki's slug, the
 * recipe a reader runs). Each vessel runs a replica of that island as its own causal island, as of its last sync.
 *
 * THE KEY DERIVES FROM THE GROUP, NEVER FROM THE RECIPE FINGERPRINT. The fingerprint moves whenever the stack below canon moves,
 * which suits layer sharing (two stacks, two `draft`/`personal` layers) and would rename an island at every recipe edit. So the
 * fingerprint keeps guarding which replicas share a layer, and the island's stable key reads `sha256(domain, group kind, group
 * id, space slug)`: the same group running the same space names one island across every device and every recipe edit.
 *
 * THE RING HOLDS THE PERSONAGROUP (`persona-group-ring.ts`): a vessel that stood its face's identity ring reads its face's group
 * off the ring, so the island key it speaks for a space derives from the ring. A vessel that stood no ring reads the
 * VESSEL-LOCAL LABEL alone: a petname bound to a space on this vessel, carrying no key (`key: null`), which the wire carries as
 * written until a ring stands.
 *
 * WHAT IT HOLDS NO FIELD FOR: a realm (custody stays on bags), an owner, a host, a roster (the group reads as a closure over signed
 * edges elsewhere; here it rides as its sentinel id alone), a time (no form fixes a time; only a pin fixes bytes).
 *
 * Every island in a book derives from its causes (a label table, a ring's group, a cabal's group) and keys by them, so it rests in
 * temp state and never syncs: two replicas holding the same causes derive the same book (causes-cross-derivations-stay).
 */
import { sha256HexSync } from "./crypto.js";

/** The group kinds an island names: a face's own fleet, or a group shared across faces. */
export const ISLAND_GROUP_KINDS = ["persona-group", "cabal-group"] as const;
export type IslandGroupKind = (typeof ISLAND_GROUP_KINDS)[number];
/** A group, read by its kind and its sentinel id, never by a roster. */
export interface IslandGroup { readonly kind: IslandGroupKind; readonly id: string }

/** The domain tag an island key hashes under (a new derivation law names a new tag, never re-reads an old key). */
export const ISLAND_KEY_DOMAIN = "lar-island/v1" as const;
/** A group's sentinel id as the house names it (hex, or a doc id's own spelling), read as written: one word, no case folding. */
const GROUP_ID = /^[0-9A-Za-z][0-9A-Za-z_-]{0,127}$/;
/** A space slug: a wiki's slug, the recipe a reader runs. */
export const SPACE_SLUG = /^[a-z0-9][a-z0-9._-]{0,62}$/;
/** An island key as it rides the wire: 64 lowercase hex. */
export const ISLAND_KEY = /^[0-9a-f]{64}$/;

/** THE STABLE ISLAND KEY: one group holding one space. Throws on a malformed group or space (a key over a typo names no island). */
export function islandKeyOf(group: IslandGroup, space: string): string {
  if (!(ISLAND_GROUP_KINDS as readonly string[]).includes(group.kind)) throw new Error(`island-group-kind: ${String(group.kind)} names no group kind (${ISLAND_GROUP_KINDS.join(", ")})`);
  if (!GROUP_ID.test(group.id)) throw new Error(`island-group-id: ${group.id} reads no group sentinel id (one word)`);
  if (!SPACE_SLUG.test(space)) throw new Error(`island-space: ${space} reads no space slug`);
  return sha256HexSync(`${ISLAND_KEY_DOMAIN}\n${group.kind}\n${group.id}\n${space}`);
}

/**
 * An island as one reader holds it: the petname it calls the island by, the space it runs to reach it, and, where a group stands
 * behind it, that group and the stable key. A vessel-local label holds `group: null, key: null`.
 */
export interface Island {
  readonly petname: string;
  readonly space: string;
  readonly group: IslandGroup | null;
  readonly key: string | null;
}

/** The slice of a ring an island book reads: the group it holds, and the key that group names a space by. */
export interface IslandRing {
  readonly group: IslandGroup | null;
  islandKeyOf(space: string): string | null;
}

/** The islands one reader reaches: by petname (what shows) and by key (what rides the wire). */
export interface IslandBook {
  readonly islands: readonly Island[];
  /** The island a petname or a key names, or null where none stands in this book. */
  islandOf(word: string | null | undefined): Island | null;
  /** The space a reader runs to reach the island a petname or key names: hostless reads `here`; unknown reads null. */
  spaceOf(word: string | null | undefined, here?: string): string | null;
  /** The petnames this book answers to, for a refusal that names the reach. */
  petnames(): readonly string[];
}

/**
 * THE BOOK A READER HOLDS. `labels` binds petnames to spaces on this vessel (the forge's `forge` → `forge`). Where a `ring`
 * stands, each label's island takes the ring's group and the key the ring derives for its space; where none stands, the label
 * holds no key. `cabals` names shared islands (a CabalGroup holding a space), keyed by their own group, ring or no ring.
 */
export function islandBookOf(opts: {
  readonly labels: Readonly<Record<string, string>>;
  readonly ring?: IslandRing | null;
  readonly cabals?: Readonly<Record<string, { readonly space: string; readonly groupId: string }>>;
}): IslandBook {
  const own = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);
  const islands: Island[] = [];
  for (const petname of Object.keys(opts.labels).sort()) {
    const space = opts.labels[petname]!;
    const group = opts.ring?.group ?? null;
    const key = group === null ? null : opts.ring!.islandKeyOf(space);
    islands.push({ petname, space, group: key === null ? null : group, key });
  }
  for (const petname of Object.keys(opts.cabals ?? {}).sort()) {
    if (own(opts.labels, petname)) throw new Error(`island-petname-twice: ${petname} names a label and a cabal island both; a petname names one island`);
    const { space, groupId } = opts.cabals![petname]!;
    const group: IslandGroup = { kind: "cabal-group", id: groupId };
    islands.push({ petname, space, group, key: islandKeyOf(group, space) });
  }
  const byPet = new Map(islands.map((i) => [i.petname, i] as const));
  const byKey = new Map(islands.flatMap((i) => (i.key === null ? [] : [[i.key, i] as const])));
  const islandOf = (word: string | null | undefined): Island | null => {
    const w = String(word ?? "").trim();
    return byPet.get(w) ?? byKey.get(w) ?? null;
  };
  return Object.freeze({
    islands: Object.freeze(islands),
    islandOf,
    spaceOf: (word: string | null | undefined, here = "default") => (!word ? here : islandOf(word)?.space ?? null),
    petnames: () => islands.map((i) => i.petname),
  });
}

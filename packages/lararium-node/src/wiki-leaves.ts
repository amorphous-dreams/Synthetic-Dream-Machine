/**
 * wiki-leaves — EVERY WIKI LEAF THE DISK HOLDS under the owner sub-roots a face reaches (reorg §0, "Sub-roots own many",
 * operator 2026-12-09): `faces/<pet>/` and `realms/<pet>/` each name an OWNER, and each owner holds typed leaves by kind,
 * `<owner-root>/wikis/<slug>/` one or many. A founding and a wear pour each wiki leaf through INGEST into its own wiki, so the
 * reading comes from the disk itself, never from a label that a fresh house has yet to write.
 *
 * The face's daemon wiki (`faces/<pet>/wikis/daemon/`) rides the face pool's own watch, so it reads here as no extra leaf.
 * A realm's `bags/<slug>/` leaves read apart (`bagLeavesOf`), each the canon its wiki leaf rides over. Other kinds
 * (`repos/<r>.git`, …) stand for their own readers and never read as wiki leaves. A retired wiki's folder
 * (`<slug>.retired-<hex>`, `setAsideRetiredWiki`) steps aside and reads as none.
 */
import { readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { WIKI_WORD } from "@lararium/mesh/realm-prefix";
import { DAEMON_SHELF_SLUG, ENTITY_SHELVES, FACES_PROJECTION_DIR, faceSegmentRefusal, REALMS_PROJECTION_DIR } from "./bag-paths.js";

/**
 * One wiki leaf on disk: the owner kind and pet name holding it, the wiki's slug, and its folder. `malformed` marks a folder
 * whose name falls outside the slug grammar: it names no wiki, so no mint reaches it and the pour names it torn.
 */
export interface WikiLeaf {
  readonly owner: "face" | "realm";
  readonly pet: string;
  readonly slug: string;
  readonly dir: string;
  readonly malformed?: true;
}

/** A bag slug (a folder under `bags/`): dots stay, since a bag never fills an authority. A wiki slug reads the one wiki word. */
const BAG_SLUG = /^[a-z0-9][a-z0-9._-]*$/;
/** A retired wiki's folder, set aside beside the slug's fresh one. */
const RETIRED = /\.retired-[0-9a-f]+$/;

const isDir = (p: string): boolean => { try { return statSync(p).isDirectory(); } catch { return false; } };
const names = (dir: string): string[] => { try { return readdirSync(dir).sort(); } catch { return []; } };

/**
 * The wiki leaves on one owner root's `wikis/` shelf, sorted by slug. A hidden folder (`.git`) and a retired one step aside; a
 * folder whose name the slug grammar refuses still reads, marked `malformed`, so the pour names it rather than passing it by.
 */
function leavesOf(owner: WikiLeaf["owner"], pet: string, root: string, kind: "wikis" | "bags" = "wikis"): WikiLeaf[] {
  const shelf = join(root, ENTITY_SHELVES[kind]);
  return names(shelf)
    .filter((slug) => !slug.startsWith(".") && !RETIRED.test(slug) && isDir(join(shelf, slug)))
    .map((slug) => ({ owner, pet, slug, dir: resolve(shelf, slug), ...((kind === "wikis" ? WIKI_WORD : BAG_SLUG).test(slug) ? {} : { malformed: true as const }) }));
}

/**
 * THE FACE LEAF'S OWN SHELF FOR A SLUG: where a face root holds `wikis/<slug>/` on disk, that face's `<plane>/` shelf
 * (`faces/<face>/wikis`, `faces/<face>/bags`) roots the wiki's mirrors, whichever face wears, so a wiki the disk declares under a
 * face projects back into the one folder that declared it and never into a realm no face named. The first face root by name
 * answers where two hold the slug (the pour names the second leaf). Null where no face leaf stands for it (a slug outside the
 * grammar, the daemon wiki, which each face pool's own grant carries).
 */
export function faceLeafShelf(root: string, slug: string, plane: "wikis" | "bags"): string | null {
  if (!WIKI_WORD.test(slug) || slug === DAEMON_SHELF_SLUG) return null;
  const faces = join(root, FACES_PROJECTION_DIR);
  for (const face of names(faces)) {
    if (faceSegmentRefusal(face) !== null) continue;
    if (isDir(join(faces, face, ENTITY_SHELVES.wikis, slug))) return resolve(faces, face, ENTITY_SHELVES[plane]);
  }
  return null;
}

/**
 * THE WIKI LEAVES A FACE'S POUR READS under the house root `root`: each `faces/<face>/wikis/<slug>/` but the daemon wiki's
 * (its pool's watch carries that one), then each `realms/<pet>/wikis/<slug>/` under every realm root standing on disk, realm
 * by realm. `face` null (no face worn) reads the realm leaves alone. Every face of the one human belongs to every household
 * realm (operator ruling 2026-12-09); a share entry that narrows a realm wiki decides otherwise at the pour. This reads the disk alone.
 */
export function wikiLeavesOf(root: string, face: string | null): WikiLeaf[] {
  const out: WikiLeaf[] = [];
  if (face !== null && faceSegmentRefusal(face) === null) {
    out.push(...leavesOf("face", face, join(root, FACES_PROJECTION_DIR, face)).filter((l) => l.slug !== DAEMON_SHELF_SLUG));
  }
  const realms = join(root, REALMS_PROJECTION_DIR);
  for (const pet of names(realms)) {
    if (faceSegmentRefusal(pet) !== null || !isDir(join(realms, pet))) continue;
    out.push(...leavesOf("realm", pet, join(realms, pet)));
  }
  return out;
}

/**
 * THE BAG LEAVES A POUR READS under the house root `root`: each `realms/<pet>/bags/<slug>/`, a realm wiki's canon as the realm
 * holds it on disk, realm by realm. Each pours into its wiki's canon bag where the vessel grants that realm's `bags/` shelf the
 * slug's mirror (the placement the realm labels name). A face's own `bags/` shelf (its daemon canon, its kahua stage) rides the
 * face pool's watch, so it reads here as no leaf. This reads the disk alone.
 */
export function bagLeavesOf(root: string): WikiLeaf[] {
  const out: WikiLeaf[] = [];
  const realms = join(root, REALMS_PROJECTION_DIR);
  for (const pet of names(realms)) {
    if (faceSegmentRefusal(pet) !== null || !isDir(join(realms, pet))) continue;
    out.push(...leavesOf("realm", pet, join(realms, pet), "bags"));
  }
  return out;
}

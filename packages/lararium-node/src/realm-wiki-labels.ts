/**
 * realm-wiki-labels — THE WIKIS EACH REALM LABEL NAMES, FOR THE ADDRESS FOLD (lar:///ha.ka.ba/memory/rulings/a-realm-always-holds-its-own-wiki).
 *
 * `<realm>:lar:///x` and `<realm>:lar://<realm>/x` name one record for every realm this house holds. The address fold asks the island
 * book for the word `<realm>:<slug>`, and the book's own labels carry only the shipped `forge`. This module reads the house's realm
 * labels (`config/realm-labels/<pet>.json`, `readRealmLabels`) and hands the fold one (owner, slug) per wiki a label names. A label
 * NAMES a wiki and seats no one, so no seat check moves here: reach stays with the doors. It reads the shelf at each call, so a
 * label added or renamed while the island stands reads true with no restart.
 *
 * `realmWikiOwner` answers the one question the wiki cards ask: which realm holds this wiki.
 */
import { startingPlaceOf } from "@lararium/mesh/realm-label";
import { readRealmLabels } from "./realm-labels.js";
import type { RealmWord } from "@lararium/mesh/island";
import { handedWords } from "./wiki-home.js";
import { larHouseRoot } from "./vessel-paths.js";

/** One wiki a realm label names: the realm's pet name and the wiki's slug. */
export interface RealmWiki { readonly owner: string; readonly slug: string }

/** Every wiki the labels under `projections` name, one entry per (realm, wiki), in the shelf's order. */
export function realmWikiLabels(projections: string): readonly RealmWiki[] {
  return readRealmLabels(projections).flatMap((label) => label.realms.map((r) => ({ owner: label.petName, slug: r.slug })));
}

/** The realm whose label names the wiki `slug`, or null where no label does (the first label in the shelf's order wins, as placement reads). */
export function realmWikiOwner(projections: string, slug: string): string | null {
  return realmWikiLabels(projections).find((w) => w.slug === slug)?.owner ?? null;
}

/** The island's own reader: each word a realm label or a face's own shelf names, with the slug another face runs it under. The house
 *  root names the shelves, read at each call, and the pet names they carry stay on this device. */
export const houseRealmLabels = (): readonly RealmWord[] => houseWords(larHouseRoot());

/**
 * Every word one house root names: each says whether its wiki serves as the realm's starting place, and what names the realm wore.
 * A wiki gets said once: where the line that carries its id stands, the label's bare word for it stays unsaid.
 * A realm a person calls `Galley` answers as `galley`, the letters an address reads a name in; its label keeps the name as given.
 */
export function houseWords(root: string): readonly RealmWord[] {
  const labels = readRealmLabels(root);
  const handed = handedWords(root), bare = realmWikiLabels(root).filter((one) => !handed.some((full) => full.maker !== true && full.owner === one.owner && full.slug === one.slug));
  const words: readonly RealmWord[] = [...handed, ...bare];
  return words.map((word) => {
    const label = word.maker === true ? undefined : labels.find((l) => l.petName === word.owner);
    const owner = word.owner.toLowerCase();
    if (label === undefined) return { ...word, owner };
    return { ...word, owner, ...(startingPlaceOf(label) === word.slug ? { starts: true as const } : {}), ...(label.wore !== undefined ? { wore: label.wore } : {}) };
  });
}

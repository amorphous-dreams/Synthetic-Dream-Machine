/**
 * canon-floor-vector — ONE VECTOR, TWO HOSTS: the recipes both vessels compose and the canon floor each must stack under THE
 * CANON FLOOR BY PLACE (canon and TiddlyWiki's manual rest once, in the herm; ruling the-herm-answers-for-canon).
 * The mesh suite runs it in Node; the browser-node suite runs the same tiddlers through the browser package's own import of
 * the mesh, so a fork between the two derivations reads red on one side.
 */
import { CROSSROADS_DOC_URI, KAHUA_DOC_URI, LARARIUM_DOC_URI, bagUri } from "../src/lar-uris.js";
import type { WikiRecipe } from "../src/wiki-recipe.js";

export const LARARIUM = LARARIUM_DOC_URI;
export const TW5_DOCS = bagUri("tw5-docs");
export const TW5_DEV = bagUri("tw5-dev");
export const FLOOR = bagUri("floor");

export interface CanonFloorTiddler {
  readonly name: string;
  readonly recipe: WikiRecipe;
  /** The canon the wiki's floor stacks, top first, in the order `recipeFloorStack` reads it (oracle and docs included). */
  readonly floorTail: readonly string[];
  /** Bags the derived stack must never hold. */
  readonly never: readonly string[];
}

const HERMS = [LARARIUM, TW5_DOCS, TW5_DEV];

export const CANON_FLOOR_VECTOR: readonly CanonFloorTiddler[] = [
  { name: "the herm wiki", recipe: { wikiSlug: "herm" }, floorTail: [...HERMS, FLOOR], never: [] },
  { name: "a plain wiki", recipe: { wikiSlug: "plain" }, floorTail: [FLOOR], never: HERMS },
  { name: "a wiki with a library", recipe: { wikiSlug: "corpus", libraryBags: [bagUri("elyncia")] }, floorTail: [bagUri("elyncia"), FLOOR], never: HERMS },
  { name: "the lararium wiki, over its own canon", recipe: { wikiSlug: "lararium" }, floorTail: [LARARIUM, FLOOR], never: [TW5_DOCS, TW5_DEV] },
  { name: "the daemon wiki, bare (the browser vessel's daemon recipe)", recipe: { wikiSlug: "daemon" }, floorTail: [FLOOR], never: HERMS },
  {
    name: "the daemon wiki, composed (kahua stage and crossroads, as daemon-vm-core lays it on both vessels)",
    recipe: { wikiSlug: "daemon", libraryBags: [KAHUA_DOC_URI, CROSSROADS_DOC_URI] },
    floorTail: [KAHUA_DOC_URI, CROSSROADS_DOC_URI, FLOOR],
    never: HERMS,
  },
];

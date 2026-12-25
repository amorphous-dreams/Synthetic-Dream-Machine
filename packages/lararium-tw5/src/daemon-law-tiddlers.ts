/**
 * daemon-law-tiddlers — the law index's filters and the names of its pin set, which ships as a shadow in the house skin
 * (`tiddlers-lararium/config-law-pins.tid`), so the herm holds it as every wiki does.
 *
 * THE LAW INDEX DERIVES FROM CANON. {@link LAW_FILTER} names the law: every root meme under a bag's `api/` tree (the trees
 * that state law and travel as specifications, lar:///ha.ka.ba/lares/README #/infrastructure-map), sorted by title. It stands
 * here as house configuration, never as a wiki record a seat could edit. {@link LAW_PINS_TITLE} names the pin set, a
 * TiddlyWiki filter whose titles head the index (seeded: the boot seed, then the Mu family). A plain title list reads as a
 * filter too, so a pin stands as one `[[title]]` run and an unpin as one `-[[title]]` run.
 *
 * ONLY CANON PRINTS. Every surface reads the index into an agent's context, so an entry stands only where the record the wiki
 * answers for its title rests in a canon layer ({@link LAW_CANON_BAG_PATTERN}: the oracle floor, the system canon bags) and
 * its title reads as one `lar:` address with no whitespace ({@link LAW_TITLE_PATTERN}). A record a face writes into its
 * working layer, a law title included (its copy shadows the canon record), never reaches the index; a pin naming one
 * prints nothing. The pin set itself may rest in the working layer: it orders canon law and adds none.
 *
 * {@link LAW_INDEX_FILTER} calls `lares.law`, which composes the two: the canon pins first, then the canon law the pins left out.
 * Every surface that offers the index (`lares law index`, the MCP seat's `law_index`, the SessionStart wake) runs that one call; the
 * function reads from the filters carrier as the stack seats it (`house-filters`), so a layer above re-seats it as it re-seats any carrier.
 *
 * WHY A CONFIG TIDDLER AND NOT A `pin` FIELD. A field on a law meme patches house canon: the canon layer takes no put
 * (promotion-only), and a copy-up into the working layer would shadow the law's text with a copy the index then withholds.
 * The pin set stands apart from every law meme, holds the pins in order, and a pin lands in the herm's shared
 * working layer over that shadow: the law rests in the herm, and one order serves every face.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/daemon-law-tiddlers
 */

/** The pin set: a filter whose titles head the law index, in its own order. */
export const LAW_PINS_TITLE = "$:/config/lares/law/pins";

/** The boot seed: the constitution every surface's seed points to. */
export const LAW_BOOT_SEED = "lar:///ha.ka.ba/lares/api/noosphere-boot";
/** The Mu family's root; its members rest beneath it. */
export const LAW_MU_ROOT = "lar:///ha.ka.ba/lares/api/mu";

/** The layers a law entry's record may rest in: the oracle floor and the system canon bags (`SYSTEM_CANON_SLUGS`). */
export const LAW_CANON_BAG_PATTERN = "^lar:///ha\\.ka\\.ba/bags/(floor|lares|lararium)$";

// The filters read as calls: the function bodies stand in the canon carrier `lar:///ha.ka.ba/lares/api/filters` (what makes a
// title law, the pin order, the canon guard), and every surface runs these calls, so no reader carries a copy.
/** The pins that stand as canon law, in the pin set's order: a pin orders the law and adds none. */
export const LAW_PINS_FILTER = "[lares.law.pins[]]";
/** The index: the canon pins first, then the canon law they left out. */
export const LAW_INDEX_FILTER = "[lares.law[]]";
/** Whether one title stands as canon law: the title kept where the index holds it. */
export const lawStandsFilter = (uri: string): string => `[lares.law[]match[${uri}]]`;

/**
 * wire-names — the names our wire shapes answer by, and nothing else: no import, no logic, so a page on the main thread
 * reads them without loading the mesh (`@lararium/mesh/wire-names`).
 *
 * ONE OWNER PER NAME. Each producer module re-exports its name from here (the genesis seed from `genesis-doc`, the arrival
 * descriptor from the node's `pronaos-adapter`, the floor shapes from `floor-manifest`, `floor-answer`, `floor-pin` and
 * `floor-announcement`), so a rename moves the page and the producer together. Every name reads as a shape, never a
 * version: a reader refuses any other name, a counter-suffixed one among them.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/w26-floor-lane#/the-vessel-pin
 */

/** The plain-data genesis seed's shape name (`genesis/seed.json`). */
export const GENESIS_SEED_FORMAT = "lararium-genesis-seed" as const;
/** The arrival descriptor's shape name (`/.well-known/lar`). */
export const ARRIVAL_FORMAT = "lar-arrival" as const;
/** The floor manifest's shape name: one word, `floor-manifest`, across its format, its mime and its seed blob id. */
export const FLOOR_MANIFEST_FORMAT = "lararium-floor-manifest" as const;
/** The porch's floor answer (`GET /floor/<Nexus AID>`). */
export const FLOOR_ANSWER_FORMAT = "lararium-floor-answer" as const;
/** A place's accept on a Nexus's floor (`<daemon bag>/floor/accept/<Nexus AID>`). */
export const FLOOR_PIN_KIND = "floor-accept" as const;
/** The seed the place last followed at a Nexus (`<daemon bag>/floor/followed/<Nexus AID>`), beside its accept. */
export const FLOOR_FOLLOWED_KIND = "floor-followed" as const;
/** One boot's attempt on a staged floor (`<daemon bag>/floor/attempt/<Nexus AID>`), by the boot's identity. */
export const FLOOR_ATTEMPT_KIND = "floor-attempt" as const;
/** A boot's settlement of a staged floor (`<daemon bag>/floor/settle/<Nexus AID>`): committed at par, or reverted with its cause. */
export const FLOOR_SETTLE_KIND = "floor-settle" as const;
/** A floor's signed announcement body. */
export const FLOOR_ANNOUNCEMENT_KIND = "floor-announcement" as const;

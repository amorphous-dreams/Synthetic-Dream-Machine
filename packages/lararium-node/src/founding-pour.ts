/**
 * founding-pour — WHAT A FACE'S POUR DID, leaf by leaf (reorg §0, the founding law: a founding and `persona new` ingest every
 * wiki leaf under the face's root and under each realm root it belongs to). The vessel reads each leaf's catch-up as it ran
 * (`CatchUpOutcome`) and names each leaf it could not pour, so a pour that failed or refused never reads as success: the
 * custody door hands the outcome back on a settled wear, and the CLI answers by it.
 *
 * A leaf reads one of four ways: POURED (its catch-up ran; the reading counts what landed, what the island refused and what
 * stood off), FAILED (the catch-up faulted, or the leaf could not take a watch), UNHELD (the house holds no wiki for its slug:
 * the leaf names the ruled mint road and the house mints nothing by itself), or OUTSIDE (the face holds no seat in that
 * realm's wiki, read off the realm label and the face's seats before any watch arms, or the island refused the wave by its cap:
 * the leaf belongs to another face's pour).
 */
import type { PourReading } from "./ingest-scan.js";
import type { CatchUpOutcome } from "./watch-core.js";

/** One leaf's pour. `leaf` names its folder under the house root (`faces/<pet>/`, `realms/<pet>/wikis/<slug>`). */
export interface LeafPour {
  readonly leaf: string;
  readonly slug?: string;
  readonly reading?: PourReading;
  readonly failed?: string;
  readonly unheld?: string;
  readonly outside?: string;
}

/** Every leaf of one face's pour. */
export interface PourOutcome { readonly leaves: readonly LeafPour[] }

/**
 * The road a leaf whose slug names no wiki on this house takes to one. A realm whose pet name matches the slug (each realm a
 * founding meets: kahu, herm, forge, library) takes a bare `wiki init <slug>`, which labels the realm by that slug; `realm=`
 * reads an existing label and refuses `realm-unnamed` on a fresh house. The leaf pours at the face's NEXT MOUNT: a wear that
 * turns to the face, or the wear back each `persona new` makes; a wear onto the face already worn remounts nothing.
 */
const NEXT_MOUNT = "and the leaf pours at the face's next mount (a wear that turns to it; a wear onto the face already worn remounts nothing)";
export function mintRoadOf(leaf: { readonly owner: "face" | "realm"; readonly pet: string; readonly slug: string }): string {
  if (leaf.owner === "face") return `no wiki "${leaf.slug}" stands on this house; wear this face and run \`lares wiki init ${leaf.slug}\`, ${NEXT_MOUNT}`;
  return leaf.pet === leaf.slug
    ? `no wiki "${leaf.slug}" stands on this house; wearing a face of this realm, \`lares wiki init ${leaf.slug}\` mints it and labels the realm by its slug, ${NEXT_MOUNT}`
    : `no wiki "${leaf.slug}" stands on this house; \`lares wiki init ${leaf.slug} realm=${leaf.pet}\` mints it in this realm, ${NEXT_MOUNT}`;
}

const NO_RECIPE = /\bno-such-bag\b/;
const CAP_DENIED = /\bcap-denied\b/;

/**
 * ONE LEAF'S POUR, read off its catch-up: a fault or a wave the island refused for want of a wiki reads UNHELD (naming
 * `mintRoad`), a wave refused by the cap reads OUTSIDE, any other fault reads FAILED, and a catch-up that ran reads its counts.
 */
export function leafPourOf(leaf: string, slug: string | undefined, caught: CatchUpOutcome, mintRoad?: string): LeafPour {
  const at = { leaf, ...(slug !== undefined ? { slug } : {}) };
  const unheld = (why: string): LeafPour => ({ ...at, unheld: mintRoad ?? why });
  if (!caught.ran) return NO_RECIPE.test(caught.why) ? unheld(caught.why) : { ...at, failed: caught.why };
  const reading = caught.reading;
  const refusal = reading?.waveRefused;
  if (refusal !== undefined) {
    if (refusal.reason === "no-such-bag" || NO_RECIPE.test(refusal.why)) return unheld(refusal.why);
    if (refusal.reason === "cap-denied" || CAP_DENIED.test(refusal.why)) return { ...at, outside: `this face holds no seat in that wiki (${refusal.why})` };
  }
  return { ...at, ...(reading !== null ? { reading } : {}) };
}

/**
 * WHETHER THE WORN FACE BELONGS TO A REALM LEAF'S WIKI, read off the realm label and the face's seats, before any watch arms:
 * the realm ids the leaf's wiki stands under (its label's id, and each realm the vessel's ledger binds its slug to) and whether
 * the ledger seats this face in one of them. A wiki some realm already holds, with no seat for this face in any, belongs to
 * another face's pour: the leaf reads OUTSIDE and takes no watch, never torn. A wiki no realm holds yet answers null and pours,
 * so a leaf whose slug names no wiki still names its mint road; a seated face answers null and pours its leaf.
 */
export function realmLeafOutside(
  leaf: string,
  slug: string,
  realmIds: readonly (string | null | undefined)[],
  seated: (realmId: string) => boolean,
): LeafPour | null {
  const held = [...new Set(realmIds.filter((id): id is string => typeof id === "string" && id.length > 0))];
  if (held.length === 0 || held.some(seated)) return null;
  return { leaf, slug, outside: `another face's realm holds "${slug}" and this face holds no seat there; a share seats it` };
}

/** What the CLI answers from an outcome: whether the pour stands whole, what it landed, and each reason it does not. */
export interface PourVerdict {
  readonly whole: boolean;
  readonly landed: number;
  readonly leaves: number;
  readonly outside: number;
  readonly why: readonly string[];
}

/**
 * THE VERDICT ON A POUR: whole only where no leaf failed, none stands unheld, and no leaf's island refused a carrier, refused
 * its wave, left a carrier standing off or answered none for one. A leaf outside the face's realms counts apart and fails nothing.
 */
export function pourVerdict(outcome: PourOutcome): PourVerdict {
  const why: string[] = [];
  let landed = 0, outside = 0;
  for (const l of outcome.leaves) {
    if (l.outside !== undefined) { outside++; continue; }
    if (l.failed !== undefined) { why.push(`${l.leaf}: the pour failed (${l.failed})`); continue; }
    if (l.unheld !== undefined) { why.push(`${l.leaf}: ${l.unheld}`); continue; }
    const r = l.reading;
    if (r === undefined) continue;
    landed += r.landed;
    if (r.waveRefused !== undefined) why.push(`${l.leaf}: the island refused the wave (${r.waveRefused.why})`);
    if (r.refused.length > 0) why.push(`${l.leaf}: ${r.refused.length} carrier(s) refused (${r.refused.slice(0, 3).map((c) => `${c.uri}: ${c.why}`).join("; ")}${r.refused.length > 3 ? "; …" : ""})`);
    if (r.standsOff.length > 0) why.push(`${l.leaf}: ${r.standsOff.length} carrier(s) stand off (\`lares shore\` names each)`);
    if (r.unanswered > 0) why.push(`${l.leaf}: ${r.unanswered} carrier(s) took no answer`);
  }
  return { whole: why.length === 0, landed, leaves: outcome.leaves.length, outside, why };
}

/** Read an outcome back off a custody answer's JSON, or null where it carries none. */
export function pourOutcomeOf(raw: unknown): PourOutcome | null {
  const leaves = (raw as { leaves?: unknown } | null)?.leaves;
  if (!Array.isArray(leaves)) return null;
  return { leaves: leaves.filter((l): l is LeafPour => l !== null && typeof l === "object" && typeof (l as { leaf?: unknown }).leaf === "string") };
}

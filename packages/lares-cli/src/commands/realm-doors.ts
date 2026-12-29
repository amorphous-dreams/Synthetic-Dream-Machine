/**
 * realm-doors — what `lares realm` and `lares wiki init` read of the house and the vessel for a realm: the local labels' home, the
 * vessel's working layer seat (the canon realm ids its ledger binds, and whether any vessel answers at all), and the two placements a
 * mint makes (into an existing realm, or the wiki's own realm under its slug). Apart from the verbs, so a door that places a wiki
 * reads no realm flag.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/cabal-realm#/the-working-layer
 */
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  ensureRealmLabel, FACES_PROJECTION_DIR, findRealmLabel, labelledRelations, larHouseRoot, placeInRealm, readFaceLabel,
  RealmRefused, setAsideRetiredWiki, type RealmEnsured, type RealmLabel,
} from "@lararium/node";
import { vesselDid } from "../env.js";
import { readFault, readRefusal, type HouseReading } from "../house-reading.js";
import { runVerb } from "../verb-call.js";
import { summaryOutput } from "../verb-result.js";

/** What the vessel answered a wiki's seat: `seated`, else how the house read. */
export interface RealmSeat { readonly house: "seated" | HouseReading }

/** What `lares realm` reads, injectable for a scratch house. */
export interface RealmDoors {
  /** The house's projections home. */
  projections(): string;
  /** Ask the vessel a wiki's working layer seat (`working-layer-seat`). */
  seat(slug: string): Promise<RealmSeat>;
  /** The words the vessel's catalog holds wikis under (`list-wikis`): each slug, and for a wiki another face handed over the word its
   *  maker chose, since a household realm keeps it by that word. Null where no vessel answers. */
  wikis(): Promise<readonly string[] | null>;
  out(line: string): void;
  err(line: string): void;
}

/** Every word a `list-wikis` answer names a wiki by: its slug, and the word a handed wiki's maker chose. */
export const heldWords = (wikis: readonly unknown[]): string[] =>
  wikis.flatMap((w) => { const { slug, word } = (w ?? {}) as { slug?: unknown; word?: unknown }; return [slug, word].filter((one): one is string => typeof one === "string"); });

/** The doors over the house LAR_ROOT names. */
export const LIVE_REALM_DOORS: RealmDoors = {
  projections: () => larHouseRoot(),
  seat: async (slug) => {
    try {
      const r = await runVerb("working-layer-seat", { slug }, await vesselDid());
      return { house: r.status === "error" ? readRefusal(r.errorMessage ?? "", r.refusal?.reason) : "seated" };
    } catch (e) {
      return { house: readFault(e) };
    }
  },
  wikis: async () => {
    try {
      const r = await runVerb("list-wikis", {}, await vesselDid());
      if (r.status === "error") return null;
      const out = summaryOutput(r) as { wikis?: unknown } | null;
      return Array.isArray(out?.wikis) ? heldWords(out.wikis) : null;
    } catch {
      return null;
    }
  },
  out: (line) => console.log(line),
  err: (line) => console.error(line),
};

/** The pet names the house's faces wear: each face root's folder and each face label's pet name. */
export function houseFaceNames(projections: string): string[] {
  const names = new Set<string>();
  try {
    for (const n of readdirSync(join(projections, FACES_PROJECTION_DIR))) {
      try { if (statSync(join(projections, FACES_PROJECTION_DIR, n)).isDirectory()) names.add(n.normalize("NFC")); } catch { /* left since the listing */ }
    }
  } catch { /* no faces plane yet */ }
  for (const relation of labelledRelations(projections)) {
    const label = readFaceLabel(relation, projections);
    if (label !== null && label.petname.trim() !== "") names.add(label.petname.normalize("NFC"));
  }
  return [...names];
}

/**
 * PLACE A WIKI IN A NAMED REALM: the label takes the slug (and its canon bag), regrouping it from any other label. Throws {@link RealmRefused} by name (an unnamed realm, a private slug).
 */
export async function placeWikiInRealm(doors: RealmDoors, slug: string, petName: string): Promise<RealmLabel> {
  const projections = doors.projections();
  if (findRealmLabel(projections, petName) === null) throw new RealmRefused("realm-unnamed", `no realm on this house wears the pet name ${JSON.stringify(petName)}: \`lares realm list\` names them, and \`lares realm move <slug> to=${petName}\` gathers a wiki into a new one`);
  return placeInRealm(projections, petName, { slug });
}

/** THE RETIRED FOLDER STEPS ASIDE: the workspace mirror folder of the wiki the worn face meant moves by rename, never deleted (null: nothing to move). */
export function setAsideWikiFolder(doors: RealmDoors, slug: string, worn: string | null): { readonly from: string; readonly to: string } | null {
  return setAsideRetiredWiki(doors.projections(), slug, worn);
}

/** THE DEFAULT AT MINT: a wiki minted with no `realm=` takes its own realm label under its slug (or the collision rule's name);
 *  a wiki some label already holds keeps it. */
export async function ensureWikiRealm(doors: RealmDoors, slug: string): Promise<RealmEnsured> {
  return ensureRealmLabel(doors.projections(), slug);
}

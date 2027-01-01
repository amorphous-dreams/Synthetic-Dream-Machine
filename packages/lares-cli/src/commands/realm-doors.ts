/**
 * realm-doors — what `lares realm` reads of the house and the vessel for a realm: the local labels' home and the words its catalog holds.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/cabal-realm#/the-working-layer
 */
import { larHouseRoot, setAsideRetiredWiki } from "@lararium/node";
import { vesselDid } from "../env.js";
import { runVerb } from "../verb-call.js";
import { summaryOutput } from "../verb-result.js";

/** What `lares realm` reads, injectable for a scratch house. */
export interface RealmDoors {
  /** The house's projections home. */
  projections(): string;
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

/** THE RETIRED FOLDER STEPS ASIDE: the workspace mirror folder of the wiki the worn face meant moves by rename, never deleted (null: nothing to move). */
export function setAsideWikiFolder(doors: RealmDoors, slug: string, worn: string | null): { readonly from: string; readonly to: string } | null {
  return setAsideRetiredWiki(doors.projections(), slug, worn);
}

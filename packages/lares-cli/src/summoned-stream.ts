/**
 * summoned-stream — THE STREAM A SUMMONS STARTED THIS PROCESS UNDER (the
 * carrier lar:///engine.msg.lands). The host launch cap (`tools/summon-launch.mjs`) sets `LARES_SUMMONED` to the summoned Spirit's pet, so a summoned process's
 * `lares msg` lands on its Spirit's one stream with none named, and a summons it runs forks off that
 * stream's head. A stream reads its Spirit's pet by the pet-name grammar (spirit-names-lose-the-hash). Null where no
 * summons started the process, or the word reads no pet.
 */
import { readStream } from "@lararium/tw5/stream-entries";

export function summonedStream(env: Readonly<Record<string, string | undefined>>): string | null {
  const word = (env["LARES_SUMMONED"] ?? "").trim();
  const [pet, wake, ...extra] = word.split("@");
  if (!pet || readStream(pet) === null || extra.length || (wake !== undefined && !WAKE.test(wake))) return null;
  return pet;
}

/**
 * THE WAKE'S ADDRESS, ABSOLUTE WHERE IT CROSSES (ah.finds.its-stream). A wake record by any slug (a summons's launch hash, kilo's
 * `owed-<key>`, wake.speaks.the-nouns), led by the recipe that holds it: `<recipe>:lar:///ha.ka.ba/memory/wake/<slug>`. A
 * hostless title resolves relative to the reader's recipe; a wake crosses from the wiki it rests in to a body in a place, so the
 * launch names its wiki (`forge:` for every wake the forge launches) and the body reads it there, searching no other wiki. A bare
 * title still reads, relative, as it did before the launch named its wiki.
 */
const WAKE = /^(?:([a-z][a-z0-9-]{0,62}):)?(lar:\/\/\/ha\.ka\.ba\/memory\/wake\/[a-z0-9][a-z0-9-]{0,63})$/;

/** The wake this body woke under: its title and the recipe the launch named for it (null where the launch named none). */
export function summonedWake(env: Readonly<Record<string, string | undefined>>): { readonly title: string; readonly recipe: string | null } | null {
  if (summonedStream(env) === null) return null;
  const m = WAKE.exec((env["LARES_SUMMONED"] ?? "").trim().split("@")[1] ?? "");
  return m === null ? null : { title: m[2]!, recipe: m[1] ?? null };
}

/** The wake's title carried alongside the pet; null where the body names its pet alone (no forge wake started it) or the value reads malformed. */
export function summonedBreath(env: Readonly<Record<string, string | undefined>>): string | null {
  return summonedWake(env)?.title ?? null;
}

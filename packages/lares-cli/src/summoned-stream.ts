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

/** A wake record by any slug: a summons's launch hash, kilo's `owed-<key>` (wake.speaks.the-nouns). */
const WAKE = /^lar:\/\/\/ha\.ka\.ba\/memory\/wake\/[a-z0-9][a-z0-9-]{0,63}$/;

/** The wake carried alongside the pet; null where the body names its pet alone (no forge wake started it) or the value reads malformed. */
export function summonedBreath(env: Readonly<Record<string, string | undefined>>): string | null {
  if (summonedStream(env) === null) return null;
  return (env["LARES_SUMMONED"] ?? "").trim().split("@")[1] ?? null;
}

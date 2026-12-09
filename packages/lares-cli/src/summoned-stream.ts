/**
 * summoned-stream — THE STREAM A SUMMONS STARTED THIS PROCESS UNDER (lar:///ha.ka.ba/kahua/memory/course/comms-ux-enacts landing
 * 17). The host launch cap (`tools/summon-launch.mjs`) sets `LARES_SUMMONED` to the summoned Spirit's pet, so a summoned process's
 * `lares msg` (and the seat's `msg`) lands on its Spirit's one stream with none named, and a summons it runs forks off that
 * stream's head. A stream reads its Spirit's pet alone: a `#<n>` reads no stream (spirit-names-lose-the-hash). Null where no
 * summons started the process, or the word reads no pet.
 */
import { readStream } from "@lararium/tw5/stream-entries";

export function summonedStream(env: Readonly<Record<string, string | undefined>>): string | null {
  const word = (env["LARES_SUMMONED"] ?? "").trim();
  return word !== "" && readStream(word) !== null ? word : null;
}

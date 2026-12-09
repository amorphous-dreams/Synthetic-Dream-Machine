/**
 * summoned-stream — THE STREAM A SUMMONS STARTED THIS PROCESS UNDER (lar:///ha.ka.ba/kahua/memory/course/comms-ux-enacts landing
 * 17). The host launch cap (`tools/summon-launch.mjs`) sets `LARES_SUMMONED` to the summons tag, so a summoned process's
 * `lares msg` (and the seat's `msg`) lands on its Spirit's one stream with none named, and a summons it runs forks off that
 * stream's head. A stream reads its Spirit's pet alone (never `#<n>`): the stream answered is the tag's pet. Null where no
 * summons started the process, or the tag reads no pet.
 *
 * The tag still carries a `#<n>` until the summons cut (spirit-names-lose-the-hash slice 2) mints a bare pet; this reader takes
 * the pet before it, the one place a summons tag meets the stream law.
 */
import { readStream } from "@lararium/tw5/stream-entries";

export function summonedStream(env: Readonly<Record<string, string | undefined>>): string | null {
  const word = (env["LARES_SUMMONED"] ?? "").trim().replace(/#[A-Za-z0-9_-]+$/, "");
  return word !== "" && readStream(word) !== null ? word : null;
}

/**
 * `lares vessel release <documentId> [keep=true|fresh=true]` — THE HAND'S RELEASE OF ONE QUARANTINED ID, a write with a door of
 * its own (`read` inspects and starts nothing).
 *
 *   (bare)    returns the quarantined bytes under the id; the next stand probes them again.
 *   keep=true    ends the hold and keeps whatever stands under the id; the moved-aside copy rests where it lies.
 *   fresh=true   starts a plane no sibling carries empty under its own name; the bytes stay aside.
 *
 * THE HAND KEEPS ONLY ITS WORD (operator ruling 2026-12-18). The release rests one ask (the id, the act) beside the store's
 * `.engine-falls` record and answers on Iris's owed band; it opens no store and moves no doc dir, quarantine byte or manifest.
 * The vessel's next stand acts the ask under its own store claim, before any id opens, and burns it (`actReleaseAsks`).
 * Through the host shim a standing container refuses before anything runs, naming the stop.
 */
import { askQuarantineRelease, type QuarantineReleaseAct } from "@lararium/node";
import { larDataDir } from "../env.js";
import { emit } from "../render.js";
import type { ParsedArgs } from "../parse-args.js";

export const RELEASE_USAGE = "lares vessel release <documentId> [keep=true|fresh=true]";

/** `args` with the sub-door name already consumed: `positional[0]` names the id. */
export async function cmdRelease(given: ParsedArgs): Promise<number> {
  // A hand act answers in prose; `json=true` answers the envelope.
  const args = given;
  if (args.options["root"]) process.env["LAR_ROOT"] = args.options["root"];
  const documentId = args.positional[0];
  if (documentId === undefined || args.positional.length > 1) {
    console.error(`usage: ${RELEASE_USAGE} (\`lares vessel read\` lists the held ids)`);
    return 2;
  }
  const keep = args.flags["keep"] === true;
  const fresh = args.flags["fresh"] === true;
  if (keep && fresh) {
    console.error(`lares vessel release: name one act at a time, keep=true or fresh=true (${RELEASE_USAGE})`);
    return 2;
  }
  const act: QuarantineReleaseAct = keep ? "kept" : fresh ? "fresh" : "restored";
  const storageDir = larDataDir();
  // THE HAND KEEPS ONLY ITS WORD: the ask rests beside the store, and the vessel's next stand acts it under its own claim.
  const r = askQuarantineRelease(storageDir, documentId, act);
  emit(args, {
    ok: r.ok,
    data: { documentId, act, ...r } as unknown as Record<string, unknown>,
    ...(r.ok ? {} : { error: { code: "refused", message: r.why } }),
    human: () => r.ok
      ? console.log(`<<~ has name=\`${documentId}\` params=\`band/owed act/${act} ~ the vessel acts this release at its next stand; no store byte moved now\`>>\n<<~ lares vessel stand>>`)
      : console.error(`lares vessel release: ${r.why}`),
  });
  return r.ok ? 0 : 2;
}

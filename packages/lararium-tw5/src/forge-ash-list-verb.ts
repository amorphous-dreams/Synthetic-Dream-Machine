/**
 * forge-ash-list-verb — `forge-ash-list`, the reactor behind `lar:///forge.law.ash-list`.
 *
 * It reads the shard records through the filter door (so the caller's reader view gates them) and pages the answer through
 * the filter door's own page law (so a long list rides whole across cursors). It writes nothing.
 *
 * Meme: lar:///forge.law.ash-list
 */

import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { VerbReactor } from "./verb-dispatcher.js";
import { makeWikiFilterReactor, type TiddlerVerbOptions } from "./tiddler-verbs.js";
import { pageFilterAnswer, WIKI_ANSWER_BYTES_MAX, type FilterEntry } from "./filter-page.js";
import { forgeAshList, FORGE_ASH_BLIND, FORGE_SHARD_PREFIX, type ForgeShard } from "./forge-ash-list.js";
import type { CallSeat } from "./modules/call.js";

export const FORGE_ASH_LIST_ADDRESS = "lar:///forge.law.ash-list";

/** The law's seat in the call registry. */
export const FORGE_CALL_SEATS: Readonly<Record<string, CallSeat>> = Object.freeze({ [FORGE_ASH_LIST_ADDRESS]: { verb: "forge-ash-list" } });

export function makeForgeAshListReactor(opts: TiddlerVerbOptions): VerbReactor {
  const filter = makeWikiFilterReactor(opts);
  return async (args, ctx) => {
    // The shards rest in the forge realm's own wiki; the call speaks no other, and a direct ask may name one (a test's own wiki).
    const recipe = typeof args["recipe"] === "string" && args["recipe"] !== "" ? args["recipe"] : "forge";
    const shards: ForgeShard[] = [];
    let after: string | null = null;
    let withheld = 0;
    do {
      const page: Record<string, unknown> = await filter({
        recipe, filter: `[prefix[${FORGE_SHARD_PREFIX}]has[cid]]`, fields: ["tends", "reads"],
        maxBytes: WIKI_ANSWER_BYTES_MAX, ...(after === null ? {} : { after }),
      }, ctx) as Record<string, unknown>;
      for (const { title, fields } of (page["entries"] ?? []) as FilterEntry[]) {
        shards.push({ path: title.slice(FORGE_SHARD_PREFIX.length), ...fields });
      }
      withheld = Number(page["withheld"] ?? 0);
      after = (page["next"] ?? null) as string | null;
    } while (after !== null);
    // NO SHARDS IS NO VERDICT: an empty list would read as a clean forge.
    if (shards.length === 0) {
      throw new VerbRefusal("forge-shards-absent", `forge-shards-absent: no shard record under ${FORGE_SHARD_PREFIX} in the wiki ${recipe}, so the law judged nothing; land them from the checkout (\`node tools/forge-shards.mjs land\`).`);
    }
    const page = pageFilterAnswer(forgeAshList(shards), {
      after: typeof args["after"] === "string" ? args["after"] : null,
      ...(args["limit"] === undefined ? {} : { limit: Number(args["limit"]) || 1 }),
    });
    return {
      recipe, shards: shards.length, ash: page.titles, total: page.total, next: page.next, asOf: page.asOf,
      ...(withheld > 0 ? { withheld } : {}),
      blind: FORGE_ASH_BLIND,
    };
  };
}

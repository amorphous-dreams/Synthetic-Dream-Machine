/**
 * floor-judge-cap — the island cap that lends the work floor's judge role (lar:///engine.floor.paces).
 *
 * The floor's ledger lives in the herm wiki, and every island that mounts herm hears its changes: the vessel's own herm
 * island, and any browser view or session surface open on it. Every island VM sets `$tw.node` and `$tw.browser` null, so no
 * TW5 platform check tells them apart. The vessel does, by capability: it grants `floorJudge` in the manifest of its own
 * herm island alone (`IslandGrants.floorJudge`, `VesselResidencyConfig.floorJudgeSlugs`). This cap carries that grant into
 * the wiki as `$tw.lares.floorJudge`, which kilo's `floor` pass reads at every change; on lending, where the wiki's kilo
 * pointer names `floor`, it judges the asks that arrived before the grant stood, and at teardown it withdraws the grant. An
 * island granted nothing lends nothing and judges nothing.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/floor-judge-cap
 */
import { ASK_PREFIX, FLOOR_PASS, floorPass } from "./floor-ledger.js";
import { ledgerWikiOf, type FloorTw5Wiki } from "./floor-wiki.js";
import { passesOf, KILO_POINTER } from "./kilo-place.js";
import type { IslandCap } from "./island-caps.js";

/** Lend the floor's judge role where the island's context carries the vessel's grant; withdraw it at teardown. */
export function hasFloorJudge(): IslandCap {
  return {
    name: "floor-judge",
    onEa(ctx) {
      if (!ctx.floorJudge || !ctx.tw5?.ready) return;
      const tw = ctx.tw5.$tw as { wiki?: FloorTw5Wiki; lares?: Record<string, unknown> };
      tw.lares ??= {};
      tw.lares["floorJudge"] = true;
      // The asks that arrived before the grant stood got heard and left unjudged; one pass judges them now. The grant picks
      // the judge and the pointer names the pass: a wiki whose pointer names no `floor` judges nothing.
      if (tw.wiki) {
        const ledger = ledgerWikiOf(tw.wiki);
        if (passesOf(ledger.get(KILO_POINTER)).has(FLOOR_PASS)) floorPass(ledger, ledger.titles(ASK_PREFIX));
      }
      return () => { if (tw.lares?.["floorJudge"] === true) delete tw.lares["floorJudge"]; };
    },
  };
}

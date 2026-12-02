/**
 * floor-judge-cap — the island cap that lends the work floor's judge role (lar:///ha.ka.ba/lares/afford/engine.floor.paces;
 * lar:///ha.ka.ba/kahua/memory/work/floor-in-the-wiki, "Ruling on step 4's fork").
 *
 * The floor's ledger lives in the herm wiki, and every island that mounts herm hears its changes: the vessel's own herm
 * island, and any browser view or session surface open on it. Every island VM sets `$tw.node` and `$tw.browser` null, so no
 * TW5 platform check tells them apart. The vessel does, by capability: it grants `floorJudge` in the manifest of its own
 * herm island alone (`IslandGrants.floorJudge`, `VesselResidencyConfig.floorJudgeSlugs`). This cap carries that grant into
 * the wiki as `$tw.lares.floorJudge`, which the floor module reads at every pass; on lending it judges the asks that arrived
 * before the grant stood, and at teardown it withdraws the grant. An island granted nothing lends nothing and judges nothing.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/floor-judge-cap
 */
import { ASK_PREFIX, floorPass } from "./floor-ledger.js";
import { ledgerWikiOf, type FloorTw5Wiki } from "./modules/floor.js";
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
      // The asks that arrived before the grant stood got heard and left unjudged; one pass judges them now.
      if (tw.wiki) {
        const ledger = ledgerWikiOf(tw.wiki);
        floorPass(ledger, ledger.titles(ASK_PREFIX));
      }
      return () => { if (tw.lares?.["floorJudge"] === true) delete tw.lares["floorJudge"]; };
    },
  };
}

/**
 * page-panels — THE HOUSE'S OWN PANELS ON A PAGE: the wiki switcher, the personas, the follows, the approvals and the hand acts.
 *
 * Each panel's templates seed the page's shadows once the wiki stands, and each reads one volatile `$:/temp/lares/…` tiddler. The vessel
 * holds what those tiddlers say, so it paints them by a verb placed in this page's wiki; nothing here reads a vault, a catalog or a
 * circle, and nothing painted reaches a layer that saves.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/page-island
 */
import type { WikiBehaviorOptions } from "./wiki-behavior.js";
import { HULLS_TS_ONLY } from "@lararium/mesh/flow";
import { seedDaemonProtocol } from "./daemon-protocol-seed.js";
import { makeSwitcherStateReactor } from "./daemon-ui-tiddlers.js";
import { makePersonaStateReactor } from "./daemon-persona-tiddlers.js";
import { makePromoteStateReactor } from "./promote-ui-tiddlers.js";
import { makeHandStateReactor } from "./daemon-hand-tiddlers.js";
import { renderCircle } from "./circle-verbs.js";

/** Seed the panels in this page's wiki, and seat the verbs the vessel paints them by. */
export const seatPagePanels: NonNullable<WikiBehaviorOptions["verbs"]> = (registry, ctx) => {
  seedDaemonProtocol(ctx.tw5, HULLS_TS_ONLY);
  registry.register("switcher-state", makeSwitcherStateReactor(ctx.tw5));
  registry.register("persona-state", makePersonaStateReactor(ctx.tw5));
  registry.register("promote-state", makePromoteStateReactor(ctx.tw5));
  registry.register("hand-state", makeHandStateReactor(ctx.tw5));
  registry.register("circle-state", async (args) => {
    const members = Array.isArray(args["members"]) ? args["members"].filter((nym): nym is string => typeof nym === "string") : [];
    renderCircle(ctx.tw5, String(args["circle"] ?? ""), members);
    return { seeded: true };
  });
};

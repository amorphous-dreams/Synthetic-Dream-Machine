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
import type { HandedWiki } from "@lararium/mesh/handed-wiki";
import { DAEMON_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import { nameWikis } from "./island-book-cap.js";
import { seedDaemonProtocol } from "./daemon-protocol-seed.js";
import { makeSwitcherStateReactor } from "./daemon-ui-tiddlers.js";
import { makePersonaStateReactor } from "./daemon-persona-tiddlers.js";
import { makePromoteStateReactor } from "./promote-ui-tiddlers.js";
import { makeHandStateReactor } from "./daemon-hand-tiddlers.js";
import { FACE_NAMES_VERB, NAME_SAID_VERB, paintFaceNames, paintNameSaid, paintPeople, PEOPLE_HEARD_VERB } from "./claims-board-cap.js";
import { paintNexusWays } from "./nexus-panel.js";
import { paintDevices } from "./devices-panel.js";
import { RELOAD_FLAG } from "./shadow-bundle.js";
import { seatUnrested, UNRESTED_VERB, type SealedHere } from "./page-unrested.js";

/** Seed the panels in this page's wiki, and seat the verbs the vessel paints them by. */
export const seatPagePanels: NonNullable<WikiBehaviorOptions["verbs"]> = (registry, ctx) => {
  seedDaemonProtocol(ctx.tw5, HULLS_TS_ONLY);
  // THE LIST THE SWITCHER DRAWS NAMES THE BOOK'S WIKIS TOO, so a save here reaches each wiki by the word its person reads.
  const drawSwitcher = makeSwitcherStateReactor(ctx.tw5);
  registry.register("switcher-state", async (args, at) => {
    const word = (value: unknown): value is string => typeof value === "string" && value !== "";
    nameWikis(ctx.tw5, {
      words: new Map(Object.entries((args["words"] ?? {}) as Record<string, unknown>).filter((one): one is [string, string] => word(one[1]))),
      slugs: (word(args["wikis"]) ? args["wikis"].split(/\s+/) : []).filter((slug) => slug !== "" && slug !== DAEMON_WIKI_SLUG),
      handed: (Array.isArray(args["handed"]) ? args["handed"] as Partial<HandedWiki>[] : []).flatMap(({ slug, maker, handle, wore } = {}) => (word(slug) && word(maker) ? [{ slug, maker, ...(word(handle) ? { handle } : {}), ...(Array.isArray(wore) ? { wore: wore.filter(word) } : {}) }] : [])),
    });
    return drawSwitcher(args, at);
  });
  registry.register("persona-state", makePersonaStateReactor(ctx.tw5));
  registry.register("promote-state", makePromoteStateReactor(ctx.tw5));
  registry.register("hand-state", makeHandStateReactor(ctx.tw5));
  // THE CORE'S OWN RELOAD BAR says an approved plugin changed: the page keeps its engine, and its words, until its person loads it again.
  registry.register("reload-asked", async () => {
    const wiki = ctx.tw5.$tw.wiki;
    wiki.deleteTiddler("$:/temp/HidePluginWarning");
    ctx.tw5.setTiddler({ title: RELOAD_FLAG, text: "yes" });
    return { asked: true };
  });
  const sealedHere = seatUnrested(ctx);
  registry.register(UNRESTED_VERB, async (args) => { sealedHere({ files: Number(args["files"]) || 0, rest: args["rest"] as SealedHere["rest"] }); return { said: true }; });
  registry.register(FACE_NAMES_VERB, async (args) => { paintFaceNames(ctx.tw5, args); return { seeded: true }; });
  registry.register(PEOPLE_HEARD_VERB, async (args) => { paintPeople(ctx.tw5, Array.isArray(args["people"]) ? args["people"] as Parameters<typeof paintPeople>[1] : []); return { seeded: true }; });
  registry.register(NAME_SAID_VERB, async (args) => { paintNameSaid(ctx.tw5, args); return { said: true }; });
  registry.register("devices-state", async (args) => { paintDevices(ctx.tw5, args); return { seeded: true }; });
  registry.register("nexus-state", async (args) => { paintNexusWays(ctx.tw5, args); return { seeded: true }; });
};

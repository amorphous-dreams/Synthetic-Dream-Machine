/**
 * wiki-granted-verbs — A WIKI'S OWN ISLAND SERVES THE TIDDLER DOOR UNDER THE DAEMON'S GRANT.
 *
 * The reactors stand here as they stand at the door, over this island's own engine, and every cap they ask reads the grant that rode
 * beside the verb (`wiki-grant`). So each check runs where it always ran and refuses in its own words. The grant arrives on the
 * message alone: nothing in `args` reads as one, and a verb that arrives without one refuses by name.
 */
import type { WikiGrant, WikiGrantBags, WikiGrantStanding, WikiGrantVerdict, WikiMsg_GrantAnswer, WikiMsg_GrantAsk } from "@lararium/mesh/island-protocol";
import { floorReadFace } from "@lararium/mesh/floor-bag";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { IslandContext } from "./island-context.js";
import type { VerbContext, VerbReactor } from "./verb-dispatcher.js";
import { makeCourseLeaveReactor } from "./course-leave-verb.js";
import {
  makeCarrierActReactor, makeEwerPourReactor, makeFilterWatchReactor, makeTiddlerDeleteReactor, makeTiddlerGetReactor, makeTiddlerPutReactor,
  makeTiddlerRenameReactor, makeWikiActionReactor, makeWikiFilterReactor, makeWikiParseReactor, makeWikiRenderOutReactor, makeWikiRenderReactor,
  makeWikiStatusReactor, type TiddlerVerbOptions,
} from "./tiddler-verbs.js";

/** The verbs a wiki's own island serves only under a grant, each by the name the daemon's table gives it. */
const GRANTED: ReadonlyMap<string, (opts: TiddlerVerbOptions) => VerbReactor> = new Map(Object.entries({
  "wiki-filter": makeWikiFilterReactor,
  "filter-watch": makeFilterWatchReactor,
  "tiddler-get": makeTiddlerGetReactor,
  "wiki-render": makeWikiRenderReactor,
  "wiki-parse": makeWikiParseReactor,
  "wiki-render-out-prepare": makeWikiRenderOutReactor,
  "wiki-status": makeWikiStatusReactor,
  "wiki-action": makeWikiActionReactor,
  "carrier-act": makeCarrierActReactor,
  "ewer-pour": makeEwerPourReactor,
  "tiddler-put": makeTiddlerPutReactor,
  "tiddler-delete": makeTiddlerDeleteReactor,
  "tiddler-rename": makeTiddlerRenameReactor,
  "course-leave": makeCourseLeaveReactor,
}));

/** Whether a verb needs the daemon's grant here. */
export function needsGrant(verb: string): boolean { return GRANTED.has(verb); }

/** The island's half of the grant's one ask: does the reach it was read under still stand? The vessel answers (`answerWikiIslandAsks`). */
export interface GrantAsker {
  standing(under: string): Promise<WikiGrantStanding>;
  answer(msg: WikiMsg_GrantAnswer): void;
  /** The island goes: every ask still waiting reads unavailable. */
  close(): void;
}

export function makeGrantAsker(post: (msg: WikiMsg_GrantAsk) => void): GrantAsker {
  const waiting = new Map<string, (standing: WikiGrantStanding) => void>();
  let seq = 0;
  return {
    standing: (under) => new Promise((resolve) => {
      const requestId = `grant-${++seq}`;
      waiting.set(requestId, resolve);
      post({ type: "wiki:grant-ask", requestId, under });
    }),
    answer: (msg) => { waiting.get(msg.requestId)?.(msg.standing); waiting.delete(msg.requestId); },
    close: () => { for (const settle of waiting.values()) settle("unavailable"); waiting.clear(); },
  };
}

/** One bag's answer through the grant's layers, the face's first: a yes on any layer opens it. An ask that broke hides nothing, so where no
 *  layer says yes the verb refuses in the fault's own words, as the door does; else the topmost layer's own no answers. */
function reachThrough(layers: readonly (WikiGrantBags | undefined)[], access: "read" | "admin", bag: string): WikiGrantVerdict {
  const said = layers.flatMap((bags) => (bags && Object.hasOwn(bags, bag) ? [bags[bag]![access]] : []));
  const yes = said.find((verdict) => verdict.ok);
  if (yes) return yes;
  const broken = said.find((verdict) => verdict.fault);
  if (broken) throw new Error(broken.reason);
  return said[0] ?? { ok: false, reason: "the daemon's grant names no such bag" };
}

/** Run one granted verb over this island's engine. The grant decides everything the reactor asks about its asker. */
export async function serveGranted(
  ctx: IslandContext, asker: GrantAsker, verb: string, args: Readonly<Record<string, unknown>>, grant: WikiGrant | undefined, invocation: VerbContext["invocation"],
): Promise<Record<string, unknown>> {
  const slug = ctx.recipe.wikiSlug;
  if (grant === undefined) throw new VerbRefusal("wiki-grant-missing", `wiki-grant-missing: ${verb} runs in wiki "${slug}" under the grant the daemon island reads for its asker, and none rode beside it`);
  if (grant.wiki !== slug) throw new VerbRefusal("wiki-grant-foreign", `wiki-grant-foreign: this grant opens wiki "${grant.wiki}", and "${slug}" runs here`);
  const { place, face, faceRealms, realmLabels, asker: hand } = grant;
  // A VERB ASKED UNDER A FACE SERVES WHILE THAT FACE'S REACH STANDS, and never falls through to the place's reach under it: the act would land
  // as somebody who never asked. The place wears nothing that turns, so its own asks wait on no word here.
  if (face) {
    const standing = await asker.standing(face.under), named = `${face.group.slice(0, 12)}…`;
    if (standing === "stale") throw new VerbRefusal("wiki-grant-stale", `wiki-grant-stale: face ${named} gave this grant, and that reach has turned since; ${verb} ran nothing in wiki "${slug}", so ask again under the face worn now`);
    if (standing !== "stands") throw new VerbRefusal("wiki-grant-unread", `wiki-grant-unread: no daemon wiki stands to vouch for the grant face ${named} gave; ${verb} ran nothing in wiki "${slug}", so ask again once it stands`);
  }
  const kahu = face?.kahu ?? null, worn = face?.worn;
  const reactor = GRANTED.get(verb)!({
    composite: ctx.composite,
    tw5: ctx.tw5,
    wiki: { slug, gate: grant.gate },
    kahuReach: () => { if (kahu !== null && "fault" in kahu) throw new Error(kahu.fault); return kahu; },
    ...(ctx.floorCanon ? { floorCanon: (bag: string) => { const floor = ctx.floorCanon!(bag); return floor ? floorReadFace({ bags: [floor] }) : null; } } : {}),
    ...(ctx.resolveByCid ? { resolveByCid: ctx.resolveByCid } : {}),
    ...(faceRealms ? { faceRealms: () => faceRealms } : {}),
    ...(realmLabels ? { realmLabels: () => realmLabels } : {}),
  });
  return reactor(args, {
    daemon: ctx.composite,
    invocation,
    presenter: grant.presenter,
    ...(worn ? { worn } : {}),
    ...(hand ? { asker: hand } : {}),
    cap: async (access, bag) => reachThrough([face?.bags, place.bags], access, bag),
  });
}

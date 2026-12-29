/**
 * island-call — one bound call, run inside the island whose wiki it speaks of.
 *
 * The call resolves and binds over the island's own live wiki and dispatches through its ACTION table. A record port runs it for a page a
 * thread away under that port's grants. A page that holds its own wiki sends its calls to the vessel (`pageCallOf`).
 */
import type { KahuReachSource } from "@lararium/mesh/kahu-canon-reach";
import type { Verb } from "@lararium/mesh/verb-tiddler";
import type { IslandContext } from "./island-context.js";
import { registerActionReactors, makeTw5Deserializer } from "./action-handler.js";
import { VerbTable, makeCallReactor, callHostNow, type VerbContext } from "./verb-dispatcher.js";
import { callReaderOf, evaluatorOf, type EvaluatorWiki, type MacroCallParse } from "./modules/call.js";
import type { GlassCallAnswer } from "./glass-port-adaptor.js";

/** The island's ACTION verbs over its own composition. */
export function islandVerbTable(ctx: IslandContext, kahuReach?: () => ReturnType<KahuReachSource>): VerbTable {
  const table = new VerbTable();
  registerActionReactors(table, { composite: ctx.composite, diskMirrors: ctx.diskMirrors ?? [], tw5: makeTw5Deserializer(ctx.tw5),
    ...(ctx.floorCanon ? { floorCanon: ctx.floorCanon } : {}),
    ...(ctx.resolveByCid ? { resolveByCid: ctx.resolveByCid } : {}),
    ...(kahuReach ? { kahuReach } : {}) });
  return table;
}

export interface IslandCall {
  /** A verb word, a skin spelling, an address, or a whole call sigil. */
  readonly subject: string;
  readonly params: Readonly<Record<string, unknown>>;
  readonly requestId: string;
  readonly requestedBy: string;
  readonly targets?: readonly string[];
  readonly cap: VerbContext["cap"];
}

/** Run one call over this island's engine. A refusal throws under its own code. */
export async function runIslandCall(ctx: IslandContext, table: VerbTable, call: IslandCall): Promise<Record<string, unknown>> {
  const { subject, params, requestId, requestedBy, cap } = call;
  const invocation: Verb = { requestId, title: `lar:///ha.ka.ba/bags/wiki/verbs/${requestId}`,
    action: "call", args: { verb: subject, params }, targets: [...(call.targets ?? [])], batchMode: "best-effort",
    status: "pending", requestedBy, requestedAt: "" };
  const $tw = ctx.tw5.$tw as unknown as { wiki: Parameters<typeof callReaderOf>[0]; utils?: { parseMacroInvocationAsTransclusion?: MacroCallParse } };
  const reactor = makeCallReactor(table, {
    readerOf: () => callReaderOf($tw.wiki),
    parse: $tw.utils?.parseMacroInvocationAsTransclusion?.bind($tw.utils),
    // Evaluates in the island's own engine wiki: its tiddlers and global macros, a root widget, no actions.
    evaluator: evaluatorOf($tw.wiki as unknown as EvaluatorWiki, ($tw as unknown as { fakeDocument?: { createElement(tag: string): unknown } }).fakeDocument),
    now: callHostNow,
  });
  const sigil = subject.trimStart().startsWith("<<");
  return await reactor({ ...(sigil ? { sigil: subject } : { verb: subject }), params, surface: "tw5" }, { daemon: ctx.composite, invocation, cap }) as Record<string, unknown>;
}

/**
 * A PAGE'S CALLS TAKE THE HOUSE'S ONE DOOR: `cross` carries the words as spoken to the vessel, which finds the act, asks the worn face's
 * grant and runs it in the wiki the words name. The page's own edits rest first, so an act pressed in the turn of a change reads that change.
 */
export function pageCallOf(ctx: Pick<IslandContext, "owedTitles" | "titlesRested">,
  cross: (subject: string, params: Readonly<Record<string, unknown>>) => Promise<GlassCallAnswer>): typeof cross {
  return async (subject, params) => {
    // TiddlyWiki tells its listeners of a change on its own next turn, and only then does the change read as owed.
    // clockless: D — the zero timer hands the turn over once.
    await new Promise<void>((told) => { setTimeout(told, 0); });
    const owed = ctx.owedTitles?.() ?? [];
    if (owed.length > 0) await ctx.titlesRested?.(owed);
    return cross(subject, params);
  };
}

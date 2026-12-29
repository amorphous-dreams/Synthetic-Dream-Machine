/**
 * page-stand — what the house seats on a page's TiddlyWiki engine that already stands.
 *
 * `$tw.lares` takes `here` (the word this engine's wiki answers to) and `callDoor` (a bound call runs through the caller's own
 * road); the core's dirty state reads what the page still owes; a refused write keeps its words; the page's alerts ride the
 * core's alert rail; a draft takes the words typed into it. The caller boots the engine and hands in each road.
 */
import { leaveTheWalk } from "./leave-the-walk.js";
import { standRefusedWords, type RefusedWrite } from "./refused-words.js";
import { draftsTakeWords } from "./draft-takes-words.js";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { CallPlan } from "./modules/call.js";
import type { GlassCallAnswer } from "./glass-port-adaptor.js";

export interface SeatPageOptions {
  /** The engine that stands over the page's document. */
  readonly tw: any;
  /** The word the wiki answers to. */
  readonly here: string;
  /** One bound call through the house's door. */
  call(address: string, params: Readonly<Record<string, unknown>>): Promise<GlassCallAnswer>;
  /** The titles whose latest change the house has not taken. */
  unkept(): string[];
  /** Hear each write the house refused; answers the hand that stops hearing. */
  onRefused(listener: (word: RefusedWrite) => void): () => void;
  /** Hear each move of what `unkept` answers that no tiddler change tells; answers the hand that stops hearing. */
  onRested(listener: () => void): () => void;
}

export function seatStockPage(options: SeatPageOptions) {
  const { tw } = options;
  const stops: Array<() => void> = [];
  let closed = false;
  const lares = ((tw as { lares?: Record<string, unknown> }).lares ??= {});
  // THE WORD THIS ENGINE STANDS UNDER: an address that names it opens here, one that names another wiki opens nothing here.
  lares["here"] = options.here;
  // THE CALL DOOR: `$tw.lares.call` plans over this engine's wiki and sends the bound plan. The words as spoken cross, never what
  // the bind filled; a refusal throws the house's own code.
  const asked = async (word: string, params: Readonly<Record<string, unknown>>): Promise<Record<string, unknown>> => {
    const reply = await options.call(word, params);
    if (reply.status === "refused") {
      throw Object.assign(new VerbRefusal(reply.reason, reply.detail ?? `the island's door refused the call: ${reply.reason}`), reply.cure === undefined ? {} : { cure: reply.cure });
    }
    return reply.answer;
  };
  lares["callDoor"] = (plan: CallPlan) => asked(plan.address, plan.said ?? plan.params);
  // Iris-Sprite's domain (lar:///ha.ka.ba/shrine/sprite/iris): messages passed between causal islands, or to and from the whole causal
  // island of the Lararium. The answer crosses as the house said it, a refusal by code; the wikis beside send their saves through it.
  lares["crossingDoor"] = (word: string, params: Readonly<Record<string, string>>) => options.call(word, params);
  // A WORD THIS WIKI SPELLS NOWHERE GOES TO THE HOUSE AS SPOKEN: a face's daemon wiki holds no command card, and the house reads every card
  // off the herm. The refusal came of the plan alone, so nothing ran before the house hears it.
  const own = lares["call"] as ((word: string, params?: Record<string, unknown>) => Promise<Record<string, unknown>>) | undefined;
  if (own) lares["call"] = (word: string, params: Record<string, unknown> = {}) => own(word, params).catch((fault: unknown) => {
    if ((fault as { reason?: unknown } | null)?.reason !== "call-unrouted") throw fault;
    return asked(word, params);
  });
  // A WRITE THE HOUSE REFUSES KEEPS ITS WORDS: the refused-words keeper holds the person's text where the store let it go.
  const refusedWords = standRefusedWords(tw as never);
  stops.push(() => refusedWords.stop(), options.onRefused(refusedWords.keep), draftsTakeWords(tw.wiki as never, tw.Tiddler as never));
  const unkept = (): string[] => options.unkept();
  // TIDDLYWIKI'S OWN DIRTY STATE SAYS IT. With no syncer, the core's saver handler holds the page's dirty state: its `isDirty()`
  // feeds the `tc-dirty` class on the body and the core's own unload task. The house's shadows blank the saver's filter, so the
  // core counts nothing; here `isDirty` answers from what this page still owes.
  const saver = (tw as { saverHandler?: { isDirty(): boolean; updateDirtyStatus(): void } }).saverHandler;
  if (saver) {
    // The wikis shown beside keep words of their own on the way, and a reload loses those too.
    const beside = (): number => (lares["wikis"] as { unkept?: () => readonly string[] } | undefined)?.unkept?.().length ?? 0;
    saver.isDirty = () => !closed && (unkept().length > 0 || beside() > 0);
    const repaint = (): void => { if (!closed) saver.updateDirtyStatus(); };
    stops.push(options.onRested(repaint));
    // A wiki beside says when a save of its own lands, which no tiddler change tells.
    lares["repaintDirty"] = repaint;
    // Repaint once now and once after the writer's own microtasks ran.
    const onChange = (): void => { if (closed) return; repaint(); queueMicrotask(repaint); };
    tw.wiki.addEventListener("change", onChange);
    stops.push(() => leaveTheWalk(tw.wiki, onChange));
    repaint();
  }
  // THE PAGE'S WORD TO THE PERSON rides the core's alert tiddlers: one title per subject, so a repeat replaces its last.
  const alert = (subject: string, text: string): void => {
    tw.wiki.addTiddler(new tw.Tiddler({ title: `$:/temp/lares/alert/page/${subject}`, text, tags: ["$:/tags/Alert"], component: "lararium", modified: new Date() }));
  };
  const settle = (subject: string): void => { tw.wiki.deleteTiddler(`$:/temp/lares/alert/page/${subject}`); };
  return {
    tw,
    /** The titles whose latest change the house has not taken. */
    unkept,
    /** Raise, replace or clear one of the page's alerts (the core's `$:/tags/Alert` rail shows them). */
    alert, settle,
    close(): void { if (closed) return; closed = true; for (const stop of stops) stop(); },
  };
}

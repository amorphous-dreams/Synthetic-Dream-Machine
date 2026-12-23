/**
 * wiki-granted-verbs — A WIKI'S OWN ISLAND SERVES THE TIDDLER DOOR UNDER THE DAEMON'S GRANT.
 *
 * The reactors stand here as they stand at the door, over this island's own engine, and every cap they ask reads the grant that rode
 * beside the verb (`wiki-grant`). So each check runs where it always ran and refuses in its own words. The grant arrives on the
 * message alone: nothing in `args` reads as one, and a verb that arrives without one refuses by name.
 */
import type { WikiGrant, WikiGrantBags, WikiGrantStanding, WikiGrantVerdict, WikiMsg_GrantAnswer, WikiMsg_GrantAsk } from "@lararium/mesh/island-protocol";
import { floorReadFace } from "@lararium/mesh/floor-bag";
import type { LarTiddlerRecord, LarWriteOptions } from "@lararium/mesh/tiddler-store";
import { refuseTw5DocsWrite } from "@lararium/mesh/tw5-docs-name";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { IslandContext } from "./island-context.js";
import type { VerbContext, VerbReactor } from "./verb-dispatcher.js";
import { refuseCatalogWrite } from "./catalog-wiki.js";
import { wikiFencesRequest, wikiHoldsHand, wikiTitlesRested } from "./island-recipe.js";
import { readContainer } from "./meme-verbs.js";
import { watchBookOf, watchHashOf, type WatchWiki } from "./modules/watch.js";
import { makeCourseLeaveReactor } from "./course-leave-verb.js";
import {
  EWER_MARKS, foldedDoorArgs, makeCarrierActReactor, makeEwerPourReactor, makeFilterWatchReactor, makeTiddlerDeleteReactor, makeTiddlerGetReactor, makeTiddlerPutReactor,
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

/** The verbs that write, as the daemon's table marks them: neither the catalog nor the TW5 docs takes one. */
const WRITES: ReadonlySet<string> = new Set(["wiki-render-out-prepare", "wiki-action", "carrier-act", "ewer-pour", "tiddler-put", "tiddler-delete", "tiddler-rename"]);

/** The island's half of the grant's one ask: does the reach it was read under still stand? The vessel answers, and speaks again when a reach
 *  it vouched for turns (`answerWikiIslandAsks`). */
export interface GrantAsker {
  standing(under: string): Promise<WikiGrantStanding>;
  /** What the vessel last said of a reach that no longer stands; null while nothing says it turned. */
  turned(under: string): Exclude<WikiGrantStanding, "stands"> | null;
  /** Run `act` once when the reach turns; a later `act` under the same key takes its place. Answers the leave. */
  onTurn(under: string, key: string, act: () => void): () => void;
  answer(msg: WikiMsg_GrantAnswer): void;
  /** The island goes: every ask, waiting or yet to come, reads unavailable. */
  close(): void;
}

export function makeGrantAsker(post: (msg: WikiMsg_GrantAsk) => void): GrantAsker {
  const waiting = new Map<string, (standing: WikiGrantStanding) => void>();
  const gone = new Map<string, Exclude<WikiGrantStanding, "stands">>();
  const acts = new Map<string, Map<string, () => void>>();
  let seq = 0, closed = false;
  return {
    standing: (under) => closed ? Promise.resolve("unavailable") : new Promise((resolve) => {
      const requestId = `grant-${++seq}`;
      waiting.set(requestId, resolve);
      post({ type: "wiki:grant-ask", requestId, under });
    }),
    turned: (under) => gone.get(under) ?? null,
    onTurn: (under, key, act) => {
      const held = acts.get(under) ?? new Map<string, () => void>();
      acts.set(under, held.set(key, act));
      return () => { if (held.get(key) === act) held.delete(key); };
    },
    answer: ({ requestId, under, standing }) => {
      if (standing === "stands") gone.delete(under);
      else {
        gone.set(under, standing);
        const owed = acts.get(under);
        acts.delete(under);
        for (const act of owed?.values() ?? []) act();
      }
      waiting.get(requestId)?.(standing);
      waiting.delete(requestId);
    },
    close: () => { closed = true; for (const settle of waiting.values()) settle("unavailable"); waiting.clear(); acts.clear(); },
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

/** The refusal a verb draws once its face's reach stands no more. */
function turnedRefusal(standing: WikiGrantStanding, face: string, verb: string, slug: string): VerbRefusal {
  return standing === "stale"
    ? new VerbRefusal("wiki-grant-stale", `wiki-grant-stale: face ${face} gave this grant, and that reach has turned since; ${verb} landed nothing in wiki "${slug}", so ask again under the face worn now`)
    : new VerbRefusal("wiki-grant-unread", `wiki-grant-unread: no daemon wiki stands to vouch for the grant face ${face} gave; ${verb} landed nothing in wiki "${slug}", so ask again once it stands`);
}

/** The names of a write's answer that tell what it did. They cross even where the face turned after the write; what the verb read stays home. */
const DEEDS: ReadonlySet<string> = new Set([
  "recipe", "title", "to", "bag", "layer", "decision", "mode", "created", "changed", "hash", "textHash", "landed", "kept", "tombstoned", "retracted", "forwarder", "relinked",
  "moved", "rested", "restWhy", "filed", "name", "action", "address", "act", "wrote", "removed", "receipt", "receipts", "key", "marks", "verb", "messages",
]);

/** What a verb moved by the time its face turned: the titles a layer took, and those the island's engine alone still holds. */
interface Landed { readonly wrote: readonly string[]; readonly unrested: readonly string[] }

/** A write that landed before its face turned: what it did, and a word that the face turned. Never a refusal, since the words stand. */
function landedThenTurned(answer: Readonly<Record<string, unknown>>, reach: WikiGrantStanding, { wrote, unrested }: Landed, note: string): Record<string, unknown> {
  return { ...Object.fromEntries(Object.entries(answer).filter(([name]) => DEEDS.has(name))),
    turned: { reach, wrote, ...(unrested.length > 0 ? { unrested } : {}), note: unrested.length > 0 ? `${note}; no layer took ${unrested.length} of these records yet, and the island's engine alone holds them` : note } };
}

/** The ewer's marks as they stood before one hearing. */
function ewerMarks(wiki: WatchWiki, verb: string, args: Readonly<Record<string, unknown>>): { readonly putBack: () => string | null } | null {
  if (verb !== "ewer-pour") return null;
  const title = `${EWER_MARKS}${String(args["key"])}`, stood = wiki.getTiddler(title);
  /** A HEARING NOBODY GETS STAYS UNHEARD: the marks go back where the pour moved them and no later one did, so the next pour hands the words. */
  return { putBack: () => {
    const now = wiki.getTiddler(title);
    if (now === undefined || stood === undefined || String(now.fields["heard"] ?? "") === "" || watchHashOf(title, now) === watchHashOf(title, stood)) return null;
    wiki.addTiddler(stood as unknown as Record<string, unknown>);
    return title;
  } };
}

/** The write methods a layer's store and the composite share, and the titles each call moves. */
const STORE_WRITES: Readonly<Record<string, (args: readonly unknown[]) => readonly string[]>> = {
  put: ([record]) => [String((record as LarTiddlerRecord).tiddler.title)],
  writeFamily: ([puts, tombstones, , options]) => [...(puts as readonly LarTiddlerRecord[]).map((r) => String(r.tiddler.title)), ...(tombstones as readonly string[]), ...((options as { retracts?: readonly string[] } | undefined)?.retracts ?? [])],
  tombstone: ([title]) => [String(title)],
  remove: ([title]) => [String(title)],
  tombstoneInBag: ([, title]) => [String(title)],
  removeInBag: ([, title]) => [String(title)],
};

/** What a write meets on its way into a layer: the last look before it, and the count of what the layer took. */
interface Fence { readonly look: () => void; readonly took: (titles: readonly string[]) => void }

/**
 * A store, or the composite, whose every write passes the fence, and counts once the layer took it. A family write looks again in the
 * store's own last check (`LarWriteOptions.guard`), since a worn face's write waits on its actor first. A layer handed out stands fenced too.
 */
function fenced<T extends object>(store: T, fence: Fence): T {
  return new Proxy(store, {
    get(held, name) {
      const member = Reflect.get(held, name, held) as unknown;
      if (typeof member !== "function") return member;
      const titles = typeof name === "string" && Object.hasOwn(STORE_WRITES, name) ? STORE_WRITES[name]! : null;
      if (titles) return (...args: unknown[]) => {
        fence.look();
        if (name === "writeFamily") {
          const options = args[3] as LarWriteOptions | undefined;
          args[3] = { ...options, guard: () => { fence.look(); options?.guard?.(); } } satisfies LarWriteOptions;
        }
        const run = member.apply(held, args) as Promise<unknown>;
        return Promise.resolve(run).then((done) => { fence.took(titles(args)); return done; });
      };
      if (name === "storeForBag" || name === "writableStoreForBag") return (bag: string) => { const layer = member.call(held, bag) as object | null; return layer && fenced(layer, fence); };
      return member.bind(held) as unknown;
    },
  });
}

/**
 * Run one granted verb over this island's engine. The grant decides everything the reactor asks about its asker.
 *
 * A VERB ASKED UNDER A FACE SERVES WHILE THAT FACE'S REACH STANDS, and never falls through to the place's reach under it: the act would land
 * as somebody who never asked. The vessel gets asked as the verb arrives, at each write cap, and before the answer leaves. TiddlyWiki lands a
 * write in one step that waits on nobody, so the last look before it reads what the vessel has said by then (`GrantAsker.turned`).
 * An act whose first write landed finishes, and its answer says the face turned; the next act of the same verb (a carrier's rename) meets its
 * own write cap and looks afresh. The place wears nothing that turns, so its own asks skip all of it.
 */
export async function serveGranted(
  ctx: IslandContext, asker: GrantAsker, verb: string, rawArgs: Readonly<Record<string, unknown>>, grant: WikiGrant | undefined, invocation: VerbContext["invocation"],
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  const slug = ctx.recipe.wikiSlug;
  if (grant === undefined) throw new VerbRefusal("wiki-grant-missing", `wiki-grant-missing: ${verb} runs in wiki "${slug}" under the grant the daemon island reads for its asker, and none rode beside it; ask through the wiki's door (\`lares get\`, \`lares put\`)`);
  if (grant.wiki !== slug) throw new VerbRefusal("wiki-grant-foreign", `wiki-grant-foreign: this grant opens wiki "${grant.wiki}", and "${slug}" runs here`);
  const { place, face, faceRealms, realmLabels, asker: hand } = grant;
  const kahu = face?.kahu ?? null, worn = face?.worn, named = face ? `${face.group.slice(0, 12)}…` : "";
  /** Titles the live wiki took from this verb's hands (the shore carries them on), and titles a layer took from it straight. */
  const hands = new Set<string>(), stored = new Set<string>();
  const nothing = (): boolean => hands.size === 0 && stored.size === 0;
  /** The act running now has landed its first write, so it finishes. */
  let begun = false;
  const refused = (standing: WikiGrantStanding): VerbRefusal => turnedRefusal(standing, named, verb, slug);
  const heard = (): void => { const gone = face ? asker.turned(face.under) : null; if (gone) throw refused(gone); };
  const ask = async (): Promise<WikiGrantStanding> => (face ? asker.standing(face.under) : "stands");
  const vouched = async (): Promise<void> => { const standing = await ask(); if (standing !== "stands") throw refused(standing); };
  const look = (): void => { if (!begun) heard(); };
  const landed = async (): Promise<Landed> => {
    const wrote = new Set(stored), unrested: string[] = [];
    for (const title of hands) {
      if (wikiHoldsHand(ctx.tw5, title)) await wikiTitlesRested(ctx.tw5, [title]).catch(() => {});
      if (wikiHoldsHand(ctx.tw5, title)) unrested.push(title); else wrote.add(title);
    }
    return { wrote: [...wrote], unrested };
  };
  await vouched();

  const composite = face ? fenced(ctx.composite, { look, took: (titles) => { begun = true; for (const title of titles) stored.add(title); } }) : ctx.composite;
  const opts: TiddlerVerbOptions = {
    composite,
    tw5: ctx.tw5,
    wiki: { slug, gate: grant.gate },
    kahuReach: () => { if (kahu !== null && "fault" in kahu) throw new Error(kahu.fault); return kahu; },
    ...(ctx.floorCanon ? { floorCanon: (bag: string) => { const floor = ctx.floorCanon!(bag); return floor ? floorReadFace({ bags: [floor] }) : null; } } : {}),
    ...(ctx.resolveByCid ? { resolveByCid: ctx.resolveByCid } : {}),
    ...(faceRealms ? { faceRealms: () => faceRealms } : {}),
    ...(realmLabels ? { realmLabels: () => realmLabels } : {}),
  };
  // THE CALLER LEAVES, OR THE FACE TURNS BEFORE ANYTHING LANDED: either ends a held verb.
  const ending = new AbortController();
  const end = (): void => ending.abort();
  if (signal?.aborted) end(); else signal?.addEventListener("abort", end, { once: true });
  const leaves = face ? [
    asker.onTurn(face.under, `verb:${invocation.requestId}`, () => { if (nothing()) end(); }),
    wikiFencesRequest(ctx.tw5, invocation.requestId, (title) => { look(); begun = true; hands.add(title); }),
  ] : [];
  const context: VerbContext = {
    daemon: composite,
    invocation,
    presenter: grant.presenter,
    signal: ending.signal,
    ...(worn ? { worn } : {}),
    ...(hand ? { asker: hand } : {}),
    cap: async (access, bag) => {
      if (access === "admin") { begun = false; await vouched(); }
      // A read after the act landed only words its answer, and `DEEDS` keeps what it read home.
      else if (nothing()) heard();
      return reachThrough([face?.bags, place.bags], access, bag);
    },
  };
  let marks: ReturnType<typeof ewerMarks> = null;
  /** The verb's face turned: what it landed crosses, a hearing nobody gets goes back, and a verb that landed nothing refuses. */
  const turnedAnswer = async (standing: WikiGrantStanding, answer: Readonly<Record<string, unknown>>, note: string): Promise<Record<string, unknown>> => {
    const back = marks?.putBack() ?? null;
    if (back !== null) { hands.delete(back); stored.delete(back); }
    if (nothing()) throw refused(standing);
    return landedThenTurned(answer, standing, await landed(), note);
  };
  try {
    const args = await foldedDoorArgs(opts, verb, rawArgs, context);
    if (WRITES.has(verb)) for (const name of Object.values(readContainer(args, verb))) { refuseTw5DocsWrite(name, verb); refuseCatalogWrite(name, verb); }
    marks = face ? ewerMarks(ctx.tw5.$tw.wiki as unknown as WatchWiki, verb, args) : null;
    const answer = await GRANTED.get(verb)!(opts)(args, context);
    // A WATCH OUTLIVES ITS CALL in the book, and leaves it with the reach it reads under.
    if (face && verb === "filter-watch") {
      const book = watchBookOf(ctx.tw5.$tw.wiki as unknown as WatchWiki), id = String(answer["id"]), entry = book.entry(id);
      if (entry) asker.onTurn(face.under, `watch:${id}`, () => { if (book.entry(id) === entry) book.end(id); });
    }
    const standing = await ask();
    if (standing === "stands") return answer;
    return await turnedAnswer(standing, answer, `this write landed in wiki "${slug}" before face ${named} turned; read it under the face worn now`);
  } catch (fault) {
    const gone = face ? asker.turned(face.under) : null;
    if (gone === null || nothing()) throw gone === null ? fault : refused(gone);
    return await turnedAnswer(gone, { recipe: slug, decision: "partial" },
      `face ${named} turned after these records landed in wiki "${slug}", and the rest of ${verb} did not: ${fault instanceof Error ? fault.message : String(fault)}`);
  } finally {
    for (const leave of leaves) leave();
    signal?.removeEventListener("abort", end);
  }
}

/**
 * wiki-granted-verbs — A WIKI'S OWN ISLAND SERVES THE TIDDLER DOOR UNDER THE DAEMON'S GRANT.
 *
 * The reactors stand here as they stand at the door, over this island's own engine, and every cap they ask reads the grant that rode
 * beside the verb (`wiki-grant`). So each check runs where it always ran and refuses in its own words. The grant arrives on the
 * message alone: nothing in `args` reads as one, and a verb that arrives without one refuses by name.
 */
import { WHERE_LEADS, WHO_SIGNS } from "@lararium/mesh/repo-wear";
import type { WikiGrant, WikiGrantBags, WikiGrantCards, WikiGrantStanding, WikiGrantVerdict, WikiMsg_CallAnswer, WikiMsg_CallAsk, WikiMsg_GrantAnswer, WikiMsg_GrantAsk } from "@lararium/mesh/island-protocol";
import { CROSS_FACE_READ_VERBS } from "@lararium/mesh/cross-face-reach";
import { HERM_WIKI_SLUG } from "@lararium/mesh/lar-uris";
import { floorReadFace } from "@lararium/mesh/floor-bag";
import { refuseTw5DocsWrite } from "@lararium/mesh/tw5-docs-name";
import { callInnerVerbOf } from "@lararium/mesh/call-inner-verb";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { bookReader, type LeadAsked, type Led } from "@lararium/mesh/book-reader";
import { DAEMON_WIKI_SLUG, hatOfWikiId, isHermWiki } from "@lararium/mesh/wiki-recipe";
import type { IslandContext } from "./island-context.js";
import { makeCallReactor, VerbTable, type LeaveAnswer, type LeaveInput, type VerbContext, type VerbReactor, speaksFrom } from "./verb-dispatcher.js";
import { keepPacks } from "./kept-packs.js";
import { seatVerbsOf, type CallPack, type CallSeat } from "./modules/call.js";
import { OFFER_SHOWS_SEAT } from "./offer-card-seat.js";
import { seatHouseCards } from "./house-card-seat.js";
import { refuseCatalogWrite } from "./catalog-wiki.js";
import { wikiFencesRequest, wikiHoldsHand, wikiTitlesRested } from "./island-recipe.js";
import { makeMemeListReactor, makeMemeProjectReactor, readContainer, type MemeVerbOptions } from "./meme-verbs.js";
import type { WikiDirectory } from "./wiki-directory.js";
import { watchBookOf, type WatchEntry, type WatchWiki } from "./modules/watch.js";
import { FORGE_CALL_SEATS, makeForgeAshListReactor } from "./forge-ash-list-verb.js";
import { makeMsgReactor, MSG_CALL_SEATS } from "./msg-verbs.js";
import { makeOracleCastReactor, ORACLE_CALL_SEATS } from "./oracle-cast-verb.js";
import { makeCourseLeaveReactor } from "./course-leave-verb.js";
import { makeDraftReactor } from "./wiki-draft-handlers.js";
import {
  asksAVisit, asksForCards, canonFromTheHerm, drawnInTheHerm, renderByAddress, foldedDoorArgs, statusByAddress, visitedOptions, makeCarrierActReactor, makeEwerPourReactor, makeFilterWatchReactor, makeTiddlerDeleteReactor, makeTiddlerGetReactor, makeTiddlerPutReactor,
  makeTiddlerRenameReactor, makeWikiActionReactor, makeWikiFilterReactor, makeWikiParseReactor, makeWikiRenderOutReactor, makeWikiRenderReactor,
  makeWikiCarriersReactor, makeWikiStatusReactor, makeWikiVisitedReactor, TIDDLER_CALL_SEATS, tiddlerCallSource, type TiddlerVerbOptions, type VisitedEngine,
} from "./tiddler-verbs.js";

/**
 * A VERB OF ONE FACE'S DAEMON WIKI: it reads the whole stack it runs in, or the course that rests there, and asks no cap layer by layer. That
 * suits the wiki whose every layer one face holds; any other wiki refuses it by name.
 */
const inDaemonWiki = (verb: string, make: (opts: TiddlerVerbOptions) => VerbReactor) => (opts: TiddlerVerbOptions): VerbReactor => {
  if (opts.wiki === undefined) return make(opts);
  const slug = opts.wiki.slug;
  return async () => { throw new VerbRefusal("wiki-not-anchored", `wiki-not-anchored: ${verb} runs in a face's daemon wiki, and "${slug}" runs here; nothing landed`); };
};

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
  "forge-ash-list": makeForgeAshListReactor,
  "wiki-carriers": makeWikiCarriersReactor,
  "wiki-visited": makeWikiVisitedReactor,
  "oracle-cast": makeOracleCastReactor,
  "msg": makeMsgReactor,
  "course-leave": inDaemonWiki("course-leave", makeCourseLeaveReactor),
  "draft": inDaemonWiki("draft", (opts) => makeDraftReactor(opts as Parameters<typeof makeDraftReactor>[0])),
  "meme-list": inDaemonWiki("meme-list", (opts) => makeMemeListReactor(opts as MemeVerbOptions)),
  "meme-project": inDaemonWiki("meme-project", (opts) => makeMemeProjectReactor(opts as MemeVerbOptions)),
}));

/** The granted verbs no `call` runs here: a read of the cards themselves, a visit's own half, and a watch, whose wait the vessel holds. */
const PAST_A_CALL: ReadonlySet<string> = new Set(["wiki-carriers", "wiki-visited", "filter-watch"]);

/** The verb that leaves a record for another face, which the house alone can vow. */
export const LEAVE_FOR_FACE = "leave-for-face";

/** THE SEATS WHOSE VERBS THE HOUSE ANSWERS, whatever wiki a call begins in. */
export const HOUSE_CALL_SEATS: Readonly<Record<string, CallSeat>> = Object.freeze({
  "lar:///carriage.bag.ranks": { verb: "bag-census" },
  "lar:///carriage.disk.reads": { verb: "shore-list" },
  "lar:///engine.place.makes": { verb: "place-make" },
  "lar:///engine.place.turns": { verb: "place-turn" },
  "lar:///engine.status.follows": { verb: "events" },
  "lar:///engine.wiki.parses": { verb: "wiki-parse" },
  "lar:///face.intent.reads": { verb: "intent-view" },
  "lar:///face.delegation.reads": { verb: "intent-view" },
  "lar:///realm.offer.shows": OFFER_SHOWS_SEAT,
  "lar:///face.handle.publishes": { verb: "face-publish" },
  "lar:///face.claim.rests": { verb: "face-take-down" },
  "lar:///face.claim.returns": { verb: "face-put-back" },
  "lar:///fleet.device.names": { verb: "edge-devices", others: ["edge-device-name"], verbOf: (args) => (args["name"] === undefined && args["device"] === undefined ? "edge-devices" : "edge-device-name") },
});

/** Whom an id names beside its wiki, asked of the house that placed this call. */
const whoPast = (past: PastThisWiki) => async (id: string, wiki: string): Promise<string | null> => {
  const { name } = await past(WHO_SIGNS, { id, wiki });
  return typeof name === "string" ? name : null;
};

/** Where one word leads by the asker's own book, asked of the house that placed this call. */
const wordPast = (past: PastThisWiki) => async (asked: LeadAsked): Promise<Led> => {
  const { ids, several, waits } = await past(WHERE_LEADS, { ...asked }) as Partial<Led>;
  return { ids: Array.isArray(ids) ? ids : [], ...(Array.isArray(several) && several.length > 0 ? { several } : {}), ...(waits === true ? { waits } : {}) };
};

/**
 * THE CENSUS THE VESSEL TOOK, as this island walks it: a visit asks each wiki through the vessel (`past`), which opens it from the seat its
 * card names, so no second engine of any wiki stands here. The vessel spelled each card's address by the asker's own book.
 */
function directoryOfCards({ asker, wikis, locked = [], unread = [], reach = {} }: WikiGrantCards, past: PastThisWiki | null): WikiDirectory<VisitedEngine> {
  return {
    asker, locked, unread,
    reach: { ...reach, visits: reach.visits === undefined || past === null ? reach.visits : { ...reach.visits, askWho: whoPast(past) } },
    // The vessel opened each wiki under its face's own reach, and that wiki's island refuses once the reach turns.
    stands: () => true,
    wikis: wikis.map(({ opens, ...card }) => {
      return {
        ...card,
        open: async (face: string) => {
          const seat = opens?.[face];
          return seat === undefined || past === null ? null
            : { space: seat.recipe, ...(seat.target === undefined ? {} : { visited: face }), ask: (said: Readonly<Record<string, unknown>>) => past("wiki-visited", { ...said, ...seat }) };
        },
      };
    }),
  };
}

/** Has the vessel run one verb for the call that runs here. */
type PastThisWiki = (verb: string, args: Readonly<Record<string, unknown>>, linksAt?: string) => Promise<Record<string, unknown>>;

/** Whether a call's verb names a place this island never holds: another wiki, another face, or the cards of every wiki. */
function runsElsewhere(own: string | undefined, verb: string, args: Readonly<Record<string, unknown>>, cards: boolean): boolean {
  if (args["target"] !== undefined || asksAVisit(args) || (asksForCards(args) && !cards)) return true;
  // The course rests in the daemon wiki, whatever wiki its caller names.
  const named = verb === "course-leave" ? undefined : args["recipe"];
  const wiki = typeof named === "string" ? named.trim() : "";
  const daemon = wiki === "" || wiki === "default" || wiki === DAEMON_WIKI_SLUG;
  return own === undefined ? !daemon : wiki !== own && !(wiki === "" && args["bag"] !== undefined);
}

/**
 * THE ISLAND TAKES A WHOLE CALL (lar:///doors.open-at.the-herm): the call resolves and binds over this island's own engine and runs each
 * verb this island serves, under the grant that came with the call, on its seat. What it does not hold (another wiki's record, a watch, a
 * verb of the house) it asks the vessel for by the call's own name (`past`), and the answer comes home into the same call. Where the
 * vessel named no call, such a verb refuses `call-needs-daemon` with its cure; a word no seat names refuses `affordance-unhandled`.
 */
function makeGrantedCallReactor(opts: TiddlerVerbOptions, served: (verb: string) => VerbReactor, past: PastThisWiki | null, cards: boolean): VerbReactor {
  const table = new VerbTable(), slug = opts.wiki?.slug;
  const pastIt = (verb: string): VerbReactor => {
    const ask: VerbReactor = (args, ctx) => past!(verb, args, (ctx as { linksAt?: string }).linksAt);
    // A page drawn from another wiki names that wiki in each of its links.
    return verb === "wiki-render" ? renderByAddress(opts, ask) : ask;
  };
  const run = (verb: string): VerbReactor => {
    const here = served(verb), there = past && pastIt(verb);
    return there === null ? here : (args, ctx) => (runsElsewhere(slug, verb, args, cards) ? there : here)(args, ctx);
  };
  // CANON STANDS IN THE HERM: a page this wiki lacks answers from there, in the herm's own island.
  const get = past === null ? run("tiddler-get") : canonFromTheHerm(run("tiddler-get"));
  const drawn = (verb: string, title?: string): VerbReactor => (past === null ? run(verb) : drawnInTheHerm(run(verb), get, title));
  const door: Readonly<Record<string, VerbReactor>> = { "tiddler-get": get, "wiki-render": drawn("wiki-render"), "wiki-parse": drawn("wiki-parse"), "meme-project": drawn("meme-project", "uri"), "wiki-status": statusByAddress(opts, run("wiki-status")) };
  for (const verb of GRANTED.keys()) if (!PAST_A_CALL.has(verb)) table.register(verb, door[verb] ?? run(verb));
  for (const [address, seat] of Object.entries({ ...TIDDLER_CALL_SEATS, ...ORACLE_CALL_SEATS, ...MSG_CALL_SEATS, ...FORGE_CALL_SEATS, ...HOUSE_CALL_SEATS })) {
    for (const verb of seatVerbsOf(seat)) if (!table.has(verb)) table.register(verb, past !== null ? pastIt(verb) : async () => {
      throw new VerbRefusal("call-needs-daemon", `call-needs-daemon: ${verb} (${address}) runs at the daemon's door, and this island serves its own wiki alone; nothing landed. Run the same call again once the house stands (\`lares shore\` tells when)`);
    });
    table.answer(address, seat);
  }
  // The cards whose verb the house runs ask it for this call, and read its refusals as refusals.
  if (past !== null) seatHouseCards(table, (verb, args) => past(verb, args));
  const base = tiddlerCallSource(opts), own = slug;
  // THE COMMANDS READ OFF THIS ISLAND'S OWN STACK, whatever wiki a call names: that wiki does the work and lends no words, so a call the
  // herm's door hears for the daemon wiki finds its card here, and its act runs there (`runsElsewhere`).
  // THE HERM SPELLS ITSELF AS THE DOOR SPELLS IT (`herm:lar:///…`), in and out: it names its own word alone, and asks the house about any other.
  const names: typeof base.names = own !== undefined && isHermWiki(own) ? () => ({ ...bookReader({ mine: null, house: [own] }), ask: opts.leads }) : base.names;
  return makeCallReactor(table, own === undefined ? base
    : { ...base, ...(names ? { names } : {}), readerOf: (ctx) => base.readerOf(ctx, { recipe: own }) });
}

/** Whether a verb needs the daemon's grant here. */
export function needsGrant(verb: string): boolean { return verb === "call" || GRANTED.has(verb); }

/** The verbs that write, as the daemon's table marks them: neither the catalog nor the TW5 docs takes one. */
const WRITES: ReadonlySet<string> = new Set(["wiki-render-out-prepare", "wiki-action", "carrier-act", "ewer-pour", "tiddler-put", "tiddler-delete", "tiddler-rename", "course-leave", "draft"]);

/** Whether a granted verb reads alone, landing nothing. A call reads as the verb its word names, and one no table names may land. */
export const grantedReads = (verb: string, args: Readonly<Record<string, unknown>>): boolean => {
  const inner = callInnerVerbOf(verb, args);
  return !(WRITES.has(inner) || inner === "call" || inner === "oracle-cast" || (inner === "msg" && args["read"] !== "inbox"));
};

/** The verbs that leave something in the island's own memory (a watch, a stream's marks, what an action sets, a `$:/state` or `$:/temp`
 *  title no document rests): their wiki outlasts its quiet after them, until the cap wants its place. */
export const leavesState = (verb: string, args: Readonly<Record<string, unknown>>): boolean => {
  const inner = callInnerVerbOf(verb, args), said = verb === "call" ? (args["params"] ?? {}) as Readonly<Record<string, unknown>> : args;
  return inner === "call" || inner === "filter-watch" || inner === "wiki-action" || inner === "carrier-act" || inner === "ewer-pour"
    || (inner === "tiddler-put" && /(?:^|#)\$:\/(state|temp)\//.test(String(said["title"] ?? "")));
};

/** The island's half of the grant's one ask: does the reach it was read under still stand? The vessel answers, and speaks again when a reach
 *  it vouched for turns (`answerWikiIslandAsks`). */
export interface GrantAsker {
  standing(under: string): Promise<WikiGrantStanding>;
  /** What the vessel last said of a turned reach; null while nothing says it turned. */
  turned(under: string): Exclude<WikiGrantStanding, "stands"> | null;
  /** Run `act` once when the reach turns; a later `act` under the same key takes its place. Answers the leave. */
  onTurn(under: string, key: string, act: () => void): () => void;
  /** The commands of another wiki, held between calls until they move. */
  readonly packOf: ReturnType<typeof keepPacks>;
  /** Have the vessel run one verb for the call it named `call`, as whoever it placed that call for. */
  run(ask: Omit<WikiMsg_CallAsk, "type" | "requestId">, signal: AbortSignal): Promise<Record<string, unknown>>;
  answer(msg: WikiMsg_GrantAnswer | WikiMsg_CallAnswer): void;
  /** The island goes: every ask, waiting or yet to come, reads unavailable. */
  close(): void;
}

export function makeGrantAsker(post: (msg: WikiMsg_GrantAsk | WikiMsg_CallAsk) => void): GrantAsker {
  const running = new Map<string, { readonly done: (answer: Record<string, unknown>) => void; readonly fail: (why: unknown) => void }>();
  const rested = (): VerbRefusal => new VerbRefusal("call-unanswered", "call-unanswered: the wiki rested while the vessel ran this; read it before asking again");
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
    packOf: keepPacks(),
    run: (ask, signal) => new Promise((resolve, reject) => {
      if (closed) { reject(rested()); return; }
      if (signal.aborted) { reject(signal.reason); return; }
      const requestId = `call-${++seq}`, leave = (): void => { running.delete(requestId); reject(signal.reason); };
      const settle = <T>(then: (value: T) => void) => (value: T): void => { running.delete(requestId); signal.removeEventListener("abort", leave); then(value); };
      running.set(requestId, { done: settle(resolve), fail: settle(reject) });
      signal.addEventListener("abort", leave, { once: true });
      try { post({ type: "wiki:call-ask", requestId, ...ask }); } catch (fault) { running.get(requestId)!.fail(fault); }
    }),
    answer: (msg) => {
      if (msg.type === "wiki:call-answer") {
        const ask = running.get(msg.requestId);
        if (msg.error === undefined) ask?.done(msg.result ?? {});
        else ask?.fail(msg.refusal === undefined ? new Error(msg.error) : new VerbRefusal(msg.refusal, msg.error));
        return;
      }
      const { requestId, under, standing } = msg;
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
    close: () => { closed = true; for (const settle of waiting.values()) settle("unavailable"); waiting.clear(); acts.clear(); for (const ask of [...running.values()]) ask.fail(rested()); },
  };
}

/** One bag's answer through the grant's layers, the face's first: a yes on any layer opens it. An ask that broke hides nothing, so where no
 *  layer says yes the verb refuses in the fault's own words, as the door does; else the topmost layer's own no answers. */
function reachThrough(layers: readonly (WikiGrantBags | undefined)[], access: "read" | "edit", bag: string): WikiGrantVerdict {
  const said = layers.flatMap((bags) => (bags && Object.hasOwn(bags, bag) ? [bags[bag]![access]] : []));
  const yes = said.find((verdict) => verdict.ok);
  if (yes) return yes;
  const broken = said.find((verdict) => verdict.fault);
  if (broken) throw new Error(broken.reason);
  return said[0] ?? { ok: false, reason: "the daemon's grant names no such bag" };
}

/** The refusal a verb draws once its face's reach stands no more. */
function turnedRefusal(standing: WikiGrantStanding, verb: string, slug: string): VerbRefusal {
  return standing === "stale"
    ? new VerbRefusal("wiki-grant-stale", `wiki-grant-stale: the reach of the face that gave this grant has turned since; ${verb} landed nothing in wiki "${slug}", so ask again under the face worn now`)
    : new VerbRefusal("wiki-grant-unread", `wiki-grant-unread: no daemon wiki stands to vouch for the face that gave this grant; ${verb} landed nothing in wiki "${slug}", so ask again once it stands`);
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

/** The reach each answered watch reads under, so a turn ends that reach's watches and no other's. */
const watchReach = new WeakMap<WatchEntry, string>();

/**
 * Run one granted verb over this island's engine. The grant decides everything the reactor asks about its asker.
 *
 * A VERB ASKED UNDER A FACE SERVES WHILE THAT FACE'S REACH STANDS, and never falls through to the place's reach under it: the act would land
 * as somebody who never asked. The vessel gets asked as the verb arrives, at each write cap, and before the answer leaves. Each write then
 * meets one last look where the record enters, in the write's own synchronous step: a layer's store asks the fence on the write's origin
 * (`ChangeOrigin.fence`), and the live wiki asks it before each hand (`wikiFencesRequest`). The look reads what the vessel has said by then.
 * ONE FAMILY LANDS WHOLE OR NOT AT ALL, AND AFTER THE TURN NOTHING MORE LANDS UNDER THAT FACE. A verb the turn stopped partway answers
 * `partial` and names what landed; one that had finished answers its own words and says the face turned. The place wears nothing that
 * turns, so its own asks skip all of it.
 */
export async function serveGranted(
  ctx: IslandContext, asker: GrantAsker, verb: string, rawArgs: Readonly<Record<string, unknown>>, grant: WikiGrant | undefined, placed: VerbContext["invocation"],
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  const slug = ctx.recipe.wikiSlug;
  if (grant === undefined) throw new VerbRefusal("wiki-grant-missing", `wiki-grant-missing: ${verb} runs in wiki "${slug}" under the grant the daemon island reads for its asker, and none rode beside it; ask through the wiki's door (\`lares get\`, \`lares put\`)`);
  if (grant.wiki !== slug) throw new VerbRefusal("wiki-grant-foreign", `wiki-grant-foreign: this grant opens wiki "${grant.wiki}", and "${slug}" runs here`);
  // Two hats may each run a wiki of one slug, so the slug alone lets one hat's grant into another's island.
  const hat = hatOfWikiId(ctx.wikiUri);
  if (hat !== (grant.hat ?? null)) throw new VerbRefusal("wiki-grant-foreign", `wiki-grant-foreign: this grant opens one face's "${slug}" wiki, and another face's runs here`);
  const { place, face, faceRealms, realmLabels, asker: hand, ask: asked } = grant;
  // A receipt names the act the caller placed, never the hop that carried it here.
  const invocation = asked ? { ...placed, ...asked.act } : placed;
  const kahu = face?.kahu ?? null, worn = face?.worn;
  /** Titles the live wiki took from this verb's hands (the shore carries them on), and titles a layer took from it straight. */
  const hands = new Set<string>(), stored = new Set<string>();
  const nothing = (): boolean => hands.size === 0 && stored.size === 0;
  const refused = (standing: WikiGrantStanding): VerbRefusal => turnedRefusal(standing, verb, slug);
  const heard = (): void => { const gone = face ? asker.turned(face.under) : null; if (gone) throw refused(gone); };
  const ask = async (): Promise<WikiGrantStanding> => (face ? asker.standing(face.under) : "stands");
  const vouched = async (): Promise<void> => { const standing = await ask(); if (standing !== "stands") throw refused(standing); };
  const fence = { look: heard, took: (titles: readonly string[]) => { for (const title of titles) stored.add(title); } };
  const landed = async (): Promise<Landed> => {
    const wrote = new Set(stored), unrested: string[] = [];
    for (const title of hands) {
      if (wikiHoldsHand(ctx.tw5, title)) await wikiTitlesRested(ctx.tw5, [title]).catch(() => {});
      if (wikiHoldsHand(ctx.tw5, title)) unrested.push(title); else wrote.add(title);
    }
    return { wrote: [...wrote], unrested };
  };
  await vouched();

  // THE CALLER LEAVES, OR THE FACE TURNS BEFORE ANYTHING LANDED: either ends a held verb.
  const ending = new AbortController();
  // WHAT THIS WIKI DOES NOT HOLD the vessel runs for the call it named, as whoever it placed that call for.
  const call = asked?.call;
  const past: PastThisWiki | null = call === undefined ? null : (name, said, linksAt) => {
    heard();
    return asker.run({ call, verb: name, args: { ...said }, ...(linksAt === undefined ? {} : { linksAt }) }, ending.signal);
  };
  const whole: TiddlerVerbOptions & Pick<MemeVerbOptions, "recipesStacking"> = {
    composite: ctx.composite,
    tw5: ctx.tw5,
    // A face's DAEMON wiki, the worn face's or a hat's, answers as every verb's own anchor, and never as a wiki named beside it.
    ...(slug !== DAEMON_WIKI_SLUG ? { wiki: { slug, gate: grant.gate } } : {}),
    kahuReach: () => { if (kahu !== null && "fault" in kahu) throw new Error(kahu.fault); return kahu; },
    ...(ctx.floorCanon ? { floorCanon: (bag: string) => { const floor = ctx.floorCanon!(bag); return floor ? floorReadFace({ bags: [floor] }) : null; } } : {}),
    ...(ctx.resolveByCid ? { resolveByCid: ctx.resolveByCid } : {}),
    ...(faceRealms ? { faceRealms: () => faceRealms } : {}),
    ...(realmLabels ? { realmLabels: () => realmLabels } : {}),
    ...(asked?.visits ? { visits: () => ({ ...asked.visits!, ...(past === null ? {} : {
      askWho: whoPast(past),
    }) }) } : {}),
    ...(past === null ? {} : {
      leads: wordPast(past),
      // THE HERM READS EVERY COMMAND: its cards cross once and stand here until they move (`kept-packs`).
      wikis: {
        of: async () => null,
        carriers: async (wiki: string) => slug === HERM_WIKI_SLUG || wiki !== HERM_WIKI_SLUG ? null
          : asker.packOf(wiki, async (_at, as) => await past("wiki-carriers", { recipe: wiki, ...(as === undefined ? {} : { as }) }) as { pack?: CallPack }),
        get: (said: Readonly<Record<string, unknown>>, at: VerbContext) => runsElsewhere(opts.wiki?.slug, "tiddler-get", said, false) ? past("tiddler-get", said) : makeTiddlerGetReactor(opts)(said, at),
      },
      leave: async ({ ctx: _ctx, ...left }: LeaveInput) => await past(LEAVE_FOR_FACE, left as unknown as Record<string, unknown>) as unknown as LeaveAnswer,
    }),
    ...(asked?.answered ? { answered: asked.answered } : {}),
    ...(asked?.stacking ? { recipesStacking: async () => asked.stacking! } : {}),
    ...(asked?.cards ? { directory: async () => directoryOfCards(asked.cards!, past) } : {}),
  };
  if (asked?.visit && !CROSS_FACE_READ_VERBS.has(verb)) throw new VerbRefusal("cross-face-write-refused", `cross-face-write-refused: a visit to this face's "${slug}" reads alone, and ${verb} may write; nothing landed`);
  const { opts, end: visitEnds } = asked?.visit ? await visitedOptions(whole) : { opts: whole, end: () => {} };
  const end = (): void => ending.abort(signal?.aborted ? signal.reason : undefined);
  if (signal?.aborted) end(); else signal?.addEventListener("abort", end, { once: true });
  const leaves = face ? [
    asker.onTurn(face.under, `verb:${invocation.requestId}`, () => { if (nothing()) end(); }),
    wikiFencesRequest(ctx.tw5, invocation.requestId, (title) => { heard(); hands.add(title); }),
  ] : [];
  const context: VerbContext = {
    daemon: ctx.composite,
    invocation,
    presenter: grant.presenter,
    signal: ending.signal,
    // With no face the place writes, under its own actor.
    worn: face ? { ...worn, fence } : { group: null },
    ...(hand ? { asker: hand } : {}),
    ...(asked?.signsAs ? { signsAs: async (at: string) => at === speaksFrom(slug) ? asked.signsAs! : null } : {}),
    // The door folds an address once, so a title that itself spells one stays the title.
    ...(asked ? { addressFolded: true, linksAt: asked.linksAt } : {}),
    cap: async (access, bag) => {
      if (access === "edit") await vouched();
      // A read after the act landed only words its answer, and `DEEDS` keeps what it read home.
      else if (nothing()) heard();
      return reachThrough([face?.bags, place.bags], access, bag);
    },
  };
  /** The verb's face turned: what it landed crosses, and a verb that landed nothing refuses. */
  const turnedAnswer = async (standing: WikiGrantStanding, answer: Readonly<Record<string, unknown>>, note: string): Promise<Record<string, unknown>> => {
    if (nothing()) throw refused(standing);
    return landedThenTurned(answer, standing, await landed(), note);
  };
  try {
    const args = await foldedDoorArgs(opts, verb, rawArgs, context);
    const served = (name: string): VerbReactor => async (said, at) => {
      if (WRITES.has(name)) for (const bag of Object.values(readContainer(said, name))) { refuseTw5DocsWrite(bag, name); refuseCatalogWrite(bag, name); }
      return GRANTED.get(name)!(opts)(said, at);
    };
    const answer = await (verb === "call" ? makeGrantedCallReactor(opts, served, past, asked?.cards !== undefined) : served(verb))(args, context);
    // A WATCH OUTLIVES ITS CALL in the book, and leaves it with the reach it reads under.
    if (face && verb === "filter-watch") {
      const book = watchBookOf(ctx.tw5.$tw.wiki as unknown as WatchWiki), entry = book.entry(String(answer["id"]));
      if (entry) watchReach.set(entry, face.under);
      // One act per reach, over the book as it stands then, so a watch that ends leaves nothing behind.
      asker.onTurn(face.under, "watches", () => { for (const id of book.ids()) if (watchReach.get(book.entry(id)!) === face.under) book.end(id); });
    }
    const standing = await ask();
    if (standing === "stands") return answer;
    return await turnedAnswer(standing, answer, `this write landed in wiki "${slug}" before the asking face turned; read it under the face worn now`);
  } catch (fault) {
    const gone = face ? asker.turned(face.under) : null;
    if (gone === null || nothing()) throw gone === null ? fault : refused(gone);
    return await turnedAnswer(gone, { recipe: slug, decision: "partial" },
      `the asking face turned after these records landed in wiki "${slug}", and the rest of ${verb} did not: ${fault instanceof Error ? fault.message : String(fault)}`);
  } finally {
    visitEnds();
    for (const leave of leaves) leave();
    signal?.removeEventListener("abort", end);
  }
}

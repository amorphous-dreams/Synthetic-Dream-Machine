/**
 * wiki-call-road — A CALL RUNS IN THE WIKI IT BEGINS IN, AND THE VESSEL RUNS WHAT THAT WIKI DOES NOT HOLD.
 *
 * `call` places one whole call in a wiki's own island under the grant of whoever asks, and names it while it runs. For a verb that island
 * does not hold it asks the vessel by that name (`wiki:call-ask`), and the vessel takes the asker, the face and the hand from its own
 * record, never from the island. Another wiki's verb crosses to that wiki's island; a verb of the house runs on the vessel's table; what
 * neither holds goes to `rest`.
 *
 * A VISIT CROSSES THE SAME WAY: a read that names another lit face runs in that face's own wiki, under that face's own grant, over the
 * layers it shares (`WikiGrantAsked.visit`), and the visitor's door (`crossFaceReactor`) refuses what no visit reaches. An ask that lists the
 * wikis, or visits every one, runs in the asker's own wiki beside the census this vessel took, and asks back for each wiki by name.
 *
 * THE NAME DIES WITH THE CALL: an ask for a call that ended refuses `call-closed`. AN ASK NEVER WIDENS ITS CALL: it runs for the same
 * asker under the reach that call's grant was read in, and once that reach turns it refuses `wiki-grant-stale`.
 *
 * `run` takes one verb with no call around it (a press, a record the vessel itself reads) by the same roads.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/wiki-call-road
 */
import {
  asksAVisit, asksForCards, crossGranted, gateRoutedVerb, LEAVE_FOR_FACE, makeCapVerify, needsGrant, refuseSeatCanonRouted, routedAddressesWiki, signerFor, speaksFrom,
  type GrantedVerbRoad, type LeaveAnswer, type LeaveInput, type SessionWorn, type VerbContext, type VerbTable,
} from "@lararium/tw5";
import type { WikiGrantAsked, WikiGrantCards } from "@lararium/mesh/island-protocol";
import type { CapabilityVerifier } from "@lararium/mesh/capability";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import type { Verb } from "@lararium/mesh/verb-tiddler";
import type { Hand } from "@lararium/mesh/session-contract";
import { repoReach, seatCallRoad, WHERE_LEADS, WHO_SIGNS } from "@lararium/mesh/repo-wear";
import { ledBy, type BookReader } from "@lararium/mesh/book-reader";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { DAEMON_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import { crossFaceReactor } from "./face-lane.js";
import type { FaceNames, WikiGrants } from "./wiki-grants.js";

/** Who asks, as the door that heard the call settled it. */
export interface CallAsker {
  /** The face's atom key (`0x…`), or the place's where none is worn. */
  readonly presenter: string;
  /** The session's face, where a face asks. */
  readonly worn?: SessionWorn;
  /** The hand that door read. */
  readonly asker?: Hand;
  /** Whom that face signs as in a wiki, by the wiki's slug (`VerbContext.signsAs`). */
  readonly signsAs?: (slug: string) => Promise<string | null>;
  /** The page that asked, where one did: a wiki it stands itself answers there, with its newest words, and a window its act raises opens there. */
  readonly page?: string;
}

/** A wiki as one asker stands in it: its slug, and the face's own hat where it stands beside the worn one. */
export interface AskedWiki { readonly slug: string; readonly hat?: string }

export interface CallRoadPorts {
  readonly repo: object;
  readonly composite: CompositeStore;
  /** The gate ahead of every verb asked here (`gateOf`). */
  readonly gate: Pick<VerbTable, "settled" | "admitRouted">;
  readonly grants: WikiGrants;
  readonly verifier: () => CapabilityVerifier | null;
  /** The vessel's own table, and which of its verbs ask their own caps. */
  readonly house: Pick<VerbTable, "get" | "has">;
  readonly asksItself: (verb: string) => boolean;
  /** The wiki a name reaches for one asker. */
  readonly wikiAt: (who: CallAsker, name: string) => Promise<AskedWiki>;
  /** Run a verb in a wiki's island, waking one that sleeps. */
  readonly place: (verb: Parameters<GrantedVerbRoad>[0], signal: AbortSignal, who: CallAsker) => Promise<Record<string, unknown>>;
  /** Wake a wiki so its layers lay, ahead of the grant that names them. */
  readonly wake: (island: string, who: CallAsker) => Promise<void>;
  /** Leave a thing for another face, at the doors this vessel answers. */
  readonly leave: (input: LeaveInput) => Promise<LeaveAnswer>;
  /** The atom key of the face lit under a handle index, or null where none stands. */
  readonly faceAt: (handleIndex: number) => string | null;
  /** Every wiki the lit faces reach, as this asker names them. */
  readonly census: (who: CallAsker) => Promise<WikiGrantCards>;
  /** What no wiki's island and no house verb answers yet. */
  readonly rest: (verb: string, args: Readonly<Record<string, unknown>>, who: CallAsker, signal: AbortSignal) => Promise<Record<string, unknown>>;
  readonly names?: FaceNames | null;
  /** The asker's own names, and whether their book still travels to this device. */
  readonly bookOf?: (who: CallAsker) => Promise<{ readonly names: BookReader; readonly waits: boolean } | null>;
}

export interface WikiCallRoad {
  /** Run one whole call in the wiki `name` as `who`. */
  readonly call: (who: CallAsker, name: string, args: Readonly<Record<string, unknown>>, signal?: AbortSignal) => Promise<Record<string, unknown>>;
  /** Run one verb as `who`, wherever it answers. */
  readonly run: (who: CallAsker, verb: string, args: Readonly<Record<string, unknown>>, signal?: AbortSignal) => Promise<Record<string, unknown>>;
  readonly stop: () => void;
}

/** One call while it runs. `under` stands null where the place asks, whose reach never turns. */
interface RunningCall { readonly who: CallAsker; readonly at: AskedWiki; readonly under: string | null; readonly requestId: string; readonly ending: AbortController }

export function standCallRoad(ports: CallRoadPorts): WikiCallRoad {
  const running = new Map<string, RunningCall>();

  const contextOf = (who: CallAsker, verb: string, args: Readonly<Record<string, unknown>>, requestId: string, signal: AbortSignal): VerbContext => ({
    daemon: ports.composite,
    invocation: {
      requestId, title: `lar:///ha.ka.ba/calls/${requestId}`, action: verb, args, targets: [], batchMode: "best-effort", status: "pending",
      requestedBy: who.presenter, requestedAt: new Date().toISOString(), ...(who.worn?.group === undefined ? {} : { face: who.worn.group }),
    } as Verb,
    presenter: who.presenter, local: true, signal,
    ...(who.worn ? { worn: who.worn } : {}), ...(who.asker ? { asker: who.asker } : {}), ...(who.page === undefined ? {} : { page: who.page }), ...(who.signsAs ? { signsAs: who.signsAs } : {}),
    cap: makeCapVerify(ports.verifier() ?? undefined, who.presenter, true),
  });

  /** Cross to a wiki's island under that asker's grant; `ride` hears the grant's reach before the verb leaves. */
  const cross = (who: CallAsker, at: AskedWiki, verb: string, context: VerbContext, asked: Omit<WikiGrantAsked, "act">, ride?: (under: string | null) => void): Promise<Record<string, unknown>> =>
    crossGranted({
      grantOf: (slug, ask, hat) => ports.grants.grantOf(slug, ask, hat),
      run: (invocation, signal, { asker, grant }) => {
        ride?.(grant.face?.under ?? null);
        return ports.place({ verb: invocation.action, args: { ...invocation.args }, requestedBy: context.presenter!, ...(asker ? { asker } : {}), grant }, signal!, who);
      },
      wake: (island) => ports.wake(island, who),
    }, { verb, args: { ...context.invocation.args }, ...at, asked }, context);

  const rides = async (who: CallAsker, at: AskedWiki, verb: string, args: Readonly<Record<string, unknown>>): Promise<Omit<WikiGrantAsked, "act">> => {
    const visits = ports.names?.visits(who), signsAs = await signerFor(verb, args, who.signsAs)(speaksFrom(at.slug));
    return { ...(signsAs === null ? {} : { signsAs }), ...(visits ? { visits: { self: visits.self, lit: visits.lit, dark: visits.dark } } : {}) };
  };

  /** Run `cross` as a named call, so the island it reaches may ask back while it runs. */
  const named = async <T>(who: CallAsker, at: AskedWiki, requestId: string, ending: AbortController, run: (call: string, ride: (under: string | null) => void) => Promise<T>): Promise<T> => {
    const call = crypto.randomUUID();
    try { return await run(call, (under) => { running.set(call, { who, at, under, requestId, ending }); }); }
    finally { running.delete(call); ending.abort(); }   // a verb still running for a call that ended leaves with it
  };
  /** An ending of one's own that also ends with `signal`. */
  const endingWith = (signal: AbortSignal | undefined): { readonly ending: AbortController; readonly leave: () => void } => {
    const ending = new AbortController(), end = (): void => ending.abort(signal?.reason);
    if (signal?.aborted) end(); else signal?.addEventListener("abort", end, { once: true });
    return { ending, leave: () => signal?.removeEventListener("abort", end) };
  };

  /** A read in another lit face's wiki: that face's own island answers, by its own standing read. */
  const visit = (who: CallAsker, verb: string, args: Readonly<Record<string, unknown>>, context: VerbContext, home: () => Promise<Record<string, unknown>>, linksAt: string | undefined): Promise<Record<string, unknown>> =>
    crossFaceReactor<{ readonly face: number; readonly wiki: string }>(verb, home, ({ face, wiki }) => async (said) => {
      const host: CallAsker = { presenter: `0x${ports.faceAt(face)}`, ...(who.page === undefined ? {} : { page: who.page }) };
      const there = await ports.wikiAt(host, wiki);
      return cross(host, there, verb, contextOf(host, verb, { ...said, recipe: wiki === DAEMON_WIKI_SLUG ? "default" : there.slug }, context.invocation.requestId, context.signal!), { visit: true, ...(linksAt === undefined ? {} : { linksAt }) });
    }, {
      mountedKey: () => who.presenter, mountedOrdinal: () => who.worn?.ordinal ?? null, lit: () => null, stands: (face) => ports.faceAt(face) !== null,
      view: async (face) => ({ face, wiki: DAEMON_WIKI_SLUG }), wikiView: async (face, wiki) => ({ face, wiki }),
      readAs: (face) => makeCapVerify(ports.verifier() ?? undefined, `0x${ports.faceAt(face)}`, true),
    })(args, context);

  /** Run one verb for whoever asks: in its wiki's island, on the vessel's table, or past both. `at` names the wiki of the call that asks. */
  const answer = async ({ who, at, requestId, signal, linksAt }: { readonly who: CallAsker; readonly at: AskedWiki | null; readonly requestId: string; readonly signal: AbortSignal; readonly linksAt?: string | undefined },
    verb: string, args: Readonly<Record<string, unknown>>): Promise<Record<string, unknown>> => {
    const context = contextOf(who, verb, args, requestId, signal);
    const granted = needsGrant(verb), own = verb === LEAVE_FOR_FACE || granted ? undefined : ports.house.get(verb);
    // A PRESS OF THE HOUSE'S OWN VERB meets the fence only where it aims at a wiki, as each verb a door hands the house does: the hand codes and the cap stand.
    const fenced = at !== null || own === undefined || ports.asksItself(verb) || routedAddressesWiki(context.invocation);
    if (fenced) await ports.gate.settled(verb, context);
    ports.gate.admitRouted(verb, context, fenced);
    // Every verb a wiki's island serves reads a `target` as a face; any other verb's `target` means what that verb says.
    if (granted && args["target"] !== undefined) {
      const { target: _face, ...home } = args;
      return visit(who, verb, args, context, () => answer({ who, at, requestId, signal, linksAt }, verb, home), linksAt);
    }
    if (granted) {
      const name = typeof args["recipe"] === "string" ? args["recipe"].trim() : "";
      const wiki = verb === "course-leave" || name === "" || name === "default" ? DAEMON_WIKI_SLUG : name;
      const there = wiki === at?.slug ? at : await ports.wikiAt(who, wiki);
      const asked = { ...await rides(who, there, verb, args), ...(linksAt === undefined ? {} : { linksAt }) };
      if (!asksAVisit(args) && !asksForCards(args)) return cross(who, there, verb, context, asked);
      const cards = await ports.census(who), { ending, leave } = endingWith(signal);
      try { return await named(who, there, requestId, ending, (call, ride) => cross(who, there, verb, { ...context, signal: ending.signal }, { ...asked, cards, call }, ride)); }
      finally { leave(); }
    }
    if (verb === LEAVE_FOR_FACE) return await ports.leave({ ...(args as unknown as Omit<LeaveInput, "ctx">), ctx: context }) as unknown as Record<string, unknown>;
    if (own === undefined) return ports.rest(verb, args, who, signal);
    refuseSeatCanonRouted(context.invocation, who.asker);
    const verifier = ports.verifier();
    if (verifier && !ports.asksItself(verb)) await gateRoutedVerb(context.invocation, verifier, who.presenter, true);
    return own(args, context);
  };

  const unseat = seatCallRoad(ports.repo, async ({ call, verb, args, linksAt }) => {
    const run = running.get(call);
    if (!run) throw new VerbRefusal("call-closed", `call-closed: ${verb} came for a call that ended, or one this vessel never placed; nothing ran`);
    const { who, at, under, requestId, ending } = run;
    if (under !== null && repoReach(ports.repo, who.presenter) !== under) {
      throw new VerbRefusal("wiki-grant-stale", `wiki-grant-stale: the reach of the face that placed this call has turned since; ${verb} ran nowhere, so ask again under the face worn now`);
    }
    if (verb === WHO_SIGNS) return { name: ports.names?.visits(who).whoOf?.(String(args["id"] ?? ""), String(args["wiki"] ?? "")) ?? null };
    if (verb === WHERE_LEADS) {
      const book = await ports.bookOf?.(who) ?? null, said = (name: string): string => (typeof args[name] === "string" ? args[name] : "");
      return book === null ? { ids: [] } : { ...ledBy(book.names, { realm: said("realm"), who: said("who"), wiki: said("wiki") }, book.waits) };
    }
    // A CALL RUNS NO CALL: each verb it reaches meets the gate by its own name.
    if (verb === "call") throw new VerbRefusal("call-nested", "call-nested: a call runs inside no other call; nothing ran");
    return answer({ who, at, requestId, signal: ending.signal, linksAt }, verb, args);
  });

  const road: WikiCallRoad = {
    call: async (who, name, args, signal) => {
      const at = await ports.wikiAt(who, name === "" || name === "default" ? DAEMON_WIKI_SLUG : name), requestId = crypto.randomUUID(), { ending, leave } = endingWith(signal);
      try {
        const context = contextOf(who, "call", args, requestId, ending.signal);
        await ports.gate.settled("call", context);
        ports.gate.admitRouted("call", context);
        const asked = await rides(who, at, "call", args);
        return await named(who, at, requestId, ending, (call, ride) => cross(who, at, "call", context, { ...asked, call }, ride));
      } finally { leave(); }
    },
    run: async (who, verb, args, signal = new AbortController().signal) => verb === "call"
      ? road.call(who, typeof args["here"] === "string" ? args["here"] : "", args, signal) : answer({ who, at: null, requestId: crypto.randomUUID(), signal }, verb, args),
    stop: () => { unseat(); for (const { ending } of running.values()) ending.abort(); running.clear(); },
  };
  return road;
}

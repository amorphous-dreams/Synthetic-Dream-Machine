/**
 * wiki-call-road — A CALL RUNS IN THE WIKI IT BEGINS IN, AND THE VESSEL RUNS WHAT THAT WIKI DOES NOT HOLD.
 *
 * `call` places one whole call in a wiki's own island under the grant of whoever asks, and names it while it runs. For a verb that island
 * does not hold it asks the vessel by that name (`wiki:call-ask`), and the vessel takes the asker, the face and the hand from its own
 * record, never from the island. Another wiki's verb crosses to that wiki's island; a verb of the house runs on the vessel's table; what
 * neither holds goes to `rest`.
 *
 * THE NAME DIES WITH THE CALL: an ask for a call that ended refuses `call-closed`. AN ASK NEVER WIDENS ITS CALL: it runs for the same
 * asker under the reach that call's grant was read in, and once that reach turns it refuses `wiki-grant-stale`.
 *
 * `run` takes one verb with no call around it (a press, a record the vessel itself reads) by the same roads.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/wiki-call-road
 */
import {
  asksAVisit, asksForCards, crossGranted, gateRoutedVerb, LEAVE_FOR_FACE, makeCapVerify, needsGrant, refuseSeatCanonRouted, routedAddressesWiki,
  type GrantedVerbRoad, type LeaveAnswer, type LeaveInput, type SessionWorn, type VerbContext, type VerbTable,
} from "@lararium/tw5";
import type { CapabilityVerifier } from "@lararium/mesh/capability";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import type { Verb } from "@lararium/mesh/verb-tiddler";
import type { Hand } from "@lararium/mesh/session-contract";
import { repoReach, seatCallRoad } from "@lararium/mesh/repo-wear";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { DAEMON_WIKI_SLUG, hatWikiId } from "@lararium/mesh/wiki-recipe";
import type { FaceNames, WikiGrants } from "./wiki-grants.js";

/** Who asks, as the door that heard the call settled it. */
export interface CallAsker {
  /** The face's atom key (`0x…`), or the place's where none is worn. */
  readonly presenter: string;
  /** The session's face, where a face asks. */
  readonly worn?: SessionWorn;
  /** The hand that door read. */
  readonly asker?: Hand;
  /** The persona KEL's prefix of the face that speaks. */
  readonly lineage?: string;
  /** The page that asked, where one did: a wiki it stands itself answers there, with its newest words. */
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
  /** Whether a wiki's engine stands or may stand past `rest`. Absent, every wiki's does. */
  readonly standsApart?: (island: string, who: CallAsker) => boolean;
  /** Leave a thing for another face, at the doors this vessel answers. */
  readonly leave: (input: LeaveInput) => Promise<LeaveAnswer>;
  /** What no wiki's island and no house verb answers yet: a visit to another face, the cards of every wiki. */
  readonly rest: (verb: string, args: Readonly<Record<string, unknown>>, who: CallAsker, signal: AbortSignal) => Promise<Record<string, unknown>>;
  readonly names?: FaceNames | null;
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
    ...(who.worn ? { worn: who.worn } : {}), ...(who.asker ? { asker: who.asker } : {}), ...(who.lineage ? { lineage: who.lineage } : {}),
    cap: makeCapVerify(ports.verifier() ?? undefined, who.presenter, true),
  });

  /** Cross to a wiki's island under that asker's grant; `ride` hears the grant's reach before the verb leaves. */
  const cross = (who: CallAsker, at: AskedWiki, verb: string, context: VerbContext, asked: Record<string, unknown>, ride?: (under: string | null) => void): Promise<Record<string, unknown>> =>
    crossGranted({
      grantOf: (slug, ask, hat) => ports.grants.grantOf(slug, ask, hat),
      run: (invocation, signal, { asker, grant }) => {
        ride?.(grant.face?.under ?? null);
        return ports.place({ verb: invocation.action, args: { ...invocation.args }, requestedBy: context.presenter!, ...(asker ? { asker } : {}), grant }, signal!, who);
      },
      wake: (island) => ports.wake(island, who),
    }, { verb, args: { ...context.invocation.args }, ...at, asked }, context);

  const rides = (who: CallAsker): Record<string, unknown> => {
    const visits = ports.names?.visits(who);
    return { ...(who.lineage ? { lineage: who.lineage } : {}), ...(visits ? { visits: { self: visits.self, lit: visits.lit, dark: visits.dark } } : {}) };
  };
  const apart = (who: CallAsker, { slug, hat }: AskedWiki): boolean => ports.standsApart?.(hat === undefined ? slug : hatWikiId(hat, slug), who) !== false;

  /** Run one verb for whoever asks: in its wiki's island, on the vessel's table, or past both. `at` names the wiki of the call that asks. */
  const answer = async ({ who, at, requestId, signal, linksAt }: { readonly who: CallAsker; readonly at: AskedWiki | null; readonly requestId: string; readonly signal: AbortSignal; readonly linksAt?: string | undefined },
    verb: string, args: Readonly<Record<string, unknown>>): Promise<Record<string, unknown>> => {
    const context = contextOf(who, verb, args, requestId, signal);
    const past = verb === LEAVE_FOR_FACE || args["target"] !== undefined || asksAVisit(args) || asksForCards(args), granted = !past && needsGrant(verb);
    const own = past || granted ? undefined : ports.house.get(verb);
    // A PRESS OF THE HOUSE'S OWN VERB meets the fence only where it aims at a wiki, as each verb a door hands the house does: the hand codes and the cap stand.
    const fenced = at !== null || own === undefined || ports.asksItself(verb) || routedAddressesWiki(context.invocation);
    if (fenced) await ports.gate.settled(verb, context);
    ports.gate.admitRouted(verb, context, fenced);
    if (granted) {
      const name = typeof args["recipe"] === "string" ? args["recipe"].trim() : "";
      const wiki = verb === "course-leave" || name === "" || name === "default" ? DAEMON_WIKI_SLUG : name;
      const there = wiki === at?.slug ? at : await ports.wikiAt(who, wiki);
      if (apart(who, there)) return cross(who, there, verb, context, { ...rides(who), ...(linksAt === undefined ? {} : { linksAt }) });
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
    // A CALL RUNS NO CALL: each verb it reaches meets the gate by its own name.
    if (verb === "call") throw new VerbRefusal("call-nested", "call-nested: a call runs inside no other call; nothing ran");
    return answer({ who, at, requestId, signal: ending.signal, linksAt }, verb, args);
  });

  const road: WikiCallRoad = {
    call: async (who, name, args, signal) => {
      const at = await ports.wikiAt(who, name === "" || name === "default" ? DAEMON_WIKI_SLUG : name), requestId = crypto.randomUUID(), call = crypto.randomUUID();
      const ending = new AbortController(), leave = (): void => ending.abort(signal?.reason);
      if (signal?.aborted) leave(); else signal?.addEventListener("abort", leave, { once: true });
      try {
        if (!apart(who, at)) return await ports.rest("call", args, who, ending.signal);
        const context = contextOf(who, "call", args, requestId, ending.signal);
        await ports.gate.settled("call", context);
        ports.gate.admitRouted("call", context);
        return await cross(who, at, "call", context, { ...rides(who), call }, (under) => { running.set(call, { who, at, under, requestId, ending }); });
      } finally {
        running.delete(call);
        signal?.removeEventListener("abort", leave);
        ending.abort();   // a verb still running for a call that ended leaves with it
      }
    },
    run: async (who, verb, args, signal = new AbortController().signal) => verb === "call"
      ? road.call(who, typeof args["here"] === "string" ? args["here"] : "", args, signal) : answer({ who, at: null, requestId: crypto.randomUUID(), signal }, verb, args),
    stop: () => { unseat(); for (const { ending } of running.values()) ending.abort(); running.clear(); },
  };
  return road;
}

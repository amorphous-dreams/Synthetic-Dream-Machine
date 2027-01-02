/**
 * island-verb-ask — the vessel's MAIN THREAD places one verb on its daemon island and awaits the answer.
 *
 * A person's command reaches an island verb through the verb socket, which commits a receipt and then awaits the
 * answer the island hands the vessel's answer ring (`answer-home` `answerRingOf`). The main thread itself sometimes owes
 * the island a question that no person typed: the settle a fold sets off asks `seat-duties`, where a face's group keys
 * live. The one road (hand the invocation to the island over its direct channel, then read the whole answer off the ring
 * when it stands) stands in `@lararium/mesh/island-verb-ask`, which the browser's vessel worker rides too; this module
 * gates it on the isolate's engine watch and signs the vessel's own asks. The answer store holds the verdict entry alone,
 * so an id whose answer left the ring (a restart, the ring's bound) answers its verdict with an empty output, and a caller
 * that needs the body asks again under a fresh id.
 *
 * NO TIMER. The ask settles when the answer stands, or when its caller abandons it (the composition that asked
 * tears down). Nothing here measures a wait or decides by one.
 *
 * WHAT MAY RIDE THIS ROAD. A verb's arguments cross to the island and its answer waits in the vessel's memory; its
 * verdict entry waits in the vessel's answer store, memory alone. Nothing a sealed entry holds rides here: a sealed entry's
 * act rides the custody door (`sealed-acts`).
 */
import { islandAskRefusal, type EngineWatch } from "./engine-watch.js";
import { newRequestId } from "@lararium/mesh/verb-tiddler";
import type { ActSigner } from "@lararium/mesh/named-act";
import { signSeatDutiesAsk } from "@lararium/mesh/seat-duties";
import { type CompositeStore } from "@lararium/mesh/composite-store";
import { askIslandVerb as askOnIsland, IslandAskAbandoned, type IslandAsk, type PlaceIslandVerb } from "@lararium/mesh/island-verb-ask";

export { IslandVerbRefused, IslandAskAbandoned, type IslandAsk, type PlaceIslandVerb } from "@lararium/mesh/island-verb-ask";

/**
 * Place `verb` on the daemon island and await its outcome (`@lararium/mesh/island-verb-ask`), past THE SOCKET'S GATES
 * (`islandAskRefusal`): the vessel's own watches ask here, past the socket, so the isolate's engine watch gates them too.
 */
export function askIslandVerb(opts: Omit<Parameters<typeof askOnIsland>[0], "gate"> & {
  /** The isolate's engine watch the gate reads (`engine-watch`); absent, the isolate's own. */
  readonly engine?: EngineWatch;
}): IslandAsk {
  const { engine, ...ask } = opts;
  return askOnIsland({ ...ask, gate: (verb, args) => islandAskRefusal(verb, args, engine) });
}

/**
 * ASK THE ISLAND'S `seat-duties` VERB AS THE VESSEL. The verb answers its own vessel's main thread alone
 * (kapae#/what-the-code-holds): each ask carries the vessel key's signature over its own request id and the facts
 * it hands in, and this function holds the one place that signature gets made. Its two callers stand on the main
 * thread: the settle a fold sets off, and the store door's entry for `lares edge settle`.
 */
export function askSeatDuties(opts: {
  readonly answers:      Pick<CompositeStore, "get" | "subscribe">;
  readonly placeVerb:    PlaceIslandVerb;
  readonly facts:        { readonly fleetRoot: string; readonly acts: readonly unknown[]; readonly rolled: readonly string[] };
  /** The vessel's own key and its signer: the proof the island reads, and the requester it names. */
  readonly vesselKey:    string;
  /** The open face that asks, as its session's door names it (`lit:h<N>`). */
  readonly face?:        string;
  readonly sign:         ActSigner;
  /**
   * Book this ask under the session seated now (`SessionSignBook.hold`), released once the ask settles. A roll the verb
   * leaves owed settles under that session's signer inside the same act, as a session's own seal would settle it; with
   * no session seated it books nothing and the roll stays owed for the next session act.
   */
  readonly hold?:        (requestId: string, verb: string) => () => void;
}): IslandAsk {
  const requestId = newRequestId();
  const release = opts.hold?.(requestId, "seat-duties") ?? (() => {});
  const facts = { fleetRoot: opts.facts.fleetRoot, acts: opts.facts.acts, rolled: opts.facts.rolled };
  let inner: IslandAsk | null = null;
  let abandoned = false;
  const answer = signSeatDutiesAsk({ requestId, facts, sign: opts.sign }).then((ask) => {
    if (abandoned) throw new IslandAskAbandoned("seat-duties");
    inner = askIslandVerb({
      answers: opts.answers, placeVerb: opts.placeVerb,
      verb: "seat-duties", args: { facts, ask }, requestedBy: `0x${opts.vesselKey}`, ...(opts.face === undefined ? {} : { face: opts.face }), requestId,
    });
    return inner.answer;
  });
  void answer.then(release, release);
  return { answer, abandon: () => { abandoned = true; inner?.abandon(); release(); } };
}

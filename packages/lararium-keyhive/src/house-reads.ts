/**
 * house-reads — THE READS A CARD ASKS OF THE HOUSE, on whichever vessel stands: the offers on a Nexus's table, each against canon now,
 * and what the asking face vowed on its own intent plane. Both read documents alone and answer data; whoever holds an engine paints it.
 * A third read answers from the vessel's own journal (`standJournalRead`).
 *
 * The daemon island stands them over its own Repo, and a browser's vessel over its own (`vessel-bindings`).
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/house-reads
 */
import { makeIntentViewReactor, registerOfferReads, VERB_SURFACE, type CanonOfferReads, type VerbTable } from "@lararium/tw5";
import type { Repo } from "@lararium/mesh/automerge";
import { canonOfferDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { personaBagIdFor, personaSiblingBagIds } from "@lararium/mesh/persona-scope";
import { isVerbRefusal, VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { FaceBindings } from "./face-bindings.js";
import type { FaceVotums } from "./face-votums.js";

export const HOUSE_READS: ReadonlySet<string> = new Set(["offer-list", "offer-show", "intent-view"]);

/** The Nexus's offer table over one Repo. */
export const offerBoardOver = (repo: Repo): CanonOfferReads["board"] => async (nexus) => {
  const handle = await materializeSharedLarDoc(repo, canonOfferDocUrl(nexus), "board:canon-offer");
  return { doc: () => handle.doc(), change: (fn) => handle.change(fn) };
};

export interface HouseReadPorts extends Pick<CanonOfferReads, "nexus" | "canon"> {
  readonly repo: Repo;
  readonly callingFace: FaceBindings["callingFace"];
  /** What a lit face's own door shows of its plane, or null while no door stands. */
  readonly shows: FaceVotums<never>["shows"];
  /** Paint a face's intents where this vessel holds an engine; null where the asker holds no read on them. */
  readonly paints?: (answer: Readonly<Record<string, unknown>> | null) => void;
}

export function standHouseReads(registry: Pick<VerbTable, "register">, ports: HouseReadPorts): void {
  registerOfferReads(registry, { nexus: ports.nexus, canon: ports.canon, board: offerBoardOver(ports.repo) }, VERB_SURFACE);
  const view = makeIntentViewReactor((context) => {
    const face = ports.callingFace(context), group = face?.personaGroupId;
    if (!group) throw new VerbRefusal("waking-floor", "waking-floor: no face asks here, so no intent plane reads; light a face first");
    const show = ports.shows(group);
    if (show === null) throw new VerbRefusal("intent-door-shut", "intent-door-shut: this face's own intent door stands not yet; ask again once its planes arrive");
    return { bag: personaSiblingBagIds(personaBagIdFor(group))!.intents, face: face?.handleIndex ?? null, show };
  });
  registry.register("intent-view", async (args, context) => {
    try {
      const answer = await view(args, context);
      if (args["target"] === undefined) ports.paints?.(answer);   // one intent's own page moves no pane
      return answer;
    } catch (error) {
      if (isVerbRefusal(error) && error.reason === "intent-view-no-capability") ports.paints?.(null);
      throw error;
    }
  });
}

/** `events`, the read `lar:///engine.status.follows` names: the journal of the vessel that answers, a node's on its disk and a browser's in memory. */
export function standJournalRead(registry: Pick<VerbTable, "register">, read: (args: Record<string, unknown>, signal?: AbortSignal) => Promise<object>): void {
  registry.register("events", async (args, context) => await read(args as Record<string, unknown>, context.signal) as Record<string, unknown>);
}

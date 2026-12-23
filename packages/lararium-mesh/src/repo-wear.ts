/**
 * repo-wear — THE ACTOR DOOR A REPO WEARS: each Repo a composition stands (the vessel's own, an island's) seats the door
 * its stores write a worn face's change through, and every store built over that Repo's documents reads it there.
 *
 * A store lands a write whose origin names a face (`ChangeOrigin.face`) under the actor that face derives for the
 * document (`AutomergeDocStore`'s `wear`), or refuses `worn-face-unwritable`. The stores of one Repo are built at many
 * sites (a recipe's layers, a verb's reach, a catalog's plane), and every one of them takes `wearOf(repo)`: a door that
 * reads the Repo's seat at write time, so a store built before its Repo's seat stood still writes through it, and a
 * Repo with no seat refuses by name rather than land a face's write under the engine's actor.
 *
 * The seat is keyed by the Repo itself (one per composition or island), never by a call: the face still rides each
 * write's own origin, so no ambient face crosses an async hop.
 */
import { isVerbRefusal, VerbRefusal } from "./verb-refusal.js";
import type { FaceActorDoor } from "./automerge-doc-store.js";
import type { DaemonMsg_WearActorRequest, DaemonMsg_WearActorResult, WikiGrantStanding, WikiMsg_GrantAnswer, WikiMsg_GrantAsk } from "./island-protocol.js";

const seats = new WeakMap<object, FaceActorDoor>();

/** Seat `door` on `repo`: every store `wearOf(repo)` built writes a worn face's change through it. Answers the unseat. */
export function seatRepoWear(repo: object, door: FaceActorDoor): () => void {
  seats.set(repo, door);
  return () => { if (seats.get(repo) === door) seats.delete(repo); };
}

/**
 * The store options that seat a Repo's actor door: `new AutomergeDocStore(handle, bag, wearOf(repo))`. The door reads the
 * Repo's seat when a face's write arrives; with none seated, it refuses `worn-face-unwritable`. A site with no Repo at
 * hand passes none and holds no door (its store refuses a face's write the same way).
 */
export function wearOf(repo: object | null | undefined): { readonly wear?: FaceActorDoor } {
  if (repo === null || repo === undefined) return {};
  return {
    wear: {
      actor: (face, documentId, replica) => {
        const door = seats.get(repo);
        if (!door) {
          return Promise.reject(new VerbRefusal("worn-face-unwritable", "worn-face-unwritable: a write names a face, and the Repo its store stands over seats no actor door; it refuses rather than land under the engine's actor"));
        }
        return door.actor(face, documentId, replica);
      },
    },
  };
}

const reaches = new WeakMap<object, string>();

/**
 * THE REACH A REPO STANDS UNDER: the mark its worn daemon-face wiki minted for the reach it gives now. The daemon island seats it on
 * its own Repo and names it to the vessel, which seats it on the vessel's Repo. A grant carries the mark it was read under, so a
 * rotation or a face that leaves turns the mark, and every grant read before it serves no more. Answers the unseat.
 */
export function seatRepoReach(repo: object, mark: string): () => void {
  reaches.set(repo, mark);
  heardReach(repo);
  return () => { if (reaches.get(repo) === mark) { reaches.delete(repo); heardReach(repo); } };
}

const reachListeners = new WeakMap<object, Set<() => void>>();
const heardReach = (repo: object): void => { for (const heard of [...reachListeners.get(repo) ?? []]) heard(); };

/** Hear each turn of the reach standing on a Repo. Answers the leave. */
function onRepoReach(repo: object, heard: () => void): () => void {
  const listeners = reachListeners.get(repo) ?? new Set();
  reachListeners.set(repo, listeners.add(heard));
  return () => { listeners.delete(heard); };
}

/** The mark of the reach standing on a Repo, or null where no daemon-face wiki stands. */
export function repoReach(repo: object): string | null { return reaches.get(repo) ?? null; }

/** Answer one island's ask for the actor a face derives, off the vessel Repo's seated door. No Repo refuses by name. */
export async function answerWearActor(repo: object | null, ask: DaemonMsg_WearActorRequest): Promise<DaemonMsg_WearActorResult> {
  const base = { type: "daemon:wear-actor-result" as const, requestId: ask.requestId };
  const door = wearOf(repo).wear;
  if (!door) return { ...base, refusal: "worn-face-unwritable" };
  try { return { ...base, actor: await door.actor(ask.face, ask.documentId, ask.replica) }; }
  catch (err) { return { ...base, refusal: isVerbRefusal(err) ? err.reason : "worn-face-unwritable" }; }
}

/**
 * THE VESSEL ANSWERS A WIKI ISLAND'S TWO ASKS, one answerer for every vessel: the actor a granted write lands under, and whether the
 * reach a grant was read under still stands. Each vessel's pool hangs it on the island's channel as the island spawns. An island
 * handed no Repo (a session's own) draws a refusal to each, so no ask waits on silence. Answers the detach.
 *
 * A REACH THE VESSEL VOUCHED FOR GETS ONE MORE WORD, unasked, the moment it turns: the last ask's answer crosses again with what the
 * reach reads now. So a verb still running on the island hears its face turn, and a watch nobody moves ends.
 */
export function answerWikiIslandAsks(port: { post(msg: unknown): void; listen(cb: (msg: unknown) => void): () => void }, repo: object | null): () => void {
  const post = (msg: DaemonMsg_WearActorResult | WikiMsg_GrantAnswer): void => { try { port.post(msg); } catch { /* the island went away */ } };
  const standingOf = (under: string): WikiGrantStanding => {
    const mark = repo === null ? null : repoReach(repo);
    return mark === null ? "unavailable" : mark === under ? "stands" : "stale";
  };
  let vouched: { readonly requestId: string; readonly under: string } | null = null;
  const unhear = repo === null ? () => {} : onRepoReach(repo, () => {
    if (vouched === null || standingOf(vouched.under) === "stands") return;
    const gone = vouched;
    vouched = null;
    post({ type: "wiki:grant-answer", ...gone, standing: standingOf(gone.under) });
  });
  const unlisten = port.listen((raw) => {
    const ask = raw as Partial<DaemonMsg_WearActorRequest> | Partial<WikiMsg_GrantAsk> | null;
    if (typeof ask?.requestId !== "string") return;
    if (ask.type === "wiki:grant-ask") {
      const under = String(ask.under), standing = standingOf(under);
      if (standing === "stands") vouched = { requestId: ask.requestId, under };
      post({ type: "wiki:grant-answer", requestId: ask.requestId, under, standing });
    }
    else if (ask.type === "daemon:wear-actor-request") void answerWearActor(repo, ask as DaemonMsg_WearActorRequest).then(post);
  });
  return () => { unhear(); unlisten(); };
}

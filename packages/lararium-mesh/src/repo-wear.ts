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
import type { DaemonMsg_ReachStands, DaemonMsg_WearActorRequest, DaemonMsg_WearActorResult, WikiGrantStanding, WikiMsg_GrantAnswer, WikiMsg_GrantAsk } from "./island-protocol.js";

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

const reaches = new WeakMap<object, { readonly mark: string; readonly left: Map<string, number> }>();

/**
 * THE REACH A DAEMON WIKI GIVES, seated on a Repo under a mark its life mints. The daemon island seats it on its own Repo and names it to
 * the vessel, which seats it on the vessel's (`hearRepoReach`). Each face reads its own mark off it (`repoReach`), and a grant carries the
 * mark of the face it speaks for. A new life turns every face's mark. Answers the unseat.
 */
export function seatRepoReach(repo: object, mark: string): () => void {
  reaches.set(repo, { mark, left: new Map() });
  heardReach(repo);
  return () => { if (reaches.get(repo)?.mark === mark) { reaches.delete(repo); heardReach(repo); } };
}

/** One atom key, however a door spells it. */
const faceKeyOf = (face: string): string => encodeURIComponent(face.trim().toLowerCase().replace(/^0x/, ""));

/** A face leaves: its own mark turns, so every grant read for it serves no more, and no other face's moves. */
export function turnRepoReach(repo: object, face: string): void {
  const reach = reaches.get(repo), key = faceKeyOf(face);
  if (!reach) return;
  reach.left.set(key, (reach.left.get(key) ?? 0) + 1);
  heardReach(repo);
}

/** Seat what the daemon island said of its reach on the vessel's Repo: a life, or one face leaving it. Answers the unseat of that life. */
export function hearRepoReach(repo: object, said: DaemonMsg_ReachStands): () => void {
  if (said.left === undefined) return seatRepoReach(repo, said.mark);
  if (reaches.get(repo)?.mark === said.mark) turnRepoReach(repo, said.left);
  return () => { if (reaches.get(repo)?.mark === said.mark) { reaches.delete(repo); heardReach(repo); } };
}

const reachListeners = new WeakMap<object, Set<() => void>>();
const heardReach = (repo: object): void => { for (const heard of [...reachListeners.get(repo) ?? []]) heard(); };

/** Hear each turn of the reach standing on a Repo. Answers the leave. */
export function onRepoReach(repo: object, heard: () => void): () => void {
  const listeners = reachListeners.get(repo) ?? new Set();
  reachListeners.set(repo, listeners.add(heard));
  return () => { listeners.delete(heard); };
}

/** The mark of the reach one face (by its atom key) holds on a Repo now, or null where no daemon wiki stands. Both Repos read the same. */
export function repoReach(repo: object, face: string): string | null {
  const reach = reaches.get(repo), key = faceKeyOf(face);
  return reach ? `${reach.mark}/${key}/${reach.left.get(key) ?? 0}` : null;
}

/** What a Repo reads of a mark some face's grant carries. */
function reachStanding(repo: object | null, under: string): WikiGrantStanding {
  const reach = repo === null ? undefined : reaches.get(repo);
  if (!reach) return "unavailable";
  const at = under.lastIndexOf("/"), face = under.lastIndexOf("/", at - 1);
  return under.slice(0, face) === reach.mark && under.slice(at + 1) === String(reach.left.get(under.slice(face + 1, at)) ?? 0) ? "stands" : "stale";
}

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
  /** Each mark vouched for and still standing, by the ask that last read it. */
  const vouched = new Map<string, string>();
  const unhear = repo === null ? () => {} : onRepoReach(repo, () => {
    for (const [under, requestId] of [...vouched]) {
      const standing = reachStanding(repo, under);
      if (standing === "stands") continue;
      vouched.delete(under);
      post({ type: "wiki:grant-answer", requestId, under, standing });
    }
  });
  const unlisten = port.listen((raw) => {
    const ask = raw as Partial<DaemonMsg_WearActorRequest> | Partial<WikiMsg_GrantAsk> | null;
    if (typeof ask?.requestId !== "string") return;
    if (ask.type === "wiki:grant-ask") {
      const under = String(ask.under), standing = reachStanding(repo, under);
      if (standing === "stands") vouched.set(under, ask.requestId);
      post({ type: "wiki:grant-answer", requestId: ask.requestId, under, standing });
    }
    else if (ask.type === "daemon:wear-actor-request") void answerWearActor(repo, ask as DaemonMsg_WearActorRequest).then(post);
  });
  return () => { unhear(); unlisten(); };
}

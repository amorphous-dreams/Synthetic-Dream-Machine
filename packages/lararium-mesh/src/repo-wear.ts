/**
 * repo-wear — THE REACH A DAEMON WIKI GIVES, seated on the Repo it stands over: a grant names the mark it was read under, and a
 * mark that turned serves no more.
 */
import type { DaemonMsg_ReachStands, WikiGrantStanding, WikiMsg_CallAnswer, WikiMsg_CallAsk, WikiMsg_GrantAnswer, WikiMsg_GrantAsk } from "./island-protocol.js";
import { isVerbRefusal } from "./verb-refusal.js";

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

/** Runs one verb for a call that runs in a wiki's island, as the asker the vessel recorded for that call (`WikiMsg_CallAsk`). */
export type CallRoad = (ask: Omit<WikiMsg_CallAsk, "type" | "requestId">) => Promise<Record<string, unknown>>;
const callRoads = new WeakMap<object, CallRoad>();

/**
 * What a call that runs asks its vessel when an address names a person by id: `{ id, wiki }`, answered `{ name }`, null where no open
 * face signs by it there. The ids stay with the vessel, one answer at a time, and no door outside a running call hears the word.
 */
export const WHO_SIGNS = "who-signs";
/**
 * What a call that runs asks its vessel when a word leads nowhere in its wiki: `{ wiki }` beside the `realm` or the `who` it stood with, answered
 * by where that one word leads in the asker's own names book (`ledBy`). The book stays with the vessel. The road reads who asks off the call it
 * placed, so a field that names a face changes nothing.
 */
export const WHERE_LEADS = "where-leads";

/** Seat the road a wiki island's calls take out of their wiki, on the vessel's Repo. Answers the unseat. */
export function seatCallRoad(repo: object, road: CallRoad): () => void {
  callRoads.set(repo, road);
  return () => { if (callRoads.get(repo) === road) callRoads.delete(repo); };
}

/**
 * THE VESSEL ANSWERS A WIKI ISLAND'S ASK, one answerer for every vessel: whether the reach a grant was read under still stands,
 * and what a verb the island does not hold answers for a call that runs there (`seatCallRoad`). Each vessel's pool hangs it on the island's channel as the island spawns. An island
 * handed no Repo (a session's own) draws a refusal, so no ask waits on silence. Answers the detach.
 *
 * A REACH THE VESSEL VOUCHED FOR GETS ONE MORE WORD, unasked, the moment it turns: the last ask's answer crosses again with what the
 * reach reads now. So a verb still running on the island hears its face turn, and a watch nobody moves ends.
 */
export function answerWikiIslandAsks(port: { post(msg: unknown): void; listen(cb: (msg: unknown) => void): () => void }, repo: object | null): () => void {
  const post = (msg: WikiMsg_GrantAnswer | WikiMsg_CallAnswer): void => { try { port.post(msg); } catch { /* the island went away */ } };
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
    const ask = raw as Partial<WikiMsg_GrantAsk> | Partial<WikiMsg_CallAsk> | null;
    if (typeof ask?.requestId !== "string") return;
    if (ask.type === "wiki:call-ask") {
      const { type: _type, requestId, ...asked } = ask as WikiMsg_CallAsk, road = repo === null ? undefined : callRoads.get(repo);
      if (!road) { post({ type: "wiki:call-answer", requestId, refusal: "call-needs-daemon", error: `call-needs-daemon: ${asked.verb} runs past this wiki, and no road leads out of it here; nothing landed` }); return; }
      void Promise.resolve().then(() => road(asked)).then(
        (result) => post({ type: "wiki:call-answer", requestId, result }),
        (fault: unknown) => post({ type: "wiki:call-answer", requestId, error: fault instanceof Error ? fault.message : String(fault), ...(isVerbRefusal(fault) ? { refusal: fault.reason } : {}) }));
    }
    if (ask.type === "wiki:grant-ask") {
      const under = String(ask.under), standing = reachStanding(repo, under);
      if (standing === "stands") vouched.set(under, ask.requestId);
      post({ type: "wiki:grant-answer", requestId: ask.requestId, under, standing });
    }
  });
  return () => { unhear(); unlisten(); };
}

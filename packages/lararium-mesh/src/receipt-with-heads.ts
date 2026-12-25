/**
 * receipt-with-heads — the vessel's answer to a wiki island's receipt request that names its heads.
 *
 * The island lays an edit in its own Repo; the vessel's Repo holds a copy that reaches storage. The ask names the
 * heads the island holds of each document, and the vessel answers only once its own copy holds every one of them and
 * has flushed the documents. The wait rides the handle's `heads-changed` event and carries no timer. A document the
 * vessel holds no handle for, and a malformed ask, answer with no receipt issued.
 *
 * AN ISLAND THAT RESTS ITS OWN DOCUMENT (`rest-door`): the vessel holds no copy of it, so the receipt reads the vessel's own
 * count of that document's saves through the door. It issues once no save still writes and the last one landed, and it
 * refuses by name where the store refused the last save. The vessel opens no handle for the document.
 *
 * Canon: lar:///ha.ka.ba/lares/docs/pono/dreamdom#/what-a-sink-keeps
 */
import { hasHeads } from "@automerge/automerge";
import type { AutomergeUrl, DocHandle, DocumentId, Repo } from "@automerge/automerge-repo";
import type { IslandMsg_ReceiptRequest } from "./island-protocol.js";
import { restDoorOf } from "./rest-door.js";

/** How a receipt for a document its island rests itself ends: issued (null), or the refusal by name. */
type DoorVerdict = { readonly why: string; readonly stalled?: boolean } | null;

/**
 * The door's answer for one document the vessel holds no copy of: `undefined` where no island rests it (the vessel's own copy
 * must answer), else the verdict. The vessel's own count decides: every save it took has left its store's hands, the last one
 * landed, and no island that held the document went before handing its bytes over.
 */
async function doorVerdictOf(repo: Pick<Repo, "handles">, documentId: string, heads: readonly string[] | undefined, asker: string | undefined): Promise<DoorVerdict | undefined> {
  const door = restDoorOf(repo as Repo);
  if (door === null || repo.handles[documentId as DocumentId] !== undefined) return undefined;
  const saves = await door.rests(documentId, { ...(heads !== undefined && heads.length > 0 ? { heads } : {}), ...(asker !== undefined ? { asker } : {}) });
  if (!saves.held) return undefined;
  if (saves.failed !== null) return { why: `save-failed-at-rest: the vessel's store refused the last save of ${documentId} (${saves.failed})` };
  if (saves.gone) return { stalled: true, why: `stalled: the island that rests ${documentId} went before it handed its bytes over` };
  if (saves.vouched === false) return { stalled: true, why: `stalled: no living island says its copy of ${documentId} holds the heads asked about` };
  return null;
}

/** Backstop only: the primary stall is a closed channel the vessel reads. How many changes the vessel's copy may take without holding the island's heads before the ask answers stalled (rounds, never a timer). */
export const RECEIPT_STALL_ROUNDS = 512;
const MAX_HEADS = 1024;
const MAX_DOCUMENTS = 64;
const HEAD_HASH = /^[0-9a-f]{64}$/;

export async function answerReceiptWithHeads(repo: Repo | null, ask: IslandMsg_ReceiptRequest, islandPeer?: string): Promise<{ issued: boolean; stalled?: boolean; why?: string }> {
  if (!repo) return { issued: false, why: "no vessel Repo stands" };
  const heads = ask.heads;
  if (typeof heads !== "object" || heads === null || !Array.isArray(ask.documentIds) || ask.documentIds.length > MAX_DOCUMENTS) return { issued: false, why: "malformed receipt request" };
  const written: DocumentId[] = [];
  for (const id of ask.documentIds) {
    if (typeof id !== "string") return { issued: false, why: "malformed receipt request" };
    const named = Object.hasOwn(heads, id) ? heads[id] : undefined;
    if (!Array.isArray(named) || named.length > MAX_HEADS || !named.every((h) => typeof h === "string" && HEAD_HASH.test(h))) return { issued: false, why: "malformed receipt request" };
    const viaDoor = await doorVerdictOf(repo, id, named as string[], islandPeer);
    if (viaDoor === null) continue;
    if (viaDoor !== undefined) return { issued: false, ...viaDoor };
    const handle = repo.handles[id as DocumentId] as DocHandle<unknown> | undefined;
    if (!handle) return { issued: false, why: "the vessel holds no copy of the document" };
    if (named.length > 0) {
      const holds = (): boolean => { try { return hasHeads(handle.doc() as Parameters<typeof hasHeads>[0], named); } catch { return false; } };
      if (!holds()) {
        let rounds = 0;
        let channelClosed = false;
        const arrived = await new Promise<boolean>((resolve) => {
          const finish = (done: boolean): void => { handle.off("heads-changed", onChange); repo.networkSubsystem.off("peer-disconnected", onGone); resolve(done); };
          const onChange = (): void => {
            const done = holds();
            if (done || ++rounds >= RECEIPT_STALL_ROUNDS) finish(done);
          };
          // A closed channel carries no heads: the vessel reads that fact, not a count.
          const onGone = ({ peerId }: { peerId: string }): void => { if (peerId === islandPeer) { channelClosed = true; finish(holds()); } };
          handle.on("heads-changed", onChange);
          if (islandPeer !== undefined) {
            repo.networkSubsystem.on("peer-disconnected", onGone);
            if (!repo.peers.includes(islandPeer as never)) { channelClosed = true; finish(holds()); }
          }
        });
        if (!arrived) return { issued: false, stalled: true, why: channelClosed ? `stalled: the island's channel closed before the vessel's copy of ${id} held its heads` : `stalled: the vessel's copy of ${id} changed ${RECEIPT_STALL_ROUNDS} times without holding the island's heads` };
      }
    }
    written.push(handle.documentId);
  }
  try { if (written.length > 0) await repo.flush(written); } catch (error) { return { issued: false, why: error instanceof Error ? error.message : String(error) }; }
  return { issued: true };
}

/** The ask `answerReceiptWithHeads` reads, built for a document set whose heads the island named. It rides no port. */
function receiptAskOf(documentIds: readonly string[], heads: Readonly<Record<string, readonly string[]>>): IslandMsg_ReceiptRequest {
  return { requestId: "receipt-in-store", documentIds: [...documentIds], heads: Object.fromEntries(documentIds.map((id) => [id, [...heads[id]!]])) } as IslandMsg_ReceiptRequest;
}

/**
 * THE RECEIPT CAPABILITY'S WHOLE ACT, one helper both hosts call (the node's vessel and the browser's): no host keeps a
 * second copy, so a host that passed no island peer or never re-found a derived document cannot drift from the other:
 * wait until each named document has reached `repo`, then flush them into its store.
 * It resolves only after the store holds every one durably, so an acknowledgment never runs ahead of the save.
 *
 * A document an island just minted reaches this Repo over the island's sync leg alone, and the ask rides a faster
 * road than that leg's handshake. Until the Repo has met the island's peer, `unavailable` says nothing about the
 * island's copy, so the ask waits for `legReady` (the leg standing, the Repo having met its peer) and then reads;
 * an `unavailable` after that is the peers' own answer and rejects. `onClose` (the teardown subscription) ends the wait when the vessel stands
 * down. No timer runs here; the asking island's own patience bounds the wait from its side.
 */
export async function receiptInStore(
  repo: Pick<Repo, "find" | "flush"> & Partial<Pick<Repo, "findWithProgress" | "handles" | "networkSubsystem" | "peers">>,
  documentIds: readonly string[],
  leg?: { readonly ready: Promise<unknown>; readonly onClose: (fn: () => void) => () => void },
  heads?: Readonly<Record<string, readonly string[]>>,
  /**
   * THE VESSEL'S REST, as the receipt reads it. `name`: the vessel's own house island asks this receipt, so each document it
   * names is this vessel's own mint and joins the clear-name roster before the flush (`SealedDocumentStore#solicited`; the map
   * still seals what it maps). `heldOf`: the refusal holding a save in memory (`SealedDocumentStore#heldRefusalOf`); a save
   * held unnamed has not reached rest, so the flush that kept it acknowledges nothing. `looseOf`: how many of a document's
   * content saves rest in this process's memory alone (`SealedDocumentStore#loose`); any such hold (`save-unbooked`,
   * `save-unmapped`, `save-unsealed` with no sealed-pending rest) acknowledges nothing either.
   */
  rest?: { readonly name?: (documentId: string) => Promise<unknown> | void; readonly heldOf: (documentId: string) => string | null; readonly looseOf?: (documentId: string) => number },
): Promise<void> {
  for (const id of documentIds) await rest?.name?.(id);
  // A FLUSH INTO MEMORY IS NO RECEIPT (ruling 2026-12-09, "acknowledge only after durable"): a document whose save still waits
  // unnamed (no bag and no roster names it), or whose save rests in memory alone under any hold, refuses by name.
  const durable = (): void => {
    const held = documentIds.filter((id) => rest?.heldOf(id) === "save-unnamed");
    if (held.length > 0) throw new Error(`save-unnamed: ${held.join(", ")} waits in memory, unnamed; no receipt until a bag names it`);
    const loose = documentIds.flatMap((id) => {
      const n = rest?.looseOf?.(id) ?? 0;
      return n > 0 ? [`${id} (${n} save(s) held ${rest?.heldOf(id) ?? "in memory"})`] : [];
    });
    if (loose.length > 0) throw new Error(`save-rests-in-memory: ${loose.join(", ")} rests in memory alone; no receipt until the save reaches disk`);
  };
  let islandPeer: string | undefined;
  if (leg) {
    // The teardown subscription leaves when the wait settles, so a completed ask holds nothing of the capability.
    const stood = await new Promise<{ peer: unknown } | null>((resolve, reject) => {
      const off = leg.onClose(() => resolve(null));
      leg.ready.then((peer) => { off(); resolve({ peer }); }, (error: unknown) => { off(); reject(error); });
    });
    if (stood === null) throw new Error(`the vessel stood down before the island's sync leg stood (${documentIds.join(", ")})`);
    if (typeof stood.peer === "string") islandPeer = stood.peer;
  }
  const named = heads && documentIds.length > 0 && documentIds.every((id) => (heads[id]?.length ?? 0) > 0);
  if (named && repo.findWithProgress && repo.handles) {
    // The island names the heads it holds. A derived id the vessel asked for earlier may stand cached unavailable, and
    // that says nothing of the island's copy: the vessel's copy has to come to hold the heads, so the wait rides the
    // handle's own `heads-changed`, never a find that settled before the bytes could arrive.
    // A document its island rests itself stays unopened here: the door's count answers for it.
    const replicas: string[] = [];
    for (const id of documentIds) {
      const viaDoor = await doorVerdictOf(repo as Pick<Repo, "handles">, id, heads![id], islandPeer);
      if (viaDoor === undefined) { replicas.push(id); repo.findWithProgress(`automerge:${id}` as AutomergeUrl); }
      else if (viaDoor !== null) throw new Error(viaDoor.why);
    }
    if (replicas.length > 0) {
      const answer = await answerReceiptWithHeads(repo as unknown as Repo, receiptAskOf(replicas, heads!), islandPeer);
      if (!answer.issued) throw new Error(answer.why ?? "the vessel's copy did not come to hold the island's heads");
    }
    durable();
    return;
  }
  for (const id of documentIds) await repo.find(`automerge:${id}` as AutomergeUrl);
  await repo.flush(documentIds as DocumentId[]);
  durable();
}

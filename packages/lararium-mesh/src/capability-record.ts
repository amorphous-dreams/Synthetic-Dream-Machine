/**
 * CapabilityRecord — the ONE record a vessel hands an island AT CONSTRUCTION.
 *
 * The vessel holds the authority (its store, its cid plane, its fleet board, its key); an island holds only what its
 * record carries. No process-global setter stands behind it: two vessels in one process hand their islands two
 * records, and a capability one vessel stands never reaches another's island. A member the vessel never stands reads
 * absent, and an ask that needs it refuses by name.
 *
 *   receipt       ask for a durability receipt: resolves once every named document rests in the vessel's store, the
 *                 heads the island holds named beside it. Replaces the four process-global island setters.
 *   cas           the bytes a cid names, or null (a miss stays a miss).
 *   dyad          the vessel's reading of one device edge on one fleet root.
 *   sessionSign   a LIFT capability: sign through the session that placed a call. A herm is the floor every Lararium
 *                 stands on and signs nothing; only a lifted floor (a Nexus-anchored session) holds this member, so a
 *                 record composed at the floor carries none and the ask refuses by name (`signer-unavailable`).
 *
 * The vessel MAY stand a member after it constructs the island (the transport stands late): the island reads the
 * member from ITS record at ask time, never from shared module state.
 *
 * Canon: lar:///ha.ka.ba/lares/docs/pono/test-recut-road
 */
import type { EdgeStanding } from "./edge-kapae.js";
import type {
  IslandMsg_CasBlock, IslandMsg_DyadAsk, IslandMsg_DyadRead, IslandMsg_PluginsAsk, IslandMsg_PluginsRead,
  IslandMsg_ReceiptIssued, IslandMsg_ReceiptRequest, IslandMsg_RestAnswer, IslandMsg_RestAsk, IslandMsg_SessionSign, IslandMsg_SessionSigned, SessionOwnChain,
} from "./island-protocol.js";
import type { WikiRecipe } from "./wiki-recipe.js";

/** The vessel's answer to an island's receipt ask — resolves once every named document rests in the vessel's store. */
export type ReceiptIssuer = (documentIds: readonly string[], heads?: Readonly<Record<string, readonly string[]>>) => Promise<void>;
/** The vessel's answer to an island's `cas:want` — verified bytes, or null. */
export type CasFetcher = (cid: string) => Promise<Uint8Array | null>;
/** The vessel's reading of one device edge on one fleet root. */
export type DyadReader = (fleetRoot: string, deviceKey: string) => EdgeStanding | Promise<EdgeStanding>;

/** The vessel's answer to a daemon island's `session:sign` ask — read the booked session, sign through it, or refuse by name. */
export type SessionSignDoor = (ask: Pick<IslandMsg_SessionSign, "op" | "ask" | "verb" | "payload" | "face">) => Promise<
  { readonly certificate: unknown; readonly subject: string; readonly chain: SessionOwnChain; readonly foldRead: boolean; readonly counted: readonly string[]; readonly unanswered: readonly string[]; readonly face?: string }
  | { readonly own: true; readonly chain: SessionOwnChain; readonly foldRead: boolean; readonly counted: readonly string[]; readonly unanswered: readonly string[] }
  | { readonly signature: string } | { readonly refusal: string }>;

/** The plugin CIDs one recipe loads, or the resolver's refusal. */
export type RecipePluginsVerdict = { readonly ok: true; readonly pluginCids: readonly string[]; readonly pagePluginCids?: readonly string[] } | { readonly ok: false; readonly error: string };
/** The vessel's one plugin resolver for a recipe: its mounts and its daemon island's engines read the same answer. */
export type RecipePlugins = (recipe: WikiRecipe) => Promise<RecipePluginsVerdict>;

export interface CapabilityRecord {
  receipt?: ReceiptIssuer | undefined;
  cas?: CasFetcher | undefined;
  dyad?: DyadReader | undefined;
  sessionSign?: SessionSignDoor | undefined;
  /** The vessel's document store door (`sealed-rest.ts`): attached to each daemon island's port as it spawns, so the
   *  vessel's Repo seals and opens through the holder there, and the island asks the vessel for a bag's live document.
   *  The answer is the detach. Absent → the vessel's sealed rest reaches no island. */
  docStore?: ((port: { post(msg: unknown): void; listen(cb: (msg: unknown) => void): () => void }) => () => void) | undefined;
  /** Does the vessel's rest hold a document sealed? The daemon island's secret home asks before each secret act
   *  (`vesselRestAsker`, `sealed-rest.ts`). Absent → the rest reads unread (`rest-unread`). */
  restsSealed?: ((documentId: string) => Promise<boolean>) | undefined;
  /** Does the vessel's map name a document, sealed or clear? A visit asks before it opens another face's working layer (`vesselRestAsker` with `reads: "named"`). */
  restsNamed?: ((documentId: string) => Promise<boolean>) | undefined;
  /** Do these heads of a document rest in the vessel's sealed rest (`headsRestAt`, `sealed-rest.ts`)? A projector's Synced
   *  base pins only what sealed: each island's tree asks before a pin reaches its directory. Absent → every heads ask
   *  answers `unread`, and each pin stays pending in memory. */
  restsAt?: ((documentId: string, heads: readonly string[]) => Promise<"rested" | "waiting" | "unread">) | undefined;
  /** Hear each document whose save rested with nothing left waiting in memory (the vessel's save book): an island's pending
   *  pins of it ask `restsAt` again. The answer stops the hearing. Absent → no word, and pins ask at each settle alone. */
  rested?: ((listener: (documentId: string) => void) => () => void) | undefined;
  /** The vessel's plugin resolver, the one its mounts read. The daemon island asks it before it composes a wiki's engine. */
  plugins?: RecipePlugins | undefined;
}

// ── THE ANSWERS, vessel side ────────────────────────────────────────────────────────────────────────
// Each answer reads the member it needs FROM THE RECORD at ask time, so a vessel may stand a member after the spawn and
// drop it at a lock or a teardown. An absent member refuses by name; a fault reads as the same refusal, never a fault
// the island must survive. Both vessels answer through these (the node over a `worker_threads` port, the browser over
// a Web Worker), so one island ask draws one answer whatever thread hosts the vessel.

/** Answer one `receipt:request`: a record with no `receipt` standing answers `issued: false`, naming the absence. */
export async function answerReceipt(caps: CapabilityRecord, ask: Pick<IslandMsg_ReceiptRequest, "requestId" | "documentIds" | "heads">): Promise<IslandMsg_ReceiptIssued> {
  const base = { type: "receipt:issued" as const, requestId: ask.requestId };
  const receipt = caps.receipt;
  if (!receipt) return { ...base, issued: false, why: "ReceiptCapabilityUnavailable: no receipt capability stands on this vessel" };
  try { await receipt(ask.documentIds, ask.heads); return { ...base, issued: true, proof: { documentIds: [...ask.documentIds] } }; }
  catch (e) { return { ...base, issued: false, why: e instanceof Error ? e.message : String(e) }; }
}

/** Answer one dyad ask, failing closed (`aside`) on a missing capability, a fault or a malformed reading. */
export async function answerDyad(caps: CapabilityRecord, ask: Pick<IslandMsg_DyadAsk, "requestId" | "fleetRoot" | "deviceKey">): Promise<IslandMsg_DyadRead> {
  const base = { type: "dyad:read" as const, requestId: ask.requestId };
  if (typeof ask.fleetRoot !== "string" || typeof ask.deviceKey !== "string") return { ...base, standing: "aside" };
  const dyad = caps.dyad;
  if (!dyad) return { ...base, standing: "aside" };
  try {
    const standing = await dyad(ask.fleetRoot, ask.deviceKey);
    return { ...base, standing: standing === "clear" || standing === "aside" || standing === "owing" || standing === "returned" || standing === "unknown" ? standing : "aside" };
  } catch { return { ...base, standing: "aside" }; }
}

/** Answer one `session:sign` through the record's `sessionSign`; no door, a malformed ask or a fault each refuse by name.
 *  A record composed at the floor carries no door, so its ask answers `signer-unavailable`. */
export async function answerSessionSign(caps: CapabilityRecord, ask: Partial<IslandMsg_SessionSign> & { requestId: string }): Promise<IslandMsg_SessionSigned> {
  const base = { type: "session:signed" as const, requestId: ask.requestId };
  if ((ask.op !== "read" && ask.op !== "sign" && ask.op !== "own") || typeof ask.ask !== "string" || typeof ask.verb !== "string" ||
      (ask.op === "sign" && !(ask.payload instanceof Uint8Array)) || (ask.face !== undefined && typeof ask.face !== "string")) return { ...base, refusal: "signer-unavailable" };
  const door = caps.sessionSign;
  if (!door) return { ...base, refusal: "signer-unavailable" };
  try {
    const answer = await door({ op: ask.op, ask: ask.ask, verb: ask.verb, ...(ask.payload ? { payload: ask.payload } : {}), ...(typeof ask.face === "string" ? { face: ask.face } : {}) });
    return { ...base, ...answer } as IslandMsg_SessionSigned;
  } catch { return { ...base, refusal: ask.op === "sign" ? "signer-refused" : "signer-unavailable" }; }
}

/** Answer one `rest:ask`. A vessel that stands no `restsSealed` door reads nothing, so it answers `rest-unread` and the
 *  island's guard rests no byte; a malformed ask or a fault of the rest answers its refusal by name. Only the door's own
 *  reading answers unsealed. */
export async function answerRestAsk(caps: CapabilityRecord, ask: Partial<IslandMsg_RestAsk> & { requestId: string }): Promise<IslandMsg_RestAnswer> {
  const base = { type: "rest:answer" as const, requestId: ask.requestId };
  if (typeof ask.documentId !== "string" || ask.documentId.length === 0) return { ...base, refused: "ask-malformed" };
  if (ask.reads === "named") {
    const restsNamed = caps.restsNamed;
    if (!restsNamed) return { ...base, refused: "rest-unread" };
    try { return { ...base, named: (await restsNamed(ask.documentId)) === true }; } catch { return { ...base, refused: "rest-fault" }; }
  }
  const restsSealed = caps.restsSealed;
  if (!restsSealed) return { ...base, refused: "rest-unread" };
  try { return { ...base, sealed: (await restsSealed(ask.documentId)) === true }; } catch { return { ...base, refused: "rest-fault" }; }
}

/** Answer one `plugins:ask` through the record's `plugins`; a record without it, or a fault, answers a refusal. */
export async function answerPluginsAsk(caps: CapabilityRecord, ask: Pick<IslandMsg_PluginsAsk, "requestId" | "recipe">): Promise<IslandMsg_PluginsRead> {
  const verdict = await (caps.plugins?.(ask.recipe) ?? Promise.reject(new Error("this vessel resolves no recipe's plugins")))
    .catch((e: unknown): RecipePluginsVerdict => ({ ok: false, error: e instanceof Error ? e.message : String(e) }));
  return { type: "plugins:read", requestId: ask.requestId, verdict: verdict.ok ? { ok: true, pluginCids: verdict.pluginCids } : { ok: false, error: verdict.error } };
}

/**
 * THE VESSEL'S HALF OF THE SETTLEMENT ROUND (L29, 2026-11-07). The vessel answers every receipt ask whenever asked, during the
 * island's submit too. Once the island says `receipt:asks-done` and every answer still being made has posted, `close` runs ONCE
 * (the vessel sends `receipt:close`). No clock: the island's own word and the answers end the round, and the vessel's force-kill
 * stays the one liveness for a worker wedged alive. Each vessel door that answers receipts (the wiki pool, the node daemon worker,
 * the browser daemon) holds one per island.
 */
export function receiptSettlement(close: () => void): { answering<T>(answer: Promise<T>): Promise<T>; asksDone(): void } {
  let answering = 0;
  let asked = false;
  let closed = false;
  const settle = (): void => {
    if (!asked || answering !== 0 || closed) return;
    closed = true;
    close();
  };
  return {
    answering(answer) {
      answering++;
      return answer.finally(() => { answering--; settle(); });
    },
    asksDone() { asked = true; settle(); },
  };
}

/**
 * THE DYAD ASK, island side, over any port: the island asks `dyad:ask` and the vessel's record answers through its `dyad`
 * member (`answerDyad`), off the fleet board it folds into the edge ledger its own Repo keeps. The island keeps no ledger:
 * custody follows the keys, and the ledger seals nothing. An answer naming no standing the island knows reads `aside`, and
 * a post that fails reads `aside` at once. The node's daemon island asks through this over its `worker_threads` channel
 * (`vesselDyadAsker`), and a browser daemon island asks through it over its worker port.
 */
export function islandDyadAsker(
  port: { post(msg: unknown): void; listen(cb: (msg: unknown) => void): unknown },
  opts: { readonly idPrefix: string },
): DyadReader {
  const pending = new Map<string, (standing: EdgeStanding) => void>();
  port.listen((raw) => {
    const m = raw as Partial<IslandMsg_DyadRead> | null;
    if (!m || m.type !== "dyad:read" || typeof m.requestId !== "string") return;
    const settle = pending.get(m.requestId);
    if (!settle) return;
    pending.delete(m.requestId);
    const standing = m.standing;
    settle(standing === "clear" || standing === "aside" || standing === "owing" || standing === "returned" || standing === "unknown" ? standing : "aside");
  });
  let seq = 0;
  return (fleetRoot, deviceKey) => new Promise<EdgeStanding>((resolve) => {
    const requestId = `${opts.idPrefix}-${++seq}`;
    pending.set(requestId, resolve);
    try { port.post({ type: "dyad:ask", requestId, fleetRoot, deviceKey } satisfies IslandMsg_DyadAsk); }
    catch { pending.delete(requestId); resolve("aside"); }
  });
}

/** THE PLUGINS ASK, island side: the vessel's resolver over the island's port. */
export function islandPluginsAsker(
  port: { post(msg: unknown): void; listen(cb: (msg: unknown) => void): unknown },
  opts: { readonly idPrefix: string },
): RecipePlugins {
  const pending = new Map<string, (verdict: RecipePluginsVerdict) => void>();
  port.listen((raw) => {
    const m = raw as Partial<IslandMsg_PluginsRead> | null;
    if (m?.type !== "plugins:read" || typeof m.requestId !== "string" || !m.verdict) return;
    pending.get(m.requestId)?.(m.verdict);
    pending.delete(m.requestId);
  });
  let seq = 0;
  return (recipe) => new Promise((resolve) => {
    const requestId = `${opts.idPrefix}-${++seq}`;
    pending.set(requestId, resolve);
    try { port.post({ type: "plugins:ask", requestId, recipe } satisfies IslandMsg_PluginsAsk); }
    catch (e) { pending.delete(requestId); resolve({ ok: false, error: e instanceof Error ? e.message : String(e) }); }
  });
}

/** The island's half of the receipt capability: resolves once the vessel's store acknowledges every named document at rest. */
export type IslandReceiptAsker = (documentIds: readonly string[], gateForCall?: Promise<void>, heads?: Record<string, string[]>) => Promise<void>;

/**
 * THE RECEIPT CAPABILITY, island side, over any port. An island's Repo keeps no store for a document it mints beside its own
 * bag; the vessel's Repo saves it. The asker posts `receipt:request` and resolves on `receipt:issued` with `issued: true` and
 * the storage proof naming the same documents; an unissued answer rejects, so the caller records no pointer. The node's
 * daemon island asks through it over its `worker_threads` channel (`vesselReceiptAsker`), and a browser daemon island over
 * its worker port: an island that asks through none mints documents no store keeps, and a reload finds its bindings empty.
 */
export function islandReceiptAsker(
  port: { post(msg: unknown): void; listen(cb: (msg: unknown) => void): unknown },
  opts: { readonly idPrefix: string; readonly gateClear?: Promise<void> },
): IslandReceiptAsker {
  const pending = new Map<string, (answer: IslandMsg_ReceiptIssued) => void>();
  port.listen((raw) => {
    const m = raw as Partial<IslandMsg_ReceiptIssued> | null;
    if (!m || m.type !== "receipt:issued" || typeof m.requestId !== "string") return;
    const settle = pending.get(m.requestId);
    if (!settle) return;
    pending.delete(m.requestId);
    settle(m as IslandMsg_ReceiptIssued);
  });
  let seq = 0;
  const ask = (documentIds: readonly string[], heads?: Record<string, string[]>) => {
    let cancel = () => {};
    const promise = new Promise<void>((resolve, reject) => {
      const requestId = `${opts.idPrefix}-${++seq}`;
      const settleWith = (answer: IslandMsg_ReceiptIssued): void => {
        const proof = answer.proof?.documentIds;
        if (answer.issued === true && Array.isArray(proof) && proof.length === documentIds.length
          && documentIds.every((id, index) => proof[index] === id)) resolve();
        else reject(new Error(`the vessel's store did not acknowledge ${documentIds.join(", ")} at rest (${answer.why ?? "missing storage proof"})`));
      };
      pending.set(requestId, settleWith);
      cancel = () => { pending.delete(requestId); };
      const message: IslandMsg_ReceiptRequest = { type: "receipt:request", requestId, documentIds: [...documentIds], ...(heads ? { heads } : {}) };
      try { port.post(message); } catch (error) { pending.delete(requestId); reject(error); }
    });
    return { promise, cancel };
  };
  return async (documentIds, gateForCall, heads) => {
    const gate = gateForCall ?? opts.gateClear;
    if (!gate) { await ask(documentIds, heads).promise; return; }
    // A reply heard during proof remains provisional, including an early refusal.
    const provisional = ask(documentIds, heads);
    void provisional.promise.catch(() => undefined);
    try { await gate; } finally { provisional.cancel(); }
    await ask(documentIds, heads).promise;
  };
}

/** The island-to-vessel kinds the record answers, each by the member of its own name. */
export const RECORD_ASKS = ["cas:want", "receipt:request", "dyad:ask", "session:sign"] as const;

/**
 * Answer a DAEMON island's asks through its record, over any port: `cas:want`, `receipt:request`, `dyad:ask` and
 * `session:sign`. Returns the unsubscribe. The node answers over its `worker_threads` channel by
 * kind (`worker-handle.ts`); a browser vessel worker answers its daemon island here.
 */
export function answerIslandAsks(port: { post(msg: unknown): void; listen(cb: (msg: unknown) => void): () => void }, caps: CapabilityRecord): () => void {
  const reply = (msg: unknown): void => { try { port.post(msg); } catch { /* the island went away: nothing to answer */ } };
  const settlement = receiptSettlement(() => reply({ type: "receipt:close" }));
  const detachDocStore = caps.docStore?.(port) ?? (() => {});
  const stop = port.listen((raw) => {
    const m = raw as { type?: unknown; requestId?: unknown; [k: string]: unknown } | null;
    // The island's word reads whole, as at every island door: a type with any other key is no asks-done.
    if (m?.type === "receipt:asks-done") { if (Object.keys(m).length === 1) settlement.asksDone(); return; }
    if (!m || typeof m.requestId !== "string") return;
    const requestId = m.requestId;
    switch (m.type) {
      case "cas:want": {
        if (typeof m["cid"] !== "string") return;
        const cas = caps.cas;
        const answer = (bytes: Uint8Array | null): void => reply({ type: "cas:block", requestId, bytes } satisfies IslandMsg_CasBlock);
        if (!cas) { answer(null); return; }
        cas(m["cid"]).then(answer, () => answer(null));
        return;
      }
      case "receipt:request": {
        const ids = m["documentIds"];
        if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string")) return;
        const heads = m["heads"];
        void settlement.answering(answerReceipt(caps, { requestId, documentIds: ids, ...(heads && typeof heads === "object" ? { heads: heads as Record<string, string[]> } : {}) })
          .then(reply, () => reply({ type: "receipt:issued", requestId, issued: false })));
        return;
      }
      case "dyad:ask":
        void answerDyad(caps, { requestId, fleetRoot: m["fleetRoot"] as string, deviceKey: m["deviceKey"] as string }).then(reply);
        return;
      case "session:sign":
        void answerSessionSign(caps, m as Partial<IslandMsg_SessionSign> & { requestId: string }).then(reply);
        return;
      case "rest:ask":
        void answerRestAsk(caps, m as Partial<IslandMsg_RestAsk> & { requestId: string }).then(reply);
        return;
      case "plugins:ask":
        void answerPluginsAsk(caps, { requestId, recipe: m["recipe"] as WikiRecipe }).then(reply);
        return;
      default:
        return;
    }
  });
  return () => { stop(); detachDocStore(); };
}

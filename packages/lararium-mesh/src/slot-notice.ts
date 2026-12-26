/**
 * slot-notice — THE DAEMON ISLAND NAMES EACH SLOT'S DOCUMENT TO ITS VESSEL, before that document's first byte moves.
 *
 * The vessel decides which island may reach which document (`wiki-island-reach`), and a document's address says nothing of the
 * wiki or the face it belongs to. The island's resolvers know, so each answer they give crosses here. A notice carries names
 * alone, never a key and never a body.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/slot-notice
 */
interface Port { post(msg: unknown): void; listen(cb: (msg: unknown) => void): () => void }

/** Whose document a notice names: the place's own floor, a carried canon binding, another lit face's; none of them for the worn face. */
export interface SlotNoticeMark { readonly floor?: true; readonly lifted?: true; readonly sibling?: true }
/** Island → vessel. With a `requestId` the island waits for `slot:filed` before its caller writes. */
export interface SlotMsg_Named extends SlotNoticeMark { readonly type: "slot:named"; readonly bagId: string; readonly documentId: string; readonly requestId?: string }
/** Vessel → island. */
export interface SlotMsg_Filed { readonly type: "slot:filed"; readonly requestId: string }

const NO_MARK: SlotNoticeMark = Object.freeze({});
let asked = 0;

/** Name `documentId` as `bagId`'s document. A vessel that went away hears nothing. */
export function nameSlotDoc(port: Pick<Port, "post">, bagId: string, documentId: string, mark: SlotNoticeMark = NO_MARK): void {
  try { port.post({ type: "slot:named", bagId, documentId, ...mark } satisfies SlotMsg_Named); } catch { /* the vessel went away */ }
}

/** Name it and wait until the vessel filed it. The wait ends on the vessel's answer, or on a post the port refuses. */
export function nameSlotDocFiled(port: Port, bagId: string, documentId: string): Promise<void> {
  const requestId = `slot-${++asked}`;
  return new Promise((settle) => {
    const stop = port.listen((msg) => {
      const m = msg as Partial<SlotMsg_Filed> | null;
      if (m?.type === "slot:filed" && m.requestId === requestId) { stop(); settle(); }
    });
    try { port.post({ type: "slot:named", bagId, documentId, requestId } satisfies SlotMsg_Named); } catch { stop(); settle(); }
  });
}

/** The vessel's side: file each notice, then answer one that waits. A filing that throws still answers, so no writer waits on it. */
export function hearSlotNotices(port: Port, file: (bagId: string, documentId: string, mark: SlotNoticeMark) => void): () => void {
  return port.listen((msg) => {
    const m = msg as Partial<SlotMsg_Named> | null;
    if (m?.type !== "slot:named" || typeof m.bagId !== "string" || typeof m.documentId !== "string") return;
    try { file(m.bagId, m.documentId, { ...(m.floor ? { floor: true } : {}), ...(m.lifted ? { lifted: true } : {}), ...(m.sibling ? { sibling: true } : {}) }); }
    finally { if (typeof m.requestId === "string") { try { port.post({ type: "slot:filed", requestId: m.requestId } satisfies SlotMsg_Filed); } catch { /* the island went away */ } } }
  });
}

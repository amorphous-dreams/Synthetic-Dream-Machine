/**
 * vessel-mailbox — the durable mailbox of the lane law (§7): ONE sealed custody record on this vessel, never a document.
 *
 * A verb addressed to an island that isn't live PARKS in the vessel's own custody record (`mailbox`, sealed under the device
 * key, hot), keyed by island identity; the island's next `ea` (its own breath declaration) drains it — deliver-to-IDENTITY:
 * the message survives the island and the process, and arrives when the identity breathes again. A delivered verb LEAVES
 * the record in a read-decide-write after its delivery, so the record holds only what still waits: no Repo announces it, no
 * fleet syncs it, and no history accumulates behind it.
 *
 * A NOTE WAITS UNDER ITS FACE'S NAME. The worn face's wikis run under their bare words, so two faces may each hold a "garden": the
 * record names the wiki by its face as well (`nameOf`), and one face's breath never opens what another face's wiki is owed.
 *
 * ONE NOTICE STANDS AT ONE TITLE, so a newer notice of the same kind and key takes the place of the one that waits, as it would on a
 * standing wiki, and a word that takes a notice back takes the waiting one. The record grows with what differs, never with how often a
 * thing got said.
 *
 * A locked custody refuses by its own name (`CustodyLocked`) at the park or the drain: the floor parks nothing in memory
 * waiting for a key. A malformed record reads as no parked verb, and the next park starts the record afresh.
 *
 * Lane law: this rides the merge seat. Nothing here touches workers or ports — the caller supplies `placeVerb` (its own
 * live-delivery path). Node-main only: the record door (`custody-seat`) never runs in a worker.
 */
import { serialLane } from "@lararium/mesh/nalu";
import { readCustodyRecord, updateCustodyRecord } from "./custody-seat.js";

/** The custody record the mailbox rests in (identity home, hot, sealed under the device key). */
export const MAILBOX_FILE = "mailbox.json";

export interface MailboxVerb {
  readonly verb:        string;
  readonly args:        Record<string, unknown>;
  readonly requestedBy: string;
}

/** One parked verb as the record keeps it. */
export interface ParkedVerb extends MailboxVerb {
  readonly id:     string;
  /** The wiki the verb waits for, by the name `nameOf` gave it at the park. */
  readonly wikiId: string;
}

export interface DurableMailbox {
  /** Park a verb for a non-live island — durably, visibly, never silently. */
  park(wikiId: string, v: MailboxVerb): Promise<void>;
  /** Deliver every parked verb for this island; a delivered verb leaves the record, a failed one stays parked. */
  drain(wikiId: string): Promise<void>;
  /** What the record holds now, oldest first. */
  parked(): Promise<readonly ParkedVerb[]>;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

function parse(bytes: Uint8Array | null): ParkedVerb[] {
  if (bytes === null) return [];
  try {
    const read = JSON.parse(dec.decode(bytes)) as unknown;
    if (!Array.isArray(read)) return [];
    return read.filter((p): p is ParkedVerb => typeof p === "object" && p !== null
      && typeof (p as ParkedVerb).id === "string" && typeof (p as ParkedVerb).wikiId === "string" && typeof (p as ParkedVerb).verb === "string");
  } catch { return []; }
}

const rewrite = (records: readonly ParkedVerb[]): Uint8Array => enc.encode(JSON.stringify(records));

/** Whether `next` lands on the title `standing` would: a notice of one kind and key, for one wiki. */
const saysAgain = (next: ParkedVerb, standing: ParkedVerb): boolean =>
  next.verb === "system-alert" && standing.verb === next.verb && standing.wikiId === next.wikiId
  && (standing.args?.["kind"] ?? "") === (next.args["kind"] ?? "") && (standing.args?.["key"] ?? "") === (next.args["key"] ?? "");
/** Whether `next` takes a notice back. The wiki runs nowhere, so nothing of the notice stands there to clear, and the word need not wait. */
const takesBack = (next: ParkedVerb): boolean => next.verb === "system-alert" && next.args["clear"] === true;

export function makeDurableMailbox(
  placeVerb: (wikiId: string, v: MailboxVerb) => Promise<unknown>,
  log: (line: string) => void = () => {},
  /** One wiki's name across every face this vessel wears, read as the island stands now. */
  nameOf: (wikiId: string) => string = (wikiId) => wikiId,
): DurableMailbox {
  // One record change at a time in this process: a park never lands between a drain's read and its removal.
  const inTurn = serialLane();
  return {
    park: (wikiId, v) => { const name = nameOf(wikiId); return inTurn(async () => {
      const record: ParkedVerb = { id: crypto.randomUUID(), wikiId: name, verb: v.verb, args: v.args, requestedBy: v.requestedBy };
      await updateCustodyRecord("identity", MAILBOX_FILE, (plaintext) => ({ plaintext: rewrite([...parse(plaintext).filter((standing) => !saysAgain(record, standing)), ...(takesBack(record) ? [] : [record])]), value: undefined }));
      log(`[mailbox] parked ${v.verb} for ${wikiId} (island not live)`);
    }); },

    drain: (wikiId) => { const name = nameOf(wikiId); return inTurn(async () => {
      const waiting = parse(await readCustodyRecord("identity", MAILBOX_FILE)).filter((p) => p.wikiId === name);
      for (const p of waiting) {
        if (nameOf(wikiId) !== name) return;   // another face went on meanwhile, and this word names its wiki now
        try { await placeVerb(wikiId, { verb: p.verb, args: p.args, requestedBy: p.requestedBy || "mailbox" }); }
        catch { continue; /* island died mid-drain — the verb stays parked for the next ea */ }
        await updateCustodyRecord("identity", MAILBOX_FILE, (plaintext) => {
          const standing = parse(plaintext);
          const kept = standing.filter((s) => s.id !== p.id);
          return { plaintext: kept.length === standing.length ? null : rewrite(kept), value: undefined };
        });
        log(`[mailbox] delivered ${p.verb} to ${wikiId}`);
      }
    }); },

    parked: async () => parse(await readCustodyRecord("identity", MAILBOX_FILE)),
  };
}

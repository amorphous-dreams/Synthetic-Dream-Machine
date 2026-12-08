/**
 * offer-retire — the second half of `lares meme offer promote`: a seat of the Nexus's charter retires an offer whose bytes canon
 * now carries (`@lararium/mesh` `retireCanonOffer`, offering#/the-canon-offer).
 *
 * WHY HERE. A retire counts only where a charter seat sealed it, its epoch lineage riding the record the way a floor release's
 * does, so every reader proves the seat off the record alone and a retire any other key sealed reads `retire-unauthorised`. The
 * seat keys rest in this vault (`heldSeatSigners`), beside the store door, never in the daemon island that writes canon; so the
 * canon write rides the daemon verb (`offer-promote`, under the Kahu reach) and the retire rides this row.
 *
 * The ports: the offer table (`canonOfferDocUrl`) on the Repo this door holds, and canon as the daemon island mounts it
 * (`canon-layer`); the steward is the first held seat of the charter, at its head epoch. With no vessel standing it refuses.
 *
 * ONE ENGINE, NO WAIT. The island that writes canon answers this read. A retire that follows a promotion names the heads the
 * promotion answered (`after`); a layer that lacks them reads `canon-trails`: the canon write stands, the retire still pends,
 * and the answer names the re-run that completes it.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/offering#/the-canon-offer
 */
import type { Repo } from "@automerge/automerge-repo";
import { canonOfferDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { foundingRoster } from "@lararium/mesh/nexus-seal-seed";
import { CanonOfferRefused, retireCanonOffer, type CanonRetireOutcome, type OfferSeat } from "@lararium/mesh/canon-offer";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { readNexusDoc } from "../nexus-doc.js";
import { heldSeatSigners, type HeldQuorumSigner } from "../held-quorum.js";
import { NexusCabalError, cabalCore } from "./nexus-cabal.js";
import { NO_CANON_ENGINE, type CanonAsk } from "./floor.js";

/**
 * THE CHARTER SEAT THIS VESSEL HOLDS, read by name and never opened: the first seat of the charter at `sealHome` this vessel holds
 * a seat row for, at the charter's head epoch, with the lineage that proves it. Null where no seated charter stands here, its
 * lineage reads empty, or the vessel holds none of its seats. The promotion's door asks it before canon moves (`offer-promote`,
 * `OfferSeat`), and the retire seals under the same seat.
 */
export function heldCharterSeat(sealHome: string): { readonly proof: OfferSeat; readonly signer: HeldQuorumSigner } | null {
  const doc = readNexusDoc(sealHome);
  const lineage = doc?.sealLineage;
  if (!doc || !lineage || lineage.length === 0) return null;
  const roster = foundingRoster(doc);
  if (roster.sealEpochCid.length === 0) return null;
  const [signer] = heldSeatSigners(roster);
  return signer === undefined ? null : { signer, proof: { key: signer.verifyingKey, epoch: roster.sealEpochCid, lineage } };
}

const HEAD = /^[0-9a-f]{64}$/;

/** Retire offer `cid` under this vessel's charter seat. Refuses by name where no seat is held here or canon lacks the bytes. */
export async function runOfferRetire(opts: {
  readonly repo: Repo; readonly sealHome: string; readonly cid: string;
  readonly over?: ReadonlyArray<{ readonly title: string; readonly canon: string | null }>;
  readonly aid?: string; readonly vesselKey?: string;
  /** The daemon island's canon read; absent (no vessel stands), the retire refuses. */
  readonly canon?: CanonAsk | undefined;
  /** The canon document's heads the promotion answered (`canonHeads`): the canon layer must contain them. */
  readonly after?: readonly string[];
}): Promise<CanonRetireOutcome & { readonly nexus: string; readonly pending?: string }> {
  if (opts.after !== undefined && (opts.after.length === 0 || opts.after.some((h) => !HEAD.test(h)))) {
    throw new NexusCabalError("offer-retire: `after` names the canon document's heads a promotion answered (each 64 hex); it named none this door reads.");
  }
  const ask = opts.canon;
  if (!ask) throw new CanonOfferRefused("offer-canon-unread", `${NO_CANON_ENGINE}; raise the vessel, then retire`);
  const core = await cabalCore(opts.repo, opts.sealHome, opts.aid, opts.vesselKey);
  const lineage = readNexusDoc(core.home)?.sealLineage;
  if (!lineage || lineage.length === 0) throw new NexusCabalError("this vessel's charter carries no epoch lineage, so a retire has none to carry.");
  const [seat] = heldSeatSigners(core.roster);
  if (seat === undefined) throw new NexusCabalError("this vessel holds no seat of the charter, so it retires no offer (a seat's vessel promotes and retires it).");
  const board = await materializeSharedLarDoc(opts.repo, canonOfferDocUrl(core.nexus), "board:canon-offer");
  const ports = {
    nexus: core.nexus,
    board: { doc: () => board.doc(), change: (fn: Parameters<typeof board.change>[0]) => { board.change(fn); } },
    canon: async (bag: string) => ({ get: async (title: string) => ((await ask({ bag, titles: [title] }))["tiddlers"] as Record<string, LarTiddlerRecord> | null)?.[title] ?? null }),
    steward: { key: seat.verifyingKey, sign: seat.sign, epoch: core.roster.sealEpochCid, lineage },
  };
  const after = opts.after;
  // An island that mounts no layer for the bag answers no `holds`: the one read below refuses by its own name.
  const carried = after === undefined ? undefined : async (bag: string): Promise<boolean> => (await ask({ bag, titles: [], heads: after }))["holds"] !== false;
  const out = await retireCanonOffer({ ...ports, ...(carried ? { carried } : {}) }, { cid: opts.cid, ...(opts.over ? { over: opts.over } : {}) });
  if (!out.retired && out.why === "canon-trails") {
    return { ...out, nexus: core.nexus, pending: `the canon write stands; the retire still pends: the daemon island's canon layer does not yet hold the promotion's write (heads ${after!.map((h) => h.slice(0, 12)).join(", ")}…). Run \`lares meme offer promote ${out.cid}\` again to retire it: canon already carries the bytes, so it writes nothing.` };
  }
  return { ...out, nexus: core.nexus };
}

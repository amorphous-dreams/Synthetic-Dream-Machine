/**
 * hand-store — the store holder runs the lei's hand-only records against the daemon wiki: the lei's home until leis get one of their own.
 *
 * A lei lands in the daemon wiki under `$:/lares/hand/`. The signer is the face's root seed, loaded only for the records that sign;
 * `show` reads and never touches the seed. The wiki is checked first: with no standing daemon every record refuses by name before a
 * face loads.
 *
 * A kui or an unstring record that carries `signed` lands a HAND RECORD: the hand signed it at the pūlama's hand door, where the
 * face root rests, so this record opens no ward and loads no seed; the hand store door's `lei-land` verifies the record against the face
 * and runs the act it names over the record's own signature (a restring lands as the kui after the tip it names).
 * Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness
 */
import { wardRootSigner } from "../ward-signer.js";
import { loadPersonaGroupRootVerifyingKey } from "../node-vessel-identity.js";
import type { WardCredential } from "../ward-credential.js";
import type { Repo } from "@automerge/automerge-repo";
import { HandStoreRefused } from "@lararium/mesh/hand-store-refused";
import { type HandStoreLeiReach, type HandStoreSignerPort, type HandStoreWikiPort } from "@lararium/mesh/hand-store-tiddlers";
import { faceRecordsOf } from "@lararium/mesh/face-reading";
import { handStoreCommand, type HandStoreRequest } from "@lararium/mesh/hand-store-door";
import { type HandStoreLeiRite } from "@lararium/mesh/hand-store-lei-rite";
import type { LeiGiver, LeiShowLine } from "@lararium/mesh/pulama-board";
import { loadFaceFold, nodeWardCosignPortOf, IntentRefused, type FaceFold } from "./intent.js";

export async function runHandStoreVerb(opts: {
  repo: Repo; catalogUrl?: string; face?: number; action: HandStoreRequest["action"];
  args: Readonly<Record<string, unknown>>; wiki?: HandStoreWikiPort;
  /** The face's ward route for this act: a lei of either rite signs under it alone (seat-harness#/the-ward). */
  ward?: WardCredential;
  /**
   * PŪLAMA HEARS THE LEI (`@lararium/mesh/pulama-board`): after a lei act lands, the face's board (house terms only) rides to the
   * herm, where kilo's pulama pass derives the live lei's views. A board that cannot land never fails the act it follows.
   */
  board?: (face: number, leis: readonly LeiShowLine[], act: string, giver: LeiGiver) => Promise<unknown>;
}): Promise<Record<string, unknown>> {
  if (!opts.wiki) throw new HandStoreRefused("hand-store-no-daemon", "no standing daemon: the hand's store needs the founded wiki");
  let loaded: FaceFold;
  try { loaded = await loadFaceFold(opts.repo, opts.catalogUrl, { index: opts.face }); }
  catch (e) { if (e instanceof IntentRefused) throw new HandStoreRefused("face-log-unreadable", e.message); throw e; }
  const { group, index, face, personaPlane, signer } = loaded;
  if (!personaPlane) throw new HandStoreRefused("face-log-unreadable", "the catalog names no persona plane for the face");
  const projection = face.project(faceRecordsOf([personaPlane.doc()], group), group);
  if (!projection.founded || projection.fork) throw new HandStoreRefused("face-log-unreadable", "the face's signed log does not fold");
  const grant = (key: string) => face.currentSigner(key);
  // `show` signs nothing, so it never opens the ward; a signing record signs through the ward signer (S1's HandStoreSignerPort), the root
  // seed opening fresh under this act's ward route at its signature and zeroing after it. The route is asked at the signature, so
  // a co-signed act the gate holds asks no route at all.
  let signing: HandStoreSignerPort = { key: "", sign: async () => { throw new HandStoreRefused("hand-store-show-signs-nothing", "show holds no signer"); } };
  const wardRefusal = (e: unknown): unknown => (e instanceof Error && /^ward-/.test(e.message) ? new HandStoreRefused(e.message.split(":")[0]!, e.message) : e);
  const handRecord = (opts.action === "lei-kui" || opts.action === "lei-unstring") && opts.args["signed"] !== undefined;
  if (opts.action !== "show" && !handRecord) {
    const key = await loadPersonaGroupRootVerifyingKey(index);
    if (!key) throw new Error(`[ward-signer] this vessel holds no root at h${index}: a joinee signs as its device, never as the root`);
    signing = { key, sign: async (bytes) => {
      try { return await (await wardRootSigner(index, opts.ward, "a lei")).sign(bytes); }
      catch (e) { throw wardRefusal(e); }
    } };
  }
  const str = (key: string): string => (typeof opts.args[key] === "string" ? opts.args[key] as string : "");
  const request: HandStoreRequest = handRecord ? { action: "lei-land", record: opts.args["signed"] }
    : opts.action === "show" ? { action: "show", ...(str("branch") ? { rite: opts.args["rite"] as HandStoreLeiRite, branch: str("branch"), ...(str("head") ? { head: str("head") } : {}) } : {}) }
    // An unstring names its lei by cid; the hand signs the record and no co-sign waits.
    : opts.action === "lei-unstring" ? { action: "lei-unstring", rite: opts.args["rite"] as HandStoreLeiRite, branch: str("branch"), lei: str("lei") }
    // A restring names the newer lei's terms; the door fills `after` from the line's tip.
    : opts.action === "lei-restring" ? { action: "lei-restring", rite: opts.args["rite"] as HandStoreLeiRite, branch: str("branch"),
        ...(opts.args["reach"] !== undefined ? { reach: opts.args["reach"] as HandStoreLeiReach } : {}),
        ...(opts.args["returns"] !== undefined ? { returns: opts.args["returns"] as number } : {}),
        ...(opts.args["head"] !== undefined ? { head: opts.args["head"] as string } : {}),
        ...(opts.args["confirm"] === true ? { confirm: true } : {}) }
    // `rite` names the lei's one power (push or kukulu); the door refuses a lei that names none. `after` names the lei this one
    // follows on its rite's line at the branch (`show` reads it), null for the first there; an absent one refuses.
    // The reach: absent reads wide (the lei names its `returns` and no head); `reach: "head"` pins the `head` it names. The door
    // refuses a lei that mixes the two, so a head handed in beside the wide default never passes as a pin.
    : { action: "lei-kui", rite: opts.args["rite"] as HandStoreLeiRite, branch: str("branch"), after: opts.args["after"] as string | null,
        ...(opts.args["reach"] !== undefined ? { reach: opts.args["reach"] as HandStoreLeiReach } : {}),
        ...(opts.args["returns"] !== undefined ? { returns: opts.args["returns"] as number } : {}),
        ...(opts.args["head"] !== undefined ? { head: opts.args["head"] as string } : {}),
        ...(opts.args["confirm"] === true ? { confirm: true } : {}) };
  const deps: Parameters<typeof handStoreCommand>[1] = {
    group, face: { group, grant }, signer: signing, epoch: () => face.lineage[face.lineage.length - 1]!.epoch, wiki: opts.wiki,
    // The vessel and lead trust join at the slices that sign roster and lane state; at S1 the hand alone signs.
    trust: { hand: grant, vessel: () => false },
    // A local process names its own hand; the session gate refuses declared seat hands before custody reads. That `who` is
    // advisory for `show` alone: every signing record now signs under the ward, which no unlocked custody opens.
    who: { kind: "hand", id: signer.key },
    // THE CO-SIGN GATE: a lei waits on a second device of the face where it holds two (seat-harness#/the-hand-store-slices).
    cosign: () => nodeWardCosignPortOf(opts.repo, loaded),
  };
  const answer = await handStoreCommand(request, deps);
  if (opts.board && request.action !== "show") {
    try {
      const shown = await handStoreCommand({ action: "show" }, deps);
      await opts.board(index, Array.isArray(shown["leis"]) ? shown["leis"] as LeiShowLine[] : [], handRecord ? "lei-land" : opts.action, handRecord ? "pulama" : "hand");
    } catch (e) { console.warn(`[pulama] the lei board took no update after ${opts.action} (${e instanceof Error ? e.message : String(e)}); the act stands`); }
  }
  return answer;
}

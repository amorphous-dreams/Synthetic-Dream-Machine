/**
 * face-acts: THE CLOSED SET OF ACTS A LIT FACE'S KEY ANSWERS, for whoever keeps that key.
 *
 * An island that acts as a face holds no key of it. It names an act and hands over the record (`named-act`); this table reads the
 * record at its own shape, against the face it answers for, and builds that kind's own image before any seed opens. So a signature
 * says what its kind says and nothing else, and a string of bytes finds no signer here.
 *
 * THE KEEPER STANDS WHEREVER THE SEED DOES. `seed` answers a fresh copy at each act, and the copy zeroes as the act returns. Nothing
 * here names a vessel, a thread or a port: every record and every answer stands as plain data, so the same table answers across a
 * port, a socket or a keeper's wire.
 *
 * AN ACT IT CANNOT ANSWER REFUSES BY NAME (`FaceActRefused`): a kind outside the set, a record that holds another shape, a record that
 * names another face or another key.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/face-acts
 */
import { bareId as bareKey } from "./bare-id.js";
import { canonOfferBodyBytes, canonOfferBodyFault, nexusOfferSigner, readCanonOfferBody } from "@lararium/mesh/canon-offer";
import { faceAtomPublicKey, signAsFaceAtom } from "@lararium/mesh/face-atom";
import { intentEntryImage, type IntentEntryBody } from "@lararium/mesh/intent-entry";
import type { FaceActName, FaceActs, NamedAct } from "@lararium/mesh/named-act";
import { readSeatRoll, seatRollBytes } from "@lararium/mesh/seat-duties";
import { readShoreVow, shoreVotumBytes } from "@lararium/mesh/shore-votum";
import { faceGrantImage, readUnsignedFaceGrant } from "./face-grant-image.js";
import { operationSealOf, readJoinOperation } from "./face-operation-record.js";

export type FaceActRefusal = "face-act-unknown" | "face-act-shape" | "face-act-foreign" | "face-act-key";
/** The door read the ask and answers nothing for it; the message leads with the name, so it survives a port that carries words alone. */
export class FaceActRefused extends Error {
  override readonly name = "FaceActRefused";
  constructor(readonly refusal: FaceActRefusal, detail: string) { super(`${refusal}: ${detail}`); }
}

/** The face an act answers for: its public key and its circle. */
export interface FaceActSeat { readonly key: string; readonly group: string }
type Enact = (seed: Uint8Array) => Promise<unknown>;
/** One kind: it reads its record against the face, or throws, and hands back what the seed then does. */
type FaceActKind = (record: unknown, face: FaceActSeat) => Enact;

const shape = (what: string): FaceActRefused => new FaceActRefused("face-act-shape", `the record holds no ${what}`);
const foreign = (what: string): FaceActRefused => new FaceActRefused("face-act-foreign", what);
const signs = (image: Uint8Array): Enact => (seed) => signAsFaceAtom(seed, image);

/** An entry on the face's own intent plane: an intent, an answer, an outcome, a claim and their kin. */
const intentEntry: FaceActKind = (record, face) => {
  const image = intentEntryImage(record);
  if (image === null) throw shape("intent entry");
  const { group, entry, issuer } = record as IntentEntryBody;
  if (group !== face.group) throw foreign("the entry names another face's plane");
  if (entry === "intent" && issuer !== face.key) throw foreign("the intent names another issuer");
  return signs(image);
};
/** The face's own word on a write it leaves in another face's layer. */
const shoreVow: FaceActKind = (record, face) => {
  const vow = readShoreVow(record);
  if (vow === null) throw shape("shore vow");
  if (bareKey(vow.vower.key) !== face.key || vow.vower.face !== face.group) throw foreign("the vow names another vower");
  return signs(shoreVotumBytes(vow.holder, vow.verb, vow.args, vow.vower));
};
/** The receipt of one seat's roll. */
const seatRoll: FaceActKind = (record) => {
  const roll = readSeatRoll(record);
  if (roll === null) throw shape("seat roll");
  return signs(seatRollBytes(roll));
};
/** The seat this face grants a device that joins its circle. */
const faceGrant: FaceActKind = (record, face) => {
  const grant = readUnsignedFaceGrant(record);
  if (grant === null) throw shape("join grant");
  if (bareKey(grant.groupId) !== bareKey(face.group)) throw foreign("the grant names another circle");
  if (bareKey(grant.founderEdge.deviceVerifyingKey) !== face.key) throw foreign("the grant names another founder");
  return signs(faceGrantImage(grant));
};
/** An offer toward canon, under the key this face shows at that one Nexus. */
const canonOffer: FaceActKind = (record) => {
  const body = readCanonOfferBody(record);
  if (body === null) throw shape("canon offer");
  const fault = canonOfferBodyFault(body);
  if (fault !== null) throw new FaceActRefused("face-act-shape", `no reader counts this offer (${fault})`);
  return async (seed) => {
    const offerer = nexusOfferSigner(seed, body.nexus);
    if (offerer.key !== body.offerer) throw foreign("the offer names another offerer");
    return offerer.sign(canonOfferBodyBytes(body), { act: "canon-offer", record: body });
  };
};
/** The public key this face offers under at one Nexus. It signs nothing. */
const offerKey: FaceActKind = (record) => {
  const nexus = (record as { readonly nexus?: unknown } | null)?.nexus;
  if (typeof nexus !== "string" || nexus.trim() === "") throw shape("Nexus");
  return async (seed) => nexusOfferSigner(seed, nexus).key;
};
/** A face-join's own record, sealed for the face's plane. */
const operationSeal: FaceActKind = (record) => {
  const operation = readJoinOperation(record);
  if (operation === null) throw shape("join operation");
  return (seed) => operationSealOf(seed).seal(operation);
};
/** The same record, opened: whatever else the face sealed stays shut. */
const operationOpen: FaceActKind = (record) => {
  if (typeof record !== "string") throw shape("sealed operation");
  return async (seed) => {
    const operation = readJoinOperation(await operationSealOf(seed).open(record));
    if (operation === null) throw shape("join operation");
    return operation;
  };
};

/** THE CLOSED SET. A record that a face's key serves takes its own reader here. */
export const FACE_ACTS: Readonly<Record<FaceActName, FaceActKind>> = Object.freeze({
  "intent-entry": intentEntry, "shore-vow": shoreVow, "seat-roll": seatRoll, "face-grant": faceGrant, "canon-offer": canonOffer,
  "offer-key": offerKey, "operation-seal": operationSeal, "operation-open": operationOpen,
});

/** One lit face's acts, answered by whoever keeps its seed. */
export function faceActs(face: FaceActSeat & { readonly seed: () => Promise<Uint8Array> }): FaceActs {
  const seat: FaceActSeat = { key: bareKey(face.key), group: face.group };
  return {
    enacts: async (by) => {
      const { act, record } = (by ?? {}) as Partial<NamedAct>;
      if (typeof act !== "string" || !Object.hasOwn(FACE_ACTS, act)) throw new FaceActRefused("face-act-unknown", `a face's key answers ${Object.keys(FACE_ACTS).join(", ")}`);
      const enact = FACE_ACTS[act](record, seat);
      const seed = await face.seed();
      try {
        if (faceAtomPublicKey(seed) !== seat.key) throw new FaceActRefused("face-act-key", "the seed kept here grows another key than the face shows");
        return await enact(seed);
      } finally { seed.fill(0); }
    },
  };
}

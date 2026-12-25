/**
 * pulama-admit — THE ADMITTED IMAGE: which vessel image the pūlama serves again with no lei spent.
 *
 * Admission binds to the image digest the HOST reports at the pūlama's hand door (`pulama-state` `image`), the same report
 * the kūkulu gate holds a vouch to. An image stands admitted by one of two acts, and by no other:
 *
 *   by the rite   a kūkulu the gate served composed and landed its tessera par: the image its vouch walked rests admitted
 *   by the hand   the operator, on a real terminal inside the pūlama, proved their route against the lit holder
 *                 (`pulama admit`): the image the host reports then rests admitted, under a tessera of its own
 *
 * A vessel that dials with no offer, while the host reports an admitted image, gets served again: a restart with no rebuild
 * (a container restart, a host reboot and a fresh `light`) wakes standing. That service spends no lei and rests one
 * re-service record, so the count of such wakes reads off the records. An unadmitted image with no offer stays at the floor.
 *
 * ── THE RECORDS, ALL UNDER THE PŪLAMA'S OWN KEY, IN ITS OWN STORE ───────────────────────────────
 *   admitted/<image>              ONE record per image: the faces it serves, the act that admitted it (`rite` or `hand`), each
 *                                 lit face's tessera (`tesserae`) and the admission's own tessera. A rite admits on every
 *                                 face's own rite tessera (its guest and host halves rest in the rite's records), and its
 *                                 tessera names that set; a hand admits every face under its one tessera. A later admission
 *                                 of the same image writes over the record.
 *   reserved/<image>/<n>          one record per re-service, counted from 1, claimed atomically
 *   admit/<tessera>/guest · host  the hand's own tessera: `admit-begun` rests before the admission, `admit-landed` after
 *                                 it, naming the begun half by its cid. Both halves come from the one hand act.
 *   unadmitted/<image>/<tessera>  THE HAND'S UNADMIT: a signed tombstone naming the admission tessera it ends. An admission
 *                                 stands only while no tombstone names its tessera, so a record deleted and brought back from a
 *                                 keep copy still reads ended; a re-admission writes a new tessera, which no tombstone names.
 *                                 The tombstone gates FUTURE service: a session the pūlama already served keeps running. And a
 *                                 host-file write sits outside this lock like any tamper of the state dir: deleting the
 *                                 tombstone file, or restoring an older state dir, re-admits the image.
 *
 * A READ TRUSTS A RECORD ONLY UNDER THE PŪLAMA'S KEY. The key derives from the custody root, so a record written into the state
 * directory by anything that never held that root reads as no admission: the file alone admits nothing. A record the key
 * signed whose faces read no lit set answers the set's own reading (`lit-faces-empty`, `lit-faces-malformed`), and the
 * gate refuses by it.
 *
 * No route and no key rests in any record: each holds digests, faces' custody ids and a signature.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */
import { faceWho } from "@lararium/mesh/face-who";
import type { KeeperCosign } from "@lararium/mesh/keeper-cosign";
import { randomUUID } from "node:crypto";
import { PULAMA_TESSERA_DOMAIN } from "@lararium/mesh/domains";
import { canonicalJsonBytes, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { verifyEd25519 } from "@lararium/mesh/ed25519-door";
import { type HandStoreWikiPort } from "@lararium/mesh/hand-store-tiddlers";
import { litFacesOf, litFacesWire, type LitFacesRefusal } from "@lararium/mesh/lit-faces";
import type { KukuluSigner } from "./kukulu-gate.js";

const PREFIX = "$:/lares/pulama/";
const imageKey = (image: string): string => sha256HexBytesSync(new TextEncoder().encode(image));
export const pulamaAdmittedPrefix = (): string => `${PREFIX}admitted/`;
export const pulamaAdmittedTitle = (image: string): string => `${pulamaAdmittedPrefix()}${imageKey(image)}`;
export const pulamaReservedPrefix = (image: string): string => `${PREFIX}reserved/${imageKey(image)}/`;
export const pulamaAdmitTesseraPrefix = (): string => `${PREFIX}admit/`;
export const pulamaAdmitTesseraTitle = (tessera: string, half: "guest" | "host"): string => `${pulamaAdmitTesseraPrefix()}${tessera}/${half}`;
/** The tombstone that ends the admission of `image` resting on `tessera`. */
export const pulamaUnadmittedTitle = (image: string, tessera: string): string => `${PREFIX}unadmitted/${imageKey(image)}/${tessera}`;

/** The face an admission serves, as the pūlama's custody names it. */
export interface AdmittedFace { readonly custodyId: string; readonly ordinal: number }
/** One lit face's tessera on an admission: the rite's own for that face, or the hand's one tessera. */
export interface AdmittedTessera { readonly ordinal: number; readonly tessera: string }
/** One face a par kūkulu admits, with the tessera its own rite began and landed under. */
export interface AdmittedRite extends AdmittedFace { readonly tessera: string }

const TESSERA = /^[0-9a-f]{64}$/;
/** A rite admission's own tessera: the digest over every lit face's tessera, in ordinal order. */
const tesseraOfSet = (tesserae: readonly AdmittedTessera[]): string => sha256HexBytesSync(canonicalJsonBytes(tesserae.map((t) => ({ ordinal: t.ordinal, tessera: t.tessera }))));

export type PulamaAdmitBody =
  | { readonly kind: typeof PULAMA_TESSERA_DOMAIN; readonly act: "image-admitted"; readonly image: string; readonly faces: readonly AdmittedFace[]; readonly by: "rite" | "hand"; readonly tessera: string; readonly tesserae: readonly AdmittedTessera[] }
  | { readonly kind: typeof PULAMA_TESSERA_DOMAIN; readonly act: "image-reserved"; readonly image: string; readonly faces: readonly AdmittedFace[]; readonly n: number }
  | { readonly kind: typeof PULAMA_TESSERA_DOMAIN; readonly act: "admit-begun"; readonly image: string; readonly faces: readonly AdmittedFace[]; readonly tessera: string }
  | { readonly kind: typeof PULAMA_TESSERA_DOMAIN; readonly act: "admit-landed"; readonly image: string; readonly faces: readonly AdmittedFace[]; readonly tessera: string; readonly begun: string }
  | { readonly kind: typeof PULAMA_TESSERA_DOMAIN; readonly act: "image-unadmitted"; readonly image: string; readonly ends: string }
  | KeeperBegunBody | KeeperVestedBody | KeeperLapsedBody | KeeperLandedBody | KeeperSlotBody
  | HoalaStrungBody | HoalaSlotBody | HoalaWokeBody | HoalaUnstrungBody;

/** THE KEEPER TALLY's records (`pulama-keeper`): the budget a keeper spent, carried down the chain. */
export interface KeeperBudget { readonly spent: number }
/** What a landing received by vest: the slot's cid, the node key, and each face key by custody id. Null on a struck light. */
export interface KeeperVest { readonly slot: string; readonly node: boolean; readonly faces: readonly string[] }
/** The guest half: the lit keeper, under the operator's route, names ONE successor closure (`next`). A later commit supersedes. */
export interface KeeperBegunBody {
  readonly kind: typeof PULAMA_TESSERA_DOMAIN; readonly act: "keeper-begun"; readonly tessera: string; readonly v: number; readonly prev: string | null;
  readonly closure: string; readonly next: string; readonly image: string | null; readonly faces: readonly AdmittedFace[]; readonly worn: number | null;
  readonly budget: KeeperBudget; readonly supersedes: string | null; readonly nonce: string;
  /** Every live successor of a fork this commit read at its link: it settles them all and stands alone. */
  readonly settles?: readonly string[];
  /** The most devices any committed face holds, as the vessel read its signed admission fold at commit time; null where it read
   *  none. The vest fails closed on either side of one: a face of two devices owes a co-sign path that does not stand yet. */
  readonly devices: number | null;
  /** THE CARRIED CO-SIGN (one per committed face, `KeeperCosign`): the face's roster as the vessel read it and, past one device, the
   *  spent `ward-keeper-vest` co-sign over (`next`, `prev`, `nonce`). Null where the commit carries none (a one-device house). */
  readonly cosigns?: readonly KeeperCosign[] | null;
  /** THE KUKULU LEI'S LICENSE (no route rode this commit): the branch whose standing kukulu lei held returns, and the host's testimony;
   *  absent on a routed commit. The vest names the lei return its live rite spent. */
  readonly licensed?: KeeperLicense;
}
/** What licensed a commit with no route (operator ruling, 2026-11-24): the kukulu lei on `branch`, and what the host read. */
export interface KeeperLicense {
  readonly by: "kukulu-lei"; readonly branch: string;
  /** The revision, its source tree, the second fresh-archive closure (`same`), the built image's closure label (it equals `next`),
   *  and the CI push run on the revision as the host read it: annotation alone (`<run id>:<status>:<conclusion>`, or `unread`). */
  readonly rev: string; readonly tree: string; readonly recheck: "same"; readonly image: string; readonly ci: string;
  /** THE LOCAL WITNESS (ruling 2026-11-25-web2-annotates): the bench verdict over `tree`, named by the sha256 the keeper took of the
   *  bytes the host handed where it read green, and its verdict line; a missing, foreign or red verdict names no hash and its
   *  reading rides as the line (an annotation, never a gate). */
  readonly bench?: string; readonly benchLine?: string;
}
/** The vest's spend mark: the lit keeper sealed the house's end of the bond to ONE successor key, once per commit. No key rests in it. */
export interface KeeperVestedBody {
  readonly kind: typeof PULAMA_TESSERA_DOMAIN; readonly act: "keeper-vested"; readonly tessera: string; readonly begun: string; readonly next: string;
  readonly to: string; readonly node: boolean; readonly faces: readonly string[]; readonly nonce: string;
  /** The live kūkulu rite this vest rode: each lit face's rite tessera the vest's own begin claimed a lei return for. */
  readonly rite: readonly string[];
  /** Each kukulu lei return the live rite spent (`lei` cid, `n`): what licensed a commit that rode no route. */
  readonly leis?: readonly { readonly lei: string; readonly n: number }[];
  /** The local bench verdict the licensed commit named (its sha256): the vest names the witness that decided it. */
  readonly bench?: string;
}
/** THE COMMIT LAPSES after one rite attempt that refused: the mark rests where a vest's would, so the commit never vests later. */
export interface KeeperLapsedBody {
  readonly kind: typeof PULAMA_TESSERA_DOMAIN; readonly act: "keeper-lapsed"; readonly tessera: string; readonly begun: string; readonly reason: string; readonly nonce: string;
  /** The rite halves a begin rested before a later face refused (blind read L1): they rest unlanded, named here. */
  readonly halves?: readonly string[];
}
/** The host half: the successor, lit by vest or by the hand, names what it stands on and what it received. */
export interface KeeperLandedBody {
  readonly kind: typeof PULAMA_TESSERA_DOMAIN; readonly act: "keeper-landed"; readonly tessera: string; readonly v: number; readonly prev: string;
  readonly begun: string; readonly closure: string; readonly image: string | null; readonly faces: readonly AdmittedFace[]; readonly worn: number | null;
  readonly budget: KeeperBudget; readonly vest: KeeperVest | null; readonly nonce: string;
}
/** THE KEEPER SLOT: the sealed vest, alive for one handoff. It crosses the host's pipe once and never rests on disk. */
export interface KeeperSlotBody {
  readonly kind: typeof PULAMA_TESSERA_DOMAIN; readonly act: "keeper-slot"; readonly tessera: string; readonly begun: string; readonly next: string;
  readonly to: string; readonly box: { readonly e: string; readonly n: string; readonly c: string };
}
/**
 * THE HOʻĀLA LEI's records (`pulama-hoala`): the hand strings ONE lei of counted returns, and each host restart spends one.
 * `hoala-strung` names the lei (its returns, the keeper closure it licenses, the faces lit at the stringing); `hoala-slot`
 * carries the sealed keys for the return that comes next (`n` returns spent so far), alive at rest between restarts;
 * `hoala-woke` rests one receipt per return spent; `hoala-unstrung` ends the lei.
 */
export interface HoalaStrungBody {
  readonly kind: typeof PULAMA_TESSERA_DOMAIN; readonly act: "hoala-strung"; readonly returns: number; readonly closure: string;
  readonly image: string | null; readonly faces: readonly AdmittedFace[]; readonly nonce: string;
}
/** THE HOALA SLOT: the house's end of the bond sealed to ONE device key, for the lei's next return. It rests in the pūlama's state. */
export interface HoalaSlotBody {
  readonly kind: typeof PULAMA_TESSERA_DOMAIN; readonly act: "hoala-slot"; readonly lei: string; readonly returns: number; readonly n: number;
  readonly closure: string; readonly faces: readonly AdmittedFace[]; readonly to: string; readonly box: { readonly e: string; readonly n: string; readonly c: string };
  /** THE ROLLBACK TARGET: the keeper closure the slot named before a return carried it across a code move; absent where none moved it. */
  readonly prior?: string;
}
/** THE RECEIPT one spent return leaves: which lei, which return of how many, the closure and image the keeper stood on, the faces lit. */
export interface HoalaWokeBody {
  readonly kind: typeof PULAMA_TESSERA_DOMAIN; readonly act: "hoala-woke"; readonly lei: string; readonly n: number; readonly of: number;
  readonly slot: string; readonly closure: string; readonly image: string | null; readonly faces: readonly AdmittedFace[]; readonly nonce: string;
  /** THE CLOSURE THE RETURN CARRIED THE LEI FROM, where the keeper's code moved under it: the rollback target. Absent on a level spend. */
  readonly prior?: string;
  /** WHAT THE RETURN LICENSED where it lit no keeper: `admit` names a return a lit keeper spent to admit `image` with no route. Absent: a waking. */
  readonly licensed?: "admit";
}
/** THE UNSTRING: the lei ends, its slot and device key destroyed. A lit keeper signs it; an unlit one rests the bare word. */
export interface HoalaUnstrungBody { readonly kind: typeof PULAMA_TESSERA_DOMAIN; readonly act: "hoala-unstrung"; readonly lei: string; readonly nonce: string }
export interface SignedPulamaAdmit { readonly body: PulamaAdmitBody; readonly signer: string; readonly sig: string }

export const pulamaRecordCid = (act: { readonly body: PulamaAdmitBody; readonly signer: string }): string => sha256HexBytesSync(canonicalJsonBytes({ body: act.body, signer: act.signer }));
export type PulamaRecordParts<A extends PulamaAdmitBody["act"]> = Omit<Extract<PulamaAdmitBody, { act: A }>, "kind">;
type Parts<A extends PulamaAdmitBody["act"]> = PulamaRecordParts<A>;
/** Sign one record of the pūlama's family under its key. */
export async function signPulamaRecord<A extends PulamaAdmitBody["act"]>(parts: PulamaRecordParts<A>, by: KukuluSigner): Promise<SignedPulamaAdmit> { return sign(parts, by); }
async function sign<A extends PulamaAdmitBody["act"]>(parts: Parts<A>, by: KukuluSigner): Promise<SignedPulamaAdmit> {
  const body = { kind: PULAMA_TESSERA_DOMAIN, ...parts } as unknown as PulamaAdmitBody;
  return { body, signer: by.key.toLowerCase(), sig: await by.sign(canonicalJsonBytes(body)) };
}

/** One record as the pūlama's own record, or null: its shape, its domain, its signature, and the pūlama's key as its signer. */
export function verifiedPulamaRecord(text: string | null, pulamaKey: string): SignedPulamaAdmit | null { return verified(text, pulamaKey); }
function verified(text: string | null, pulamaKey: string): SignedPulamaAdmit | null {
  if (text === null) return null;
  try {
    const raw = JSON.parse(text) as SignedPulamaAdmit;
    if (typeof raw !== "object" || raw === null || typeof raw.body !== "object" || raw.body === null || typeof raw.signer !== "string" || typeof raw.sig !== "string") return null;
    if (raw.body.kind !== PULAMA_TESSERA_DOMAIN || raw.signer !== pulamaKey.toLowerCase()) return null;
    return verifyEd25519(raw.sig, canonicalJsonBytes(raw.body), raw.signer) ? raw : null;
  } catch { return null; }
}

/** One admission as its record names it. */
export interface PulamaAdmission { readonly faces: readonly AdmittedFace[]; readonly by: "rite" | "hand"; readonly tessera: string; readonly tesserae: readonly AdmittedTessera[] }
/**
 * A record the pūlama's key signed that names no standing admission: its faces read no lit set (the set's own reading), or its
 * tesserae fail to name one tessera per face as its act binds them (`admission-tesserae-mismatch`).
 */
export interface PulamaAdmissionRefused { readonly refusal: LitFacesRefusal | "admission-tesserae-mismatch"; readonly message: string }

/** What the kūkulu gate and the hand door ask of the admitted set. */
export interface PulamaAdmissions {
  /** The faces `image` stands admitted for, read under the pūlama's key; the set's reading where the signed record names no
   *  lit set; null where no record of it verifies. */
  admitted(image: string, by: KukuluSigner): Promise<PulamaAdmission | PulamaAdmissionRefused | null>;
  /** Rest `image` as admitted by a kūkulu that landed par: every lit face with the tessera its own rite rests on. */
  admitByRite(image: string, rites: readonly AdmittedRite[], by: KukuluSigner): Promise<void>;
  /** THE HAND'S ADMISSION: rest the begun half, the admission, then the landed half. Answers the tessera. */
  admitByHand(image: string, faces: readonly AdmittedFace[], by: KukuluSigner): Promise<{ readonly tessera: string }>;
  /** Rest one re-service record for `image`; answers its count. */
  reserved(image: string, faces: readonly AdmittedFace[], by: KukuluSigner): Promise<number>;
  /**
   * THE HAND'S UNADMIT: rest the tombstone ending the admission of `image` that stands; null where none stands. A slot already
   * holding a signed tombstone answers `already` (ended by an earlier write); one holding a record no pūlama key signed answers
   * `occupied`, naming the slot, and the admission still stands. It never answers ended while no signed tombstone rests.
   */
  unadmit(image: string, by: KukuluSigner): Promise<{ readonly ends: string; readonly already?: true } | { readonly occupied: string; readonly ends: string } | null>;
  /** The images whose signed admission record stands ended by a tombstone. */
  ended(by: KukuluSigner): Promise<readonly string[]>;
  /** Every admission that stands (verifies and names a lit set), and each image's count of re-services. */
  list(by: KukuluSigner): Promise<ReadonlyArray<{ readonly image: string; readonly faces: readonly AdmittedFace[]; readonly by: "rite" | "hand"; readonly tessera: string; readonly tesserae: readonly AdmittedTessera[]; readonly reserved: number }>>;
}

/** An admission's faces in the lit set's canonical wire form, each with its custody id, or the set's own reading. */
function admittedFacesOf(raw: unknown): { readonly ok: true; readonly faces: readonly AdmittedFace[] } | { readonly ok: false; readonly refusal: LitFacesRefusal; readonly message: string } {
  const parsed = litFacesOf(raw);
  if (!parsed.ok) return parsed;
  const wire = litFacesWire(parsed.faces);
  if (wire.some(face => face.custodyId === undefined)) return { ok: false, refusal: "lit-faces-malformed", message: "lit-faces-malformed: admission faces need custody ids" };
  return { ok: true, faces: wire as readonly AdmittedFace[] };
}
function canonicalFaces(raw: unknown): readonly AdmittedFace[] {
  const read = admittedFacesOf(raw);
  if (!read.ok) throw new Error(read.message);
  return read.faces;
}

/**
 * The tesserae an admission record names, read against its faces: one per face in the faces' order, each 64 hex; a hand's each
 * equal to its one tessera, a rite's set named by its tessera. Any other set refuses `admission-tesserae-mismatch`.
 */
function tesseraeOf(raw: unknown, faces: readonly AdmittedFace[], how: "rite" | "hand", tessera: string): readonly AdmittedTessera[] | PulamaAdmissionRefused {
  const mismatch = (why: string): PulamaAdmissionRefused => ({ refusal: "admission-tesserae-mismatch", message: `admission-tesserae-mismatch: ${why}` });
  if (!Array.isArray(raw) || raw.length !== faces.length) return mismatch(`the record names ${Array.isArray(raw) ? raw.length : "no"} tesserae for ${faces.length} face(s)`);
  const out: AdmittedTessera[] = [];
  for (const [i, t] of raw.entries()) {
    const record = t as Partial<AdmittedTessera> | null;
    const face = faces[i]!.ordinal;
    if (typeof record !== "object" || record === null || record.ordinal !== face || typeof record.tessera !== "string" || !TESSERA.test(record.tessera)) return mismatch(`${faceWho(face)} names no tessera of its own in the record`);
    if (how === "hand" && record.tessera !== tessera) return mismatch(`a hand admits every face under its one tessera, and ${faceWho(face)} names another`);
    out.push({ ordinal: record.ordinal, tessera: record.tessera });
  }
  return how === "rite" && tesseraOfSet(out) !== tessera ? mismatch("the rite's tessera names another set of face tesserae") : out;
}

/** The admitted set over the pūlama's record store. */
export function pulamaAdmissions(records: HandStoreWikiPort): PulamaAdmissions {
  /** Whether a tombstone the pūlama's key signed ends the admission of `image` resting on `tessera`. */
  const tombstoned = async (image: string, tessera: string, by: KukuluSigner): Promise<boolean> => {
    const tomb = verified(await records.read(pulamaUnadmittedTitle(image, tessera)), by.key);
    return tomb !== null && tomb.body.act === "image-unadmitted" && tomb.body.image === image && tomb.body.ends === tessera;
  };
  const admitted: PulamaAdmissions["admitted"] = async (image, by) => {
    const record = verified(await records.read(pulamaAdmittedTitle(image)), by.key);
    if (record === null || record.body.act !== "image-admitted" || record.body.image !== image) return null;
    // AN ADMISSION STANDS ONLY WHILE NO TOMBSTONE NAMES ITS TESSERA.
    if (await tombstoned(image, record.body.tessera, by)) return null;
    const faces = admittedFacesOf(record.body.faces);
    if (!faces.ok) return { refusal: faces.refusal, message: faces.message };
    const tesserae = tesseraeOf(record.body.tesserae, faces.faces, record.body.by, record.body.tessera);
    return "refusal" in tesserae ? tesserae : { faces: faces.faces, by: record.body.by, tessera: record.body.tessera, tesserae };
  };
  const rest = async (image: string, faces: readonly AdmittedFace[], how: "rite" | "hand", tessera: string, tesserae: readonly AdmittedTessera[], by: KukuluSigner): Promise<void> => {
    const act = await sign<"image-admitted">({ act: "image-admitted", image, faces, by: how, tessera, tesserae }, by);
    await records.write(pulamaAdmittedTitle(image), JSON.stringify(act));
  };
  return {
    admitted,
    async admitByRite(image, rites, by) {
      for (const r of rites) if (typeof r.tessera !== "string" || !TESSERA.test(r.tessera)) throw new Error(`admission-tessera-malformed: the rite of ${faceWho(r.ordinal)} names no tessera`);
      const faces = canonicalFaces(rites.map((r) => ({ custodyId: r.custodyId, ordinal: r.ordinal })));
      const tesserae = faces.map((f) => ({ ordinal: f.ordinal, tessera: rites.find((r) => r.ordinal === f.ordinal)!.tessera }));
      await rest(image, faces, "rite", tesseraOfSet(tesserae), tesserae, by);
    },
    async admitByHand(image, faces, by) {
      faces = canonicalFaces(faces);
      const tessera = sha256HexBytesSync(canonicalJsonBytes({ image, faces, nonce: randomUUID() }));
      const begun = await sign<"admit-begun">({ act: "admit-begun", image, faces, tessera }, by);
      await records.writeNew(pulamaAdmitTesseraTitle(tessera, "guest"), JSON.stringify(begun));
      await rest(image, faces, "hand", tessera, faces.map((f) => ({ ordinal: f.ordinal, tessera })), by);
      const landed = await sign<"admit-landed">({ act: "admit-landed", image, faces, tessera, begun: pulamaRecordCid(begun) }, by);
      await records.writeNew(pulamaAdmitTesseraTitle(tessera, "host"), JSON.stringify(landed));
      return { tessera };
    },
    async reserved(image, faces, by) {
      faces = canonicalFaces(faces);
      for (let n = 1; ; n++) {
        const act = await sign<"image-reserved">({ act: "image-reserved", image, faces, n }, by);
        if (await records.writeNew(`${pulamaReservedPrefix(image)}${n}`, JSON.stringify(act))) return n;
      }
    },
    async unadmit(image, by) {
      const standing = await admitted(image, by);
      if (standing === null || "refusal" in standing) return null;
      const tomb = await sign<"image-unadmitted">({ act: "image-unadmitted", image, ends: standing.tessera }, by);
      const slot = pulamaUnadmittedTitle(image, standing.tessera);
      if (await records.writeNew(slot, JSON.stringify(tomb))) return { ends: standing.tessera };
      // THE SLOT HELD A RECORD: a signed tombstone there ended it already; anything else leaves the admission standing.
      return await tombstoned(image, standing.tessera, by) ? { ends: standing.tessera, already: true } : { occupied: slot, ends: standing.tessera };
    },
    async ended(by) {
      const out: string[] = [];
      for (const title of await records.list(pulamaAdmittedPrefix())) {
        const record = verified(await records.read(title), by.key);
        if (record === null || record.body.act !== "image-admitted" || pulamaAdmittedTitle(record.body.image) !== title) continue;
        if (await tombstoned(record.body.image, record.body.tessera, by)) out.push(record.body.image);
      }
      return out;
    },
    async list(by) {
      const out: Array<{ image: string; faces: readonly AdmittedFace[]; by: "rite" | "hand"; tessera: string; tesserae: readonly AdmittedTessera[]; reserved: number }> = [];
      for (const title of await records.list(pulamaAdmittedPrefix())) {
        const record = verified(await records.read(title), by.key);
        if (record === null || record.body.act !== "image-admitted" || pulamaAdmittedTitle(record.body.image) !== title) continue;
        const admission = await admitted(record.body.image, by);
        if (admission !== null && !("refusal" in admission)) out.push({ image: record.body.image, ...admission, reserved: (await records.list(pulamaReservedPrefix(record.body.image))).length });
      }
      return out;
    },
  };
}

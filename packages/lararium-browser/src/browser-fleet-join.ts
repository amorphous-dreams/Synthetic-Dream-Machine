/**
 * browser-fleet-join — THE FLEET-JOIN DOOR's joining half on a browser vessel: one face's fleet takes this browser.
 *
 * Two acts on this browser, with the root holder's two between them (`lares fleet join offer` and `answer`):
 *
 *   REQUEST  read the offer the human carried here, mint one face-scoped key per offered scope into this browser's
 *            own sealed custody records, request a certificate over each, and keep the join pending beside the X25519 secret the
 *            answer seals to. The request goes back by the same hands.
 *   LAND     read the answer under the root key the KEPT offer named, land the face's address secret and the
 *            face's record, and hand back the admit the answer carried. The caller boots the vessel on it, as the
 *            admit door does; the gate pin and the canon list ride INSIDE the root's signature.
 *   KEEP     the landed answer rests in the pending join, sealed under the face's own tree, until the face's record lands
 *            (that write ends the join: `fleetJoinRecords`) or the person abandons the join. A reload, a failed boot or another tab reads the admit
 *            off it (`browserFleetJoinKept`), with nothing pasted again.
 *
 * The request composes through the one composer the node's door uses (`composeFleetJoinRequest`), and the admit
 * reads through the one reader (`carriedAdmitOfFleetJoin`), so a browser and a node spell one join alike. This
 * browser receives no root bytes.
 *
 * WHAT RESTS WHERE: face keys, the face's tag secret, the pending join (its landed answer included) and address secret rest under
 * the slot tree in `keystore`; signed public records and dials rest in the fleet-join store. So does one clear line per waiting
 * join (`waits:<group>`): the face's public name and which half the join waits on, so a page reads it before any unlock.
 *
 * Canon: lar:///ha.ka.ba/lares/api/pono/face-proof#/the-chain · lar:///ha.ka.ba/lares/docs/stable-founding-road#/rulings
 */
import * as ed25519 from "@noble/ed25519";
import { bytesEqual, hex, hexToBytes } from "@lararium/mesh/crypto";
import {
  composeFleetJoinRequest,
  fleetJoinHearthOf,
  fleetJoinSealPair,
  readFleetJoinAnswer,
  readFleetJoinOffer,
  readFleetJoinRequest,
  type FleetJoinAnswer,
  type FleetJoinHearthDial,
  type FleetJoinOffer,
  type FleetJoinRequest,
} from "@lararium/mesh/fleet-join";
import type { CircleFile } from "@lararium/mesh/anchor-store";
import type { FaceBundleCircle } from "@lararium/mesh/face-bundle";
import { type FaceScope } from "@lararium/mesh/face-proof-subjects";
import { type VesselFaceKeyCustody } from "@lararium/mesh/face-authority-door";
import { base64ToBytes } from "@lararium/mesh/keeper-wire";
import { carriedAdmitOfFleetJoin, mintJoiningHive, type CarriedAdmitPayload } from "@lararium/keyhive";
import {
  FLEET_JOIN_STORE, idbCommit, idbGet, idbKeys, idbPut, openVesselIdb,
} from "./browser-vessel-identity.js";
import { readKeystoreRecord, withCustodyRecords } from "./browser-custody.js";
import { dropUnstoodFace, faceRecordPath, faceTreeStands } from "./browser-face-custody.js";
import { petNameOrRefuse } from "./face-pet-name.js";
import { browserFaceAtom, browserVesselFaceTagDoor, faceAddressSecretRecord, standBrowserFaceAtomSeed, type BrowserTagDoorWard } from "./browser-face-atom.js";

/** A fleet join this browser refused, by name: a mesh reader's refusal, or this door's own. */
export class BrowserFleetJoinRefused extends Error {
  constructor(readonly refusal: string, detail: string) {
    super(`${refusal}: ${detail}`);
    this.name = "BrowserFleetJoinRefused";
  }
}

/** A face's pending join rests in its own record, so two faces join at once and one never answers for another. */
const PENDING_PREFIX = "fleet-join-pending/";
const pendingRecord = (personaGroup: string): string => `${PENDING_PREFIX}${personaGroup}`;
const isRefusal = (v: unknown): v is { refusal: string } => typeof v === "object" && v !== null && "refusal" in v;
/** The face-scoped key's record, named by the face it serves: it rests under that face's own tree. */
export const faceKeyRecord = (personaGroup: string, scope: FaceScope): string => `vessel-face-key/${personaGroup}|${scope.nexus}|${scope.faceKey.toLowerCase()}`;

/** The dial a landed answer carried, kept per face (`dial:<group>`): what the face's presentation reads at its hearth. */
export type KeptFleetJoinDial = Pick<FleetJoinHearthDial, "charter" | "admit" | "carriage">;
/** The record a face's kept dial rests at in the fleet-join store. */
export const dialRecord = (personaGroup: string): string => `dial:${personaGroup}`;

/** The record a face's certificates and grants rest at, with the root key that signed them. */
export const faceRecord = (personaGroup: string): string => `record:${personaGroup}`;

/** What this browser keeps while its join stands pending; `landed` holds the answer that landed, awaiting the face's boot. */
interface PendingJoin { readonly offer: FleetJoinOffer; readonly request: FleetJoinRequest; readonly sealSecret: string; readonly archive: string; readonly landed?: FleetJoinAnswer;
  /** The pet name the person chose for the face in this browser. It rests here under the face's own tree and crosses to nobody. */
  readonly name?: string;
  /** What a backup file brought beside its answer, where the paper answered this join: the boot that lands the join lands these documents too. */
  readonly returned?: ReturnedCircle }

/** A face's circle as its backup file carried it, and the circle's key as this device's own seat closed it. */
export interface ReturnedCircle { readonly circle: FaceBundleCircle; readonly closed: CircleFile }

/** A join that waits here, as a page may read it with every face locked: the face it joins, and what it waits on (the root
 *  holder's `answer` still to come, or the face's own `boot` over an answer already kept). */
export interface WaitingFleetJoin { readonly face: string; readonly waitsOn: "answer" | "boot" }
const WAITS_PREFIX = "waits:";
const waitsRecord = (personaGroup: string): string => `${WAITS_PREFIX}${personaGroup}`;
const sayWaits = (idbName: string, join: WaitingFleetJoin): Promise<void> =>
  withDb(idbName, (db) => idbPut(db, FLEET_JOIN_STORE, waitsRecord(join.face), join));

/** Every join that waits in this browser, read with no unlock. A face whose tree left (a cleared face) waits on nothing. */
export async function browserFleetJoinsWaiting(idbName: string): Promise<WaitingFleetJoin[]> {
  const kept = await withDb(idbName, async (db) => Promise.all((await idbKeys(db, FLEET_JOIN_STORE)).filter((k) => k.startsWith(WAITS_PREFIX))
    .map((k) => idbGet<WaitingFleetJoin>(db, FLEET_JOIN_STORE, k))));
  const out: WaitingFleetJoin[] = [];
  for (const join of kept) if (join && await faceTreeStands(idbName, join.face)) out.push(join);
  return out;
}

async function withDb<T>(idbName: string, act: (db: IDBDatabase) => Promise<T>): Promise<T> {
  const db = await openVesselIdb(idbName);
  try { return await act(db); } finally { db.close(); }
}

/** One readwrite transaction over `store`, settled on its commit: `act` stages its requests and names a refusal to
 *  abort on, and the promise resolves only once the browser committed every write. */
function inOneTransaction<T>(db: IDBDatabase, store: string, act: (os: IDBObjectStore, refuse: (e: Error) => void, done: (v: T) => void) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    let refusal: Error | null = null;
    let value: T;
    tx.oncomplete = () => resolve(value);
    tx.onabort = () => reject(refusal ?? tx.error);
    tx.onerror = () => { /* onabort carries the refusal */ };
    act(tx.objectStore(store), (e) => { refusal = e; tx.abort(); }, (v) => { value = v; });
  });
}

/** The face-scoped key standing for `scope`, or `fresh` sealed there when none stands, read and written in one
 *  custody act: a key an earlier request left at rest answers again, so the same offer retries clean. */
export async function standOrStoreVesselFaceKey(idbName: string, personaGroup: string, scope: FaceScope, fresh: Uint8Array): Promise<Uint8Array> {
  const record = faceKeyRecord(personaGroup, scope);
  return withCustodyRecords(idbName, async (records) => {
    const standing = await records.read(record);
    if (standing === undefined) { await records.write(record, fresh); return Uint8Array.from(fresh); }
    if (!(standing instanceof Uint8Array) || standing.length !== 32) throw new BrowserFleetJoinRefused("face-key-malformed", `the key standing for ${scope.nexus} does not read.`);
    return Uint8Array.from(standing);
  });
}

/** This browser's custody door for its face-scoped keys (`VesselFaceKeyCustody`): the record at the scope signs, once
 *  its key answers the key the caller named. */
export function browserVesselFaceKeyCustody(idbName: string, personaGroup: string): VesselFaceKeyCustody {
  return {
    async signAsVesselFace(scope, vesselFaceKey, image) {
      const secret = await readKeystoreRecord(idbName, faceKeyRecord(personaGroup, scope));
      if (!(secret instanceof Uint8Array) || secret.length !== 32) throw new BrowserFleetJoinRefused("face-key-absent", `no face-scoped key stands for ${scope.nexus}.`);
      const held = Uint8Array.from(secret);
      try {
        if (hex(await ed25519.getPublicKeyAsync(held)) !== vesselFaceKey.toLowerCase()) throw new BrowserFleetJoinRefused("face-key-other", "the key at that scope names another key.");
        return await ed25519.signAsync(image, held);
      } finally { held.fill(0); }
    },
  };
}

async function readPending(idbName: string, personaGroup: string): Promise<PendingJoin | null> {
  return (await readKeystoreRecord(idbName, pendingRecord(personaGroup)) as PendingJoin | undefined) ?? null;
}

/**
 * This browser's request over an offer the human carried here. The same offer again answers the request already
 * kept; another offer while one join stands pending refuses `join-pending`.
 */
export async function browserFleetJoinRequest(opts: {
  readonly offer: unknown; readonly idbName?: string;
  /** The route the tag door asks for the face's ward key: its mint, or its pop where it already stood here (`BrowserTagDoorWard`). */
  readonly ward?: BrowserTagDoorWard;
  /** The pet name the face wears in this browser once its boot lands. */
  readonly name?: string;
}): Promise<FleetJoinRequest> {
  const name = opts.name === undefined ? undefined : petNameOrRefuse(opts.name, "join a face to this browser");
  const idbName = opts.idbName ?? "lares:vessel";
  const offer = readFleetJoinOffer(opts.offer);
  if (isRefusal(offer)) throw new BrowserFleetJoinRefused(offer.refusal, "the offer does not read.");
  const pending = await readPending(idbName, offer.personaGroup);
  if (pending !== null) {
    const kept = readFleetJoinRequest(pending.request, offer);
    if (!isRefusal(kept)) {
      if (name !== undefined && name !== pending.name) await withCustodyRecords(idbName, (records) => records.write(pendingRecord(offer.personaGroup), { ...pending, name } satisfies PendingJoin));
      await sayWaits(idbName, { face: offer.personaGroup, waitsOn: pending.landed ? "boot" : "answer" });
      return kept;
    }
    throw new BrowserFleetJoinRefused("join-pending", "another fleet join stands pending for this face in this browser; land its answer, or abandon it.");
  }
  const atom = await browserFaceAtom(idbName, offer.personaGroup);
  const seal = fleetJoinSealPair();
  try {
    const atomSeed = await standBrowserFaceAtomSeed(idbName, offer.personaGroup);
    const hive = await mintJoiningHive(atomSeed).finally(() => { atomSeed.fill(0); });
    const request = await composeFleetJoinRequest({
      offer, card: hive.card, atomKey: atom.key, sealKey: seal.key,
      custody: browserVesselFaceKeyCustody(idbName, offer.personaGroup),
      mintFaceKey: async (scope) => {
        const fresh = crypto.getRandomValues(new Uint8Array(32));
        let held: Uint8Array | null = null;
        try {
          held = await standOrStoreVesselFaceKey(idbName, offer.personaGroup, scope, fresh);
          return hex(await ed25519.getPublicKeyAsync(held));
        } finally { fresh.fill(0); held?.fill(0); }
      },
      sign: (image) => atom.sign(image),
      vesselTag: browserVesselFaceTagDoor(idbName, opts.ward),
    });
    if (isRefusal(request)) throw new BrowserFleetJoinRefused(request.refusal, "the request this browser composed does not read back.");
    const kept: PendingJoin = { offer, request, sealSecret: hex(seal.secret), archive: hive.archive, ...(name !== undefined ? { name } : {}) };
    await withCustodyRecords(idbName, async (records) => {
      if (await records.read(pendingRecord(offer.personaGroup)) !== undefined) throw new BrowserFleetJoinRefused("join-pending", "another fleet join for this face came to stand pending in this browser meanwhile.");
      await records.write(pendingRecord(offer.personaGroup), kept);
      await sayWaits(idbName, { face: offer.personaGroup, waitsOn: "answer" });
    });
    return request;
  } finally { seal.secret.fill(0); }
}

/** What a request and its admit's landing put under the joined face's own tree, by each record's first segment. None holds a person's words. */
const JOIN_MINTS = ["face-atom", "face-address-secret", "vessel-face-tag", "vessel-face-key", "fleet-join-pending", "veil-archive", "veil-lift", "face-anchor"] as const;

/**
 * Abandon the join that waits for `personaGroup`; answers whether one waited. No unlock stands before it: no vessel has stood on that
 * face, so its tree holds only what the join minted (`JOIN_MINTS`) and drops whole, with the public record and dial an answer
 * landed. A tree that holds more refuses `face-holds-more` and stays. Where the face already `stands` in this browser's boot
 * record, its tree stays too, and only the join leaves.
 */
export async function browserFleetJoinAbandon(idbName: string, personaGroup: string, { stands = false }: { readonly stands?: boolean } = {}): Promise<boolean> {
  if (await withDb(idbName, (db) => idbGet(db, FLEET_JOIN_STORE, waitsRecord(personaGroup))) === undefined) return false;
  const leaving = stands
    ? await fleetJoinRecords(idbName, personaGroup)
    : [faceRecord(personaGroup), dialRecord(personaGroup), waitsRecord(personaGroup)].map((key) => [FLEET_JOIN_STORE, key] as const);
  if (!stands) await dropUnstoodFace(idbName, personaGroup, JOIN_MINTS);
  await withDb(idbName, (db) => idbCommit(db, { deletes: leaving }));
  return true;
}

/**
 * Land an answer: read it under the root key the kept offer named, land the face's address secret and its record,
 * and hand back the admit it carried for the vessel's boot. The pending join stays and keeps the answer until
 * the boot lands the face's record: the same answer lands again meanwhile, and a standing secret or
 * record under other bytes refuses untouched. The custody act lock holds the cross-store order.
 */
export async function browserFleetJoinLand(opts: { readonly answer: unknown; readonly idbName?: string }): Promise<{ readonly answer: FleetJoinAnswer; readonly admit: CarriedAdmitPayload }> {
  const idbName = opts.idbName ?? "lares:vessel";
  // The answer names its face; the kept offer for THAT face is read, and the answer verifies against it below.
  const answeredGroup = (opts.answer as { personaGroup?: unknown } | null)?.personaGroup;
  const pending = typeof answeredGroup === "string" ? await readPending(idbName, answeredGroup) : null;
  if (pending === null) throw new BrowserFleetJoinRefused("join-absent", "no fleet join stands pending in this browser; carry an offer here first.");
  const offer = readFleetJoinOffer(pending.offer);
  if (isRefusal(offer)) throw new BrowserFleetJoinRefused(offer.refusal, "the kept offer does not read.");
  const request = readFleetJoinRequest(pending.request, offer, [offer.rootKey]);
  if (isRefusal(request)) throw new BrowserFleetJoinRefused(request.refusal, "the kept request does not read.");
  const sealSecret = hexToBytes(pending.sealSecret);
  let verified;
  try {
    verified = readFleetJoinAnswer(opts.answer, { request, personaGroup: offer.personaGroup, rootKey: offer.rootKey, sealSecret });
  } finally { sealSecret.fill(0); }
  if (isRefusal(verified)) throw new BrowserFleetJoinRefused(verified.refusal, "the answer does not read against the request this browser sent.");
  const { answer, addressSecret } = verified;
  const admit = carriedAdmitOfFleetJoin(answer);
  if (isRefusal(admit)) { addressSecret.fill(0); throw new BrowserFleetJoinRefused(admit.refusal, "the answer's device edge does not found this face."); }
  const hearth = fleetJoinHearthOf(answer);
  const secretRecord = faceAddressSecretRecord(answer.personaGroup);
  const recordKey = faceRecord(answer.personaGroup);
  try {
    await withCustodyRecords(idbName, async (records) => {
      const p = await records.read(pendingRecord(offer.personaGroup)) as PendingJoin | undefined;
      if (p?.request?.nonce !== request.nonce || p.request.sealKey !== request.sealKey) {
        throw new BrowserFleetJoinRefused("join-absent", "no join pending here matches the request this answer lands.");
      }
      const standingSecret = await records.read(secretRecord);
      if (standingSecret !== undefined && !(standingSecret instanceof Uint8Array && bytesEqual(standingSecret, addressSecret))) {
        throw new BrowserFleetJoinRefused("secret-other", "this browser holds another address secret for that face.");
      }
      const standingRecord = await withDb(idbName, (db) => idbGet<{ rootKey?: unknown }>(db, FLEET_JOIN_STORE, recordKey));
      if (standingRecord !== undefined && standingRecord.rootKey !== offer.rootKey) {
        throw new BrowserFleetJoinRefused("record-other", "this browser holds that face's record under another root key.");
      }
      // Cross-store order: check all standing records, seal the secret, commit public record and dial together,
      // then keep the answer in the pending join. Any stop leaves the same answer ready to land again.
      await records.write(secretRecord, addressSecret);
      await withDb(idbName, (db) => inOneTransaction<void>(db, FLEET_JOIN_STORE, (os, _refuse, done) => {
        os.put({ personaGroup: answer.personaGroup, rootKey: offer.rootKey, certificates: answer.certificates, grants: answer.grants }, recordKey);
        // The dial rests where the answer carried one; a root holder that stood no gate carried none, and no record lands.
        if (hearth !== null) os.put({ charter: hearth.charter, admit: hearth.admit, carriage: hearth.carriage } satisfies KeptFleetJoinDial, dialRecord(answer.personaGroup));
        done(undefined);
      }));
      await records.write(pendingRecord(offer.personaGroup), { ...p, landed: answer } satisfies PendingJoin);
      await sayWaits(idbName, { face: offer.personaGroup, waitsOn: "boot" });
    });
  } finally { addressSecret.fill(0); }
  return { answer, admit };
}

/** The sealed archive the joining hive waits on, for the boot that lands the answer; undefined where no join waits here. */
export async function browserJoiningArchive(idbName: string, personaGroup: string): Promise<Uint8Array | undefined> {
  const pending = await readPending(idbName, personaGroup);
  return pending === null ? undefined : base64ToBytes(pending.archive);
}

/** The offer a waiting join here answers, or null where none waits. The same face brought back twice goes on from the same offer. */
export async function browserFleetJoinOfferHere(idbName: string, personaGroup: string): Promise<FleetJoinOffer | null> {
  return (await readPending(idbName, personaGroup))?.offer ?? null;
}

/** Keep what the backup brought beside the join it answers, sealed under the face's own tree. It leaves with the join, in the write that lands the face's record. */
export async function keepReturnedCircle(idbName: string, personaGroup: string, returned: ReturnedCircle): Promise<void> {
  await withCustodyRecords(idbName, async (records) => {
    const pending = await records.read(pendingRecord(personaGroup)) as PendingJoin | undefined;
    if (!pending) throw new BrowserFleetJoinRefused("join-absent", "no join for this face waits in this browser.");
    await records.write(pendingRecord(personaGroup), { ...pending, returned } satisfies PendingJoin);
  });
}
export async function browserReturnedCircle(idbName: string, personaGroup: string): Promise<ReturnedCircle | null> {
  return (await readPending(idbName, personaGroup))?.returned ?? null;
}

/** The admit of the answer this browser kept for `personaGroup`, or null where none landed (or its join ended). The answer read
 *  under the root key when it landed, and rests sealed under the face's own key since. */
export async function browserFleetJoinKept(idbName: string, personaGroup: string): Promise<CarriedAdmitPayload | null> {
  const landed = (await readPending(idbName, personaGroup))?.landed;
  if (landed === undefined) return null;
  const admit = carriedAdmitOfFleetJoin(landed);
  if (isRefusal(admit)) throw new BrowserFleetJoinRefused(admit.refusal, "the kept answer's device edge does not found this face.");
  return admit;
}

/** Whether `personaGroup` joined another device's circle here: the record its landing wrote still stands. */
export const browserFaceJoined = (idbName: string, personaGroup: string): Promise<boolean> =>
  withDb(idbName, async (db) => await idbGet(db, FLEET_JOIN_STORE, faceRecord(personaGroup)) !== undefined);

/** The pet name the person chose with the offer, for the boot that lands the face; null where they gave none. */
export async function browserFleetJoinName(idbName: string, personaGroup: string): Promise<string | null> {
  return (await readPending(idbName, personaGroup))?.name ?? null;
}

/**
 * THE RECORDS A PENDING JOIN RESTS AS, by store and key: its clear waiting line and its sealed pending record. Whoever ends the join
 * deletes both in one transaction and opens neither: the boot that lands the face's record, or a person who abandons the join.
 */
export async function fleetJoinRecords(idbName: string, personaGroup: string): Promise<ReadonlyArray<readonly [store: string, key: string]>> {
  return [[FLEET_JOIN_STORE, waitsRecord(personaGroup)], ["keystore", await faceRecordPath(idbName, personaGroup, "fleet-join-pending")]];
}

/**
 * browser-ward — THE VESSEL'S DOOR TO ONE WARD ACT (seat-harness#/the-ward): the face root signs in a per-act worker, fresh from the
 * route a person typed for this act, and the vessel's own unlock never takes part.
 *
 * The door reads the face's ward tree and its warded root record as raw bytes (it opens nothing; `browser-ward-tree.ts`), spawns one
 * worker, hands the request over a MessagePort, reads one answer and terminates the worker. The answer holds the root's public key
 * and one signature. `readBrowserCustody(...).unlocked` reads the same before, during and after: the act never touches the vessel's
 * held key, and the keystore's tree key opens no part of the root. The route arrives from the unlock ceremony's clean document,
 * down its own brokered port to the vessel worker, which hands it to the act's worker; the surface page never holds it
 * (browser-vessel-lift#/the-ceremony).
 *
 * A face's WARD KEY (the co-sign signer; logical name `ward-sign/<group>`, which every custody door refuses by name) rests under a
 * ward of its own (`ward/sign/<group>/…`, `ward-core`), which no slot of the keystore's tree wraps: it mints inside one worker act
 * (`browserWardKeyMint`: the ward binds over the route typed for it, the seed seals under it, the pop signs, and the page lands
 * bytes it cannot open) and signs inside one (`browserWardKeySign`). Its public half reads off plain bytes (`browserWardKeyOf`).
 *
 * WHERE A KEEPER HOLDS THE STORE (`keeper-seat.ts`), every act here that opens under a route runs on the keeper's thread: the
 * route reached the keeper from the ceremony's port and rests there behind a ticket, the keeper spawns the act's worker, and
 * this thread hands the act its public inputs (the face's tree id, the bytes) and reads back its answer. The attempt budget
 * rests at the keeper too, so a rebuilt vessel worker earns no fresh attempts.
 *
 * Residual, named: the ceremony document's own (browser-vessel-lift#/the-ceremony); no page script reads the route.
 */
import { browserKeystoreCustodyIo, BrowserWardRefused } from "./browser-custody.js";
import { chargeWardAttempt, landBrowserWardRecords, readBrowserWardKey, readBrowserWardRecords, wornFaceTreeOf } from "./browser-ward-tree.js";
import {
  wardCredentialOf, wardSignRecordsOf, type WardActAnswer, type WardActRequest, type WardKeyActRequest, type WardKeyMintAnswer, type WardKeyMintRequest, type WardRoute,
} from "./ward-core.js";
import { WardRefused } from "@lararium/mesh/ward-slots";
import { isKeeperRoute, keeperSeatOf, type KeeperSeat } from "./keeper-seat.js";
import { startWardWorker } from "./page-ward.js";

export { BrowserWardRefused } from "./browser-custody.js";
export { WARD_ATTEMPTS_PER_PAGE } from "./browser-ward-tree.js";

/** One worker for one act. The default spawns `ward.worker.ts`; a witness passes a spawn that runs the pure core in-process. */
export interface WardWorkerHandle {
  postMessage(msg: unknown, transfer: Transferable[]): void;
  terminate(): void;
  /** A worker that fails to load or throws refuses its act `ward-worker-failed` at once, never leaves it waiting. */
  onerror?: ((e: ErrorEvent) => unknown) | null;
}
export type WardWorkerSpawn = () => WardWorkerHandle;

/** THE SPAWN SEAT: a keeper whose scope offers no `Worker` seats one that borrows a page (`page-ward.ts`); no door takes a caller's spawn. */
let seatedSpawn: WardWorkerSpawn | null = null;
/** Seat the spawn every ward act of this thread runs (null takes the worker back). */
export function seatWardWorkerSpawn(spawn: WardWorkerSpawn | null): void { seatedSpawn = spawn; }
const defaultSpawn: WardWorkerSpawn = () => (seatedSpawn ?? startWardWorker)();

import { wardAskWords, type WardAskKind } from "./ward-ask-words.js";
export { wardAskWords, type WardAskKind };
/** The page's dialog: the route the person types for one act, asked by its kind. */
export type WardRouteAsk<R> = (act: string, kind: WardAskKind) => Promise<R>;

/**
 * The route one BIND rides: asked twice, `bind` then `retype`, and answered only where both match; a mismatch refuses
 * `ward-route-mismatch`, so nothing binds. A paper sheet the person holds reads no typo and asks once; a passkey refuses by name.
 */
export async function browserWardBindRoute<R>(ask: WardRouteAsk<R>, act: string): Promise<R> {
  const first = await ask(act, "bind");
  if (isKeeperRoute(first)) {
    // A TICKETED ROUTE compares at its keeper, where both answers rest: this thread never reads either.
    if (first.kind === "passkey") throw new BrowserWardRefused("ward-passkey-refused", "the ward opens human routes alone (a passphrase, a paper sheet)");
    if (first.kind !== "passphrase") return first;
    const again = await ask(act, "retype");
    const seat = keeperSeatOf(first.store);
    if (!seat || !isKeeperRoute(again)) throw new BrowserWardRefused("ward-needs-fresh-unlock", "the retyped route reached no keeper that holds the first");
    if (!(await seat.act<boolean>("route.same", [first, again]))) {
      throw new BrowserWardRefused("ward-route-mismatch", "the passphrase typed again differs from the first, so no ward binds");
    }
    return first;
  }
  let credential: ReturnType<typeof wardCredentialOf>;
  try { credential = wardCredentialOf(first as WardRoute); } catch (e) { return refusedBy(e); }
  if (credential.kind !== "passphrase") return first;
  const again = await ask(act, "retype");
  let second: ReturnType<typeof wardCredentialOf>;
  try { second = wardCredentialOf(again as WardRoute); } catch (e) { return refusedBy(e); }
  if (second.kind !== "passphrase" || second.passphrase !== credential.passphrase) {
    throw new BrowserWardRefused("ward-route-mismatch", "the passphrase typed again differs from the first, so no ward binds");
  }
  return first;
}

const refusedBy = (e: unknown): never => {
  if (e instanceof WardRefused) throw new BrowserWardRefused(e.reading, e.message, e.attemptsLeft);
  throw e;
};

/** A face's ward key records, a malformed face name refusing in this page's own class (`ward-key-unnamed`). */
const signRecordsOf = (group: string): ReturnType<typeof wardSignRecordsOf> => { try { return wardSignRecordsOf(group); } catch (e) { return refusedBy(e); } };

/**
 * The custody tree of the face this session wears, where a ward act looks for its root: `ward-absent` where the session wears no
 * face or its tree does not stand. `handleIndex` rides the mesh vault port's ordinal, and this browser's vault serves one face
 * (the one worn) at the founding ordinal; any other names no root here.
 */
async function wornWardTree(idbName: string, handleIndex: number): Promise<string> {
  const tree = handleIndex === 0 ? await wornFaceTreeOf(idbName) : null;
  if (tree === null) throw new BrowserWardRefused("ward-absent", "the face this session wears holds no warded root in this browser");
  return tree;
}

/** Sign `bytes` as the worn face's root in one ward act. A miss spends one of the page's attempts for this keystore. */
export async function browserWardSign(idbName: string, handleIndex: number, route: WardRoute, bytes: Uint8Array, spawn: WardWorkerSpawn = defaultSpawn): Promise<{ readonly key: string; readonly signature: string }> {
  return browserWardSignAt(idbName, await wornWardTree(idbName, handleIndex), route, bytes, spawn);
}

/** Sign as the root on `tree`: in the keeper where one stands, else on this thread. */
async function browserWardSignAt(idbName: string, tree: string, route: WardRoute, bytes: Uint8Array, spawn?: WardWorkerSpawn): Promise<{ readonly key: string; readonly signature: string }> {
  const keeper = keeperSeatOf(idbName);
  return keeper ? keeper.act("ward.sign", [tree, route, bytes]) : browserWardSignOnTree(idbName, tree, route, bytes, spawn);
}

/** Sign `bytes` as the root of the face on `faceTree` in one ward act, on this thread: the keeper's half of `browserWardSign`. */
export async function browserWardSignOnTree(idbName: string, faceTree: string, route: WardRoute, bytes: Uint8Array, spawn: WardWorkerSpawn = defaultSpawn): Promise<{ readonly key: string; readonly signature: string }> {
  try { wardCredentialOf(route); } catch (e) { refusedBy(e); }
  const records = await readBrowserWardRecords(idbName, faceTree).catch(refusedBy);
  return chargeWardAttempt(idbName, () => browserWardSignOnce({ ...records, faceTree, route, bytes }, spawn)).catch(refusedBy);
}

/** The PUBLIC half of face `group`'s ward key on this browser, off plain bytes beside its ward (no seed opens), or null where none stands. */
export async function browserWardKeyOf(idbName: string, group: string): Promise<string | null> {
  const bytes = await browserKeystoreCustodyIo(idbName).read(signRecordsOf(group).key);
  if (bytes === null) return null;
  const key = new TextDecoder().decode(bytes);
  if (!/^[0-9a-f]{64}$/.test(key)) throw new BrowserWardRefused("ward-key-unreadable", "the face's ward key record reads malformed");
  return key;
}

/**
 * Sign `bytes` with face `group`'s ward key in one ward act, fresh from the route typed for it: the page hands the worker the ward's
 * tree and the sealed seed as raw bytes and reads back the key and one signature. A miss spends one of the page's attempts.
 */
export async function browserWardKeySign(idbName: string, group: string, route: WardRoute, bytes: Uint8Array, spawn: WardWorkerSpawn = defaultSpawn): Promise<{ readonly key: string; readonly signature: string }> {
  const keeper = keeperSeatOf(idbName);
  if (keeper) return keeper.act("ward.key-sign", [group, route, bytes]);
  try { wardCredentialOf(route); } catch (e) { refusedBy(e); }
  const records = signRecordsOf(group), io = browserKeystoreCustodyIo(idbName);
  const [tree, sealedSeed] = await Promise.all([io.read(records.tree), io.read(records.seed)]);
  if (tree === null || sealedSeed === null) throw new BrowserWardRefused("ward-absent", `face ${group} holds no ward key in this browser`);
  const request: WardKeyActRequest = { act: "ward-key-sign", group, tree, sealedSeed, route, bytes };
  return chargeWardAttempt(idbName, () => browserWardSignOnce(request, spawn)).catch(refusedBy);
}

/**
 * MINT face `group`'s ward key in one ward act and sign its pop for `deviceKey`: the worker binds a fresh ward over `route`, seals a
 * fresh seed under it and signs once; the page lands the tree, the seed and the public key in ONE transaction, only where none of the
 * three stands. Answers null where a ward key already stood (another tab minted first): the caller signs under that one instead.
 */
export async function browserWardKeyMint(idbName: string, group: string, deviceKey: string, route: WardRoute, spawn: WardWorkerSpawn = defaultSpawn): Promise<{ readonly key: string; readonly pop: string } | null> {
  const keeper: KeeperSeat | null = keeperSeatOf(idbName);
  if (keeper) return keeper.act("ward.key-mint", [group, deviceKey, route]);
  try { wardCredentialOf(route); } catch (e) { refusedBy(e); }
  const records = signRecordsOf(group);
  const request: WardKeyMintRequest = { act: "ward-key-mint", group, deviceKey, route };
  const minted = await chargeWardAttempt(idbName, () => browserWardActOnce<WardKeyMintAnswer>(request, spawn)).catch(refusedBy);
  if ("refused" in minted) throw new BrowserWardRefused(minted.refused);
  const landed = await landBrowserWardRecords(idbName, [[records.tree, minted.tree], [records.seed, minted.sealedSeed], [records.key, new TextEncoder().encode(minted.key)]]);
  return landed ? { key: minted.key, pop: minted.signature } : null;
}

async function browserWardSignOnce(request: WardActRequest | WardKeyActRequest, spawn: WardWorkerSpawn): Promise<{ readonly key: string; readonly signature: string }> {
  const answer = await browserWardActOnce<WardActAnswer>(request, spawn);
  if ("refused" in answer) throw new BrowserWardRefused(answer.refused);
  return { key: answer.key, signature: answer.signature };
}

/** One worker, one request, one answer; the worker terminates either way. */
async function browserWardActOnce<A>(request: WardActRequest | WardKeyActRequest | WardKeyMintRequest, spawn: WardWorkerSpawn): Promise<A> {
  const worker = spawn();
  const channel = new MessageChannel();
  try {
    return await new Promise<A>((resolve, reject) => {
      const failed = (): void => reject(new BrowserWardRefused("ward-worker-failed", "the ward act's worker failed before it answered"));
      worker.onerror = failed;
      channel.port1.onmessageerror = failed;
      channel.port1.onmessage = (m: MessageEvent) => resolve(m.data as A);
      worker.postMessage(null, [channel.port2]);
      channel.port1.postMessage(request);
    });
  } finally { channel.port1.close(); worker.terminate(); }
}

/**
 * The face root as a signer for ONE ward act: its key reads off the public key beside the ward (no seed, and no unlock of the
 * page's custody), and its one signature runs one worker
 * under the route this act carries. `face` names the worn face by its ordinal, or any lit one by its own custody tree. A second signature refuses `ward-needs-fresh-unlock`: the next act asks its own route.
 */
export async function browserWardSigner(idbName: string, face: number | { readonly tree: string }, route: WardRoute, spawn?: WardWorkerSpawn): Promise<{ readonly key: string; sign(bytes: Uint8Array): Promise<string> }> {
  if (isKeeperRoute(route)) { if (route.kind === "passkey") refusedBy(new WardRefused("ward-passkey-refused", "the ward opens human routes alone (a passphrase, a paper sheet)")); }
  else try { wardCredentialOf(route); } catch (e) { refusedBy(e); }
  const tree = async (): Promise<string> => typeof face === "number" ? wornWardTree(idbName, face) : face.tree;
  const line = { verifyingKey: await readBrowserWardKey(idbName, await tree()).catch(refusedBy) };
  let held: WardRoute | null = route;
  return {
    key: line.verifyingKey,
    async sign(bytes) {
      const once = held;
      held = null;
      if (once === null) throw new BrowserWardRefused("ward-needs-fresh-unlock", "this act's route signed once; the next act asks its own");
      const signed = await browserWardSignAt(idbName, await tree(), once, bytes, spawn);
      if (signed.key !== line.verifyingKey) throw new BrowserWardRefused("ward-root-unopenable", "the warded root names another key than the roster");
      return signed.signature;
    },
  };
}

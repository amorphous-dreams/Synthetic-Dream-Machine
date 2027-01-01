/**
 * browser-keeper-host — THE BROWSER'S KEEPER: the body a keeper worker runs beside the vessel worker, never nested in it, so a
 * vessel worker that restarts (a new bundle, a crash, a refused teardown) leaves every key where it rests.
 *
 * The keeper holds one store's custody on its own thread: the place unlock, every seated face key, and the keystore's records
 * (`browser-custody.ts`, `browser-face-custody.ts` on this thread hold the keys, with no seat). Each vessel worker the page builds
 * reaches it over an act door (`browser-keeper-client.ts`):
 *
 *   `open`   names the store and the vessel's life; the keeper stands its holder (`browser-keeper-holder.ts`) and the one session
 *            server (`@lararium/mesh/keeper-serve`) for that store once, and the life the hearth names follows the newest open
 *   `dial`   hands a session channel: the server reads its hello and serves it, pending while the place rests locked
 *   `act`    one custody act by name; its answer carries the keeper's mirror (ids and names, never a key)
 *   `route`  a ceremony's brokered port: the keeper reads the person's answer there (`readRoute`, the page's ceremony codec),
 *            keeps the decoded route under a ticket, and answers the ticket (its kind, never a byte of the secret) or null where
 *            the person declined. An act's arguments name tickets; the keeper opens each to its route before the act runs,
 *            so no passphrase or passkey output ever reaches a vessel thread. `drop` lets a ticket go, and a vessel's
 *            open lets go every ticket another vessel held over the same store
 *
 * THE HAND PASS (`hand.prove`, `hand.spend`, `floor.admit`; rulings/2026-12-10-hand-acts-at-terminal-or-glass): a hand act asked at
 * the glass reads its route through a `hand` ceremony ask, as every route does, and the keeper keeps that ask's painted act and
 * digest beside the ticket. `hand.prove` proves the route against the custody slot trees (`proveCustodyRoute`: it opens nothing
 * and seats nothing), spends the ticket, and mints ONE pass bound to the door, the act and the digest the window painted; at a
 * bare floor, where no password stands yet, the person's typed words must name the act itself. `hand.spend` spends the pass on
 * that act once, and only then does the vessel book `tab` for it. `floor.admit` spends a `floor accept` pass by admitting the
 * floor pin the accept landed, in the same act (no admission by hand after). `hand.rekey` (the glass twin of the pūlama's
 * `rekey`) reads three routes its `hand` asks painted as `vault rekey` (the current passphrase, the new one, the new one again)
 * and moves every custody tree the current one opens to the new one (`browser-custody-rekey`). No frame's own word mints a pass, and no clock
 * ends one: a spend, a newer vessel's open, or the keeper's end does.
 *
 * THE WARD ACTS run here too (`ward.*`): the keeper spawns each act's per-act ward worker, so the route, the ward key and the
 * root's seed open on no vessel thread, and the page's attempt budget outlives a rebuilt vessel worker.
 *
 * THE GATE lights the faces the face index names, and the next ordinal free beside them (the face a founding names next), so a
 * session serves the records a light reads; a face named after a session's hello stands outside it, and the vessel dials afresh.
 * The browser lights one face at a time today; a lit set the person narrows by hand rides the keeper's light (K4).
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-custody
 */
import { keptFaceActs } from "@lararium/keyhive/face-acts";
import { serveKeeper, type KeeperServer } from "@lararium/mesh/keeper-serve";
import { keeperPortChannel, type KeeperChannel, type KeeperPort } from "@lararium/mesh/keeper-wire";
import { litFacesOf } from "@lararium/mesh/lit-faces";
import {
  bindBrowserCustodySlot, browserCustodyUnlocked, clearBrowserCustody, lockBrowserCustody, onBrowserCustodyLock, onBrowserCustodyUnlock,
  openedCustodySlot, overwriteBrowserCustody, sealBrowserKeystore, unbindBrowserCustodySlot, unlockBrowserCustody, type ConfirmDoor,
} from "./browser-custody.js";
import {
  bindFirstFaceSlot, clearFaceCustody, dropUnstoodFace, retireFaceCustody, faceKeyOpens, faceRecordNames, heldFaceEntries, heldFaceTabs, listFace, lockFaceCustody, nameFace, noteFaceOpenedBy, onFaceIndex, onFaceSeat,
  overwriteEveryFaceCustody, readFaceIndexEntries, standUnnamedFace, unlockFaceCustody,
} from "./browser-face-custody.js";
import { browserKeeperHolder } from "./browser-keeper-holder.js";
import { readBrowserWornRecord, writeBrowserWornRecord } from "./browser-worn-home.js";
import { admitFloor, admitImage, endLeftImages, gateRoots, readAdmittedRoots, isFloorManifest, isFloorNexus, isImageDigest, unadmitFloor, unadmitImage, type AdmittedRoots, type FloorRoot, type ServedRoots } from "./browser-keeper-admit.js";
import { readInviteSeed } from "./browser-invite-seed.js";
import { floorNexusOf } from "./browser-floor-read.js";
import type { FloorManifestRead } from "./browser-rested-floor.js";
import { proveCustodyRoute, readCustodyStanding } from "./browser-custody-proof.js";
import { browserWardKeyMint, browserWardKeySign, browserWardSignOnTree, seatWardWorkerSpawn } from "./browser-ward.js";
import type { WardWorkerSpawn } from "./page-ward.js";
import { mintBrowserWardedRoot, crossBrowserWardedRoot, openBrowserWardedRoot, sealBrowserBackup } from "./browser-ward-tree.js";
import type { ServedBundle } from "./browser-bundle-closure.js";
import { buildTakeAct, FLOOR_ACCEPT_ACT, floorAdmitAct, inviteAct, VAULT_REKEY_ACT, isKeeperRoute, type KeeperRoute } from "./keeper-seat.js";
import { BrowserRekeyRefused, rekeyBrowserCustody } from "./browser-custody-rekey.js";
import { PulamaRefused } from "@lararium/mesh/keeper-wire";
import type { Credential } from "@lararium/mesh/keyslot-door";
import type { ActRefusal, KeeperActPort, KeeperMirrorWire, KeeperToVessel, VesselToKeeper } from "./browser-keeper-client.js";

/** One store's keeper on this thread: its holder, its server, the life the hearth names, and the act doors that reach it. */
interface StoreKeeper {
  readonly server: KeeperServer;
  life: string | null;
  /** The roots bound to the newest vessel door (`browser-bundle-closure.ts`, read by the keeper worker): its image and the
   *  floor the page mounts (the seed's where the page kept none), each null where none read. */
  served: ServedRoots;
  /** The floor pins this place admits as the keeper last read or wrote them, innermost-first; null until a read lands. */
  floors: readonly FloorRoot[] | null;
  index: number;
  readonly doors: Set<KeeperActPort>;
}

/** What binds to each vessel door: the image the keeper worker verified for the bundle that vessel runs and the floor the
 *  page mounts, or the origin's seed names where the page kept none (each null: none read). */
export type KeeperDoorReport = ServedRoots;

/** A session channel whose hello carries the door's roots, over anything the vessel's offer names. */
function reportingRoots(channel: KeeperChannel, served: ServedRoots): KeeperChannel {
  return {
    send: (frame) => channel.send(frame),
    onFrame: (listener) => channel.onFrame((f) => {
      if (f.t !== "hello") { listener(f); return; }
      const offer = f["offer"] !== null && typeof f["offer"] === "object" ? f["offer"] as Record<string, unknown> : {};
      listener({ ...f, offer: { ...offer, image: served.image, floor: served.floor } });
    }),
    onClose: (listener) => channel.onClose(listener),
    close: () => channel.close(),
  };
}

type Act = (idbName: string, args: readonly unknown[]) => Promise<unknown> | unknown;

/** A clear's confirm door, run twice at the keeper (`keeperClear`): a first pass with no answer names the question it reached and
 *  writes nothing; the second takes the person's answer the vessel asked with no lock held. */
const clearAct = (run: (idbName: string, args: readonly unknown[], confirm: ConfirmDoor) => Promise<unknown>): Act => async (idbName, args) => {
  const given = args[args.length - 1] as { readonly said: unknown } | null;
  let asked: string | null = null;
  const answer = await run(idbName, args.slice(0, -1), (question) => { asked = question; return given === null ? false : given.said as boolean; });
  return { asked: given === null ? asked : null, answer };
};

/** THE ACTS a vessel asks of its keeper, by name. Each runs on this thread, where the keys rest. */
const ACTS: Readonly<Record<string, Act>> = {
  "lock": (idb) => { lockBrowserCustody(idb); return null; },
  "overwrite": (idb) => overwriteBrowserCustody(idb),
  "seal": (idb, [route]) => sealBrowserKeystore(idb, route as Parameters<typeof sealBrowserKeystore>[1]),
  "unlock": (idb, [credentials]) => unlockBrowserCustody(idb, credentials as Parameters<typeof unlockBrowserCustody>[1]),
  "bind": (idb, [route]) => bindBrowserCustodySlot(idb, route as Parameters<typeof bindBrowserCustodySlot>[1]),
  "unbind": (idb, [slot]) => unbindBrowserCustodySlot(idb, slot as string),
  "clear": clearAct((idb, [credentials], confirm) => clearBrowserCustody(idb, credentials as Parameters<typeof clearBrowserCustody>[1], confirm)),
  "face.lock": (idb, [face]) => lockFaceCustody(idb, face as string),
  "face.overwrite-every": (idb) => overwriteEveryFaceCustody(idb),
  "face.names": (idb, [face]) => faceRecordNames(idb, face as string),
  "face.key-opens": (idb, [keyFace, recordFace, record]) => faceKeyOpens(idb, keyFace as string, recordFace as string, record as string),
  "face.bind-first": (idb, [face, route]) => bindFirstFaceSlot(idb, face as string, route as Parameters<typeof bindFirstFaceSlot>[2]),
  "face.stand-unnamed": (idb, [route]) => standUnnamedFace(idb, route as Parameters<typeof standUnnamedFace>[1]),
  "face.name": (idb, [unnamed, face]) => nameFace(idb, unnamed as string, face as string),
  "face.list": (idb, [face]) => listFace(idb, face as string),
  "face.unlock": (idb, [face, credentials]) => unlockFaceCustody(idb, face as string, credentials as Parameters<typeof unlockFaceCustody>[2]),
  "face.clear": clearAct((idb, [face, credentials], confirm) => clearFaceCustody(idb, face as string | null, credentials as Parameters<typeof clearFaceCustody>[2], confirm)),
  "face.retire": (idb, [older, newer]) => retireFaceCustody(idb, older as string, newer as string),
  "face.opened-by": (idb, [face, tab]) => noteFaceOpenedBy(idb, face as string, tab as string),
  "face.drop-unstood": (idb, [face, minted]) => dropUnstoodFace(idb, face as string, minted as readonly string[]),
  "ward.sign": (idb, [faceTree, route, bytes]) => browserWardSignOnTree(idb, faceTree as string, route as Credential, bytes as Uint8Array),
  "ward.key-sign": (idb, [group, route, bytes]) => browserWardKeySign(idb, group as string, route as Credential, bytes as Uint8Array),
  "ward.key-mint": (idb, [group, deviceKey, route]) => browserWardKeyMint(idb, group as string, deviceKey as string, route as Credential),
  "ward.root-open": (idb, [faceTree, route]) => openBrowserWardedRoot(idb, faceTree as string, route as Credential),
  "backup.seal": (idb, [faceTree, route, body]) => sealBrowserBackup(idb, faceTree as string, route as Credential, body as Uint8Array),
  "ward.root-mint": (idb, [faceTree, route, keypair]) => mintBrowserWardedRoot(idb, faceTree as string, route as Credential, keypair as { verifyingKey: string; signingKey: string }),
  "ward.root-cross": (idb, [from, into, route]) => crossBrowserWardedRoot(idb, from as string, into as string, route as Credential),
  // A RETYPED ROUTE compares here, where both rest: whether two passphrases match, and nothing of either.
  "route.same": (_idb, [a, b]) => {
    const x = a as Credential, y = b as Credential;
    return x.kind === "passphrase" && y.kind === "passphrase" && x.passphrase === y.passphrase;
  },
};

const refusalOf = (err: unknown): ActRefusal => {
  if (!(err instanceof Error)) return { name: "Error", message: String(err) };
  const e = err as Error & { reading?: unknown; refusal?: unknown; record?: unknown; attemptsLeft?: unknown };
  const reading = typeof e.reading === "string" ? e.reading : typeof e.refusal === "string" ? e.refusal : null;
  return {
    name: e.name, message: e.message,
    ...(reading !== null ? { reading } : {}), ...(typeof e.record === "string" ? { record: e.record } : {}),
    ...(typeof e.attemptsLeft === "number" ? { attemptsLeft: e.attemptsLeft } : {}),
  };
};

/** The page's ceremony codec, as the keeper reads a route: send `ask` down `port`, read the one answer, decode it, settle the
 *  port. Answers the credential, or null where the person declined; a refusal names itself. */
export type RouteReader = (ask: unknown, port: MessagePort) => Promise<Credential | null>;

/** What a ceremony window painted for the route it read: the ask's kind, its act's public label, and the digest of its words. */
interface PaintedAsk { readonly kind: string; readonly act: string; readonly digest: string }

/** The painted ask, its digest checked against its own words (`askId`, `kind`, `act`, as the vessel's door hashes them); an ask whose
 *  digest disagrees, or that names no act, reads as none, so no pass can bind it. */
async function paintedOf(ask: unknown): Promise<PaintedAsk | null> {
  const a = ask !== null && typeof ask === "object" ? ask as Record<string, unknown> : {};
  if (typeof a["askId"] !== "string" || typeof a["kind"] !== "string" || typeof a["act"] !== "string" || typeof a["digest"] !== "string") return null;
  const hashed = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([a["askId"], a["kind"], a["act"]]))));
  const hex = [...hashed].map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex === a["digest"] ? { kind: a["kind"], act: a["act"], digest: hex } : null;
}

const ticketOf = (): string => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");

/** Stand the keeper on this thread: `serve` takes each act door the page hands it, one per vessel worker. */
/** The page's hand verbs at the keeper (the node's `pulama status`, `pulama lock [faces…]`, `pulama unadmit`). */
export type KeeperHandVerb = "status" | "lock" | "unadmit";

/** The hand's arguments: the store where the keeper holds several, faces for a lock, and for an unadmit an image or the
 *  Nexus whose floor pin ends (null names the anon floor). */
export interface KeeperHandArgs {
  readonly store?: string; readonly faces?: readonly number[]; readonly force?: boolean; readonly image?: string;
  readonly nexus?: string | null;
}

/** What the hand's `status` reads: the place's standing, each lit face by ordinal, and each face closing with its unanswered count. */
export interface KeeperHandStatus {
  readonly place: boolean;
  readonly faces: ReadonlyArray<{ readonly face: number; readonly custodyId: string; readonly lit: boolean }>;
  readonly closing: ReadonlyArray<{ readonly face: number; readonly unanswered: number; readonly note: string }>;
  readonly sessions: number;
  /** The admitted roots (images, floor pins innermost-first), where the place stands unlocked to read them. */
  readonly roots?: AdmittedRoots;
}

export function standBrowserKeeper(opts: { readonly readRoute?: RouteReader; /** How a ward act's worker starts, where this scope offers no `Worker`. */ readonly spawnWard?: WardWorkerSpawn;
  /** Read one kept build by its image, every file re-hashed on this thread; absent where this scope keeps none. */
  readonly readBuild?: (image: string) => Promise<ServedBundle>;
  /** Read one floor's manifest by its digest off this browser's own store, on this thread; absent, this keeper takes no floor. */
  readonly readFloor?: (manifest: string) => Promise<FloorManifestRead> } = {}): {
  serve(port: KeeperActPort, report?: KeeperDoorReport): void;
  stores(): readonly string[];
  /** THE HAND DOOR (the page's own, never a vessel's): `status` reads the keeper; `lock` with face ordinals closes each in two
   *  phases (`closing` → the vessel flushes and drops that face → `face.closed` locks its key), `force` locks at once, and a
   *  `lock` naming no face drops every session and locks the whole place. A store names itself where this keeper holds more
   *  than one. */
  hand(verb: KeeperHandVerb, args?: KeeperHandArgs): Promise<unknown>;
} {
  if (opts.spawnWard) seatWardWorkerSpawn(opts.spawnWard);
  const stores = new Map<string, Promise<StoreKeeper>>();
  /** Every route a ticket names, with the store and the act door it was read for. */
  const routes = new Map<string, { readonly store: string; readonly door: KeeperActPort; readonly credential: Credential; readonly painted: PaintedAsk | null }>();
  /** The roots each vessel door came with, as the keeper read them. */
  const reports = new WeakMap<KeeperActPort, KeeperDoorReport>();
  /** THE HAND PASSES the keeper minted from a proved route: each names its store, its door, and the act its window painted. */
  const passes = new Map<string, { readonly store: string; readonly door: KeeperActPort; readonly act: string; readonly digest: string }>();
  /** Spend one pass for `act` on `door`, or refuse by name; a spent pass never answers again. */
  const spendPass = (idbName: string, door: KeeperActPort, pass: unknown, act: (painted: string) => boolean): { readonly act: string; readonly digest: string } => {
    const held = typeof pass === "string" ? passes.get(pass) : undefined;
    if (!held || held.store !== idbName || held.door !== door) throw new PulamaRefused("hand-pass-unknown", "that pass names no hand pass this keeper minted for this door; the act asks the person again");
    if (!act(held.act)) throw new PulamaRefused("hand-pass-other-act", `that pass proved ${JSON.stringify(held.act)}, and this act names another`);
    passes.delete(pass as string);
    return { act: held.act, digest: held.digest };
  };
  /** The hand acts: they read the door and the ticket itself, so they run beside the route-opening acts. */
  const HAND_ACTS: Readonly<Record<string, (idbName: string, door: KeeperActPort, args: readonly unknown[], k: StoreKeeper) => Promise<unknown>>> = {
    "hand.prove": async (idbName, door, [route]) => {
      if (!isKeeperRoute(route)) throw new PulamaRefused("pulama-frame-malformed", "hand.prove names the route ticket its hand ask read");
      const held = routes.get(route.ticket);
      if (!held || held.store !== idbName || held.door !== door) throw new PulamaRefused("needs-the-human", "that route ticket names no route this keeper holds for this door; the act asks its route afresh");
      // THE ROUTE SPENDS ON ITS ONE PROOF, whatever the proof reads: a second proof asks the person again.
      routes.delete(route.ticket);
      if (held.painted === null || held.painted.kind !== "hand") throw new PulamaRefused("hand-ask-unpainted", "a hand pass proves a route read through a hand ask, whose window painted the act");
      const credential = held.credential;
      const standing = await readCustodyStanding(idbName);
      if (standing.reading === "held") {
        const proof = await proveCustodyRoute(idbName, [credential]);
        if (proof.reading !== "opens") throw new PulamaRefused(proof.reading, proof.reading === "no-slot-opens" ? "that passphrase opens no custody this browser holds; the act did not run" : "no custody tree here reads, so nothing here judges a passphrase");
      } else if (standing.reading === "bare") {
        // THE ANON FLOOR holds no password yet: the person's typed words confirm the act by naming it, over the same island path.
        if (credential.kind !== "passphrase" || credential.passphrase !== held.painted.act) throw new PulamaRefused("hand-words-differ", "this browser binds no passphrase yet: type the act's own words, as the window shows them, to confirm it");
      } else throw new PulamaRefused("unverifiable", "sealed records stand with no slot tree beside them, so nothing here judges a passphrase");
      const pass = ticketOf();
      passes.set(pass, { store: idbName, door, act: held.painted.act, digest: held.painted.digest });
      return { pass, act: held.painted.act, digest: held.painted.digest };
    },
    // THE GLASS'S REKEY (the pūlama's `rekey`): the current route proves the person as a hand act's does, and the new route
    // arrives twice alike; every tree the current route opens takes the new one (`rekeyBrowserCustody`). All three tickets spend
    // here, whatever the act reads, so a second rekey asks the person again.
    "hand.rekey": async (idbName, door, [current, next, again]) => {
      if (!isKeeperRoute(current) || !isKeeperRoute(next) || !isKeeperRoute(again)) throw new PulamaRefused("pulama-frame-malformed", "hand.rekey names three route tickets: the current passphrase, the new one, and the new one again");
      const held = [current, next, again].map((t) => { const h = routes.get(t.ticket); routes.delete(t.ticket); return h; });
      if (held.some((h) => !h || h.store !== idbName || h.door !== door)) throw new PulamaRefused("needs-the-human", "a route ticket names no route this keeper holds for this door; the rekey asks its routes afresh");
      if (held.some((h) => h!.painted === null || h!.painted.kind !== "hand" || h!.painted.act !== VAULT_REKEY_ACT)) throw new PulamaRefused("hand-ask-unpainted", `a rekey reads routes its windows painted as the hand act ${JSON.stringify(VAULT_REKEY_ACT)}`);
      const [was, fresh, retyped] = held.map((h) => h!.credential) as [Credential, Credential, Credential];
      if ((await readCustodyStanding(idbName)).reading !== "held") throw new PulamaRefused("rekey-needs-a-bind", "this browser binds no passphrase yet: its first bind sets one, and a rekey changes one that stands");
      if (fresh.kind !== "passphrase" || retyped.kind !== "passphrase") throw new PulamaRefused("rekey-takes-a-passphrase", "a rekey binds a new passphrase");
      if (fresh.passphrase !== retyped.passphrase) throw new PulamaRefused("rekey-route-mismatch", "the new passphrase and its retype differ; nothing moved");
      try {
        const { trees } = await rekeyBrowserCustody(idbName, [was], fresh.passphrase);
        return { act: VAULT_REKEY_ACT, trees: trees.map((t) => ({ tree: t.tree, reading: t.reading })) };
      } catch (err) {
        if (err instanceof BrowserRekeyRefused) throw new PulamaRefused(err.reading, err.message);
        throw err;
      }
    },
    "hand.spend": async (idbName, door, [pass, act]) => ({ spent: true, ...spendPass(idbName, door, pass, (painted) => painted === act) }),
    "floor.admit": async (idbName, door, [pass, pinNexus, manifest], k) => {
      // The accept's pin names its Nexus AID (the floor pin's own spelling); a hex-carried pin decodes to it. Null: the anon floor.
      const nexus = pinNexus === null || pinNexus === undefined ? null : isFloorNexus(pinNexus) ? pinNexus : floorNexusOf(typeof pinNexus === "string" ? pinNexus : null);
      if (pinNexus !== null && pinNexus !== undefined && nexus === null) throw new PulamaRefused("pulama-frame-malformed", "the accept's pin names no Nexus AID this keeper reads");
      if (!isFloorNexus(nexus)) throw new PulamaRefused("pulama-frame-malformed", "a floor pin's Nexus reads as its AID (nexus-<hex>), or null for the anon floor");
      if (!isFloorManifest(manifest)) throw new PulamaRefused("pulama-frame-malformed", "floor.admit names the manifest the accept landed (its sha256)");
      // THE ACCEPT AND ITS ADMISSION ride one pass: the person proved the accept, and the pin it landed admits in that act.
      const spent = spendPass(idbName, door, pass, (painted) => painted === FLOOR_ACCEPT_ACT);
      if (!browserCustodyUnlocked(idbName)) throw new PulamaRefused("pulama-locked", "the place rests locked: an admission writes under the place tree");
      const roots = await admitFloor(idbName, { nexus, manifest }, "accept");
      holdRoots(idbName, k, roots);
      return { reading: "admitted", nexus, floor: manifest, act: spent.act, admitted: roots };
    },
    /** The roots the keeper read for the door that asks: what a person meets when their page's hello refuses. */
    "roots.served": async (_idbName, door) => ({ ...reports.get(door)! }),
    // THE FLOOR A PAGE MOUNTS, by the person's pass: it names this one manifest, and the keeper reads that manifest off the browser's
    // own store. The manifest names each of its pages by content, and each reader checks a page against that name as it opens it.
    // It seats as this browser's own floor, in place of the one before. The keeper cannot tell whose Nexus a page's floor serves, so
    // each Nexus's pin stands as it stood: an accept or an invite moves that one, since each names its Nexus.
    "floor.take": async (idbName, door, [pass, manifest], k) => {
      if (!isFloorManifest(manifest)) throw new PulamaRefused("pulama-frame-malformed", "floor.take names the floor's manifest (its sha256)");
      const spent = spendPass(idbName, door, pass, (painted) => painted === floorAdmitAct(manifest));
      if (!browserCustodyUnlocked(idbName)) throw new PulamaRefused("pulama-locked", "the place rests locked: an admission writes under the place tree");
      const read = await opts.readFloor?.(manifest);
      if (!read?.ok) throw new PulamaRefused("pulama-floor-unverified", `the keeper read no manifest ${manifest.slice(0, 12)}…${read ? ` (${read.why})` : ""}`);
      const roots = await admitFloor(idbName, { nexus: null, manifest }, "hand");
      holdRoots(idbName, k, roots);
      return { reading: "admitted", nexus: null, floor: manifest, act: spent.act, admitted: roots };
    },
    // AN INVITE ADMITS BOTH ITS ROOTS by the person's pass, which names the Nexus, the floor and the build whole: the floor pin stacks
    // outward over the anon floor, which stays. The keeper reads neither's bytes here, since they may arrive later; each root names
    // its bytes by content, so only those bytes ever open under it.
    "invite.take": async (idbName, door, [pass, text], k) => {
      if (typeof text !== "string") throw new PulamaRefused("pulama-frame-malformed", "invite.take carries the seed's text");
      const read = readInviteSeed(text);
      if ("refusal" in read) throw new PulamaRefused(read.refusal, read.why);
      const spent = spendPass(idbName, door, pass, (painted) => painted === inviteAct(read));
      if (!browserCustodyUnlocked(idbName)) throw new PulamaRefused("pulama-locked", "the place rests locked: an admission writes under the place tree");
      await admitImage(idbName, read.bundle, "invite");
      const roots = await admitFloor(idbName, { nexus: read.nexus, manifest: read.floor }, "invite");
      holdRoots(idbName, k, roots);
      return { reading: "invited", nexus: read.nexus, floor: read.floor, bundle: read.bundle, act: spent.act, admitted: roots };
    },
    // CODE THAT WILL HOLD THE KEYS: the person's pass names this one build, and the keeper reads the kept bytes itself, so no digest a
    // page or a vessel names admits anything alone. Nothing moves the page to that build before this answers.
    "bundle.admit": async (idbName, door, [pass, image], k) => {
      if (!isImageDigest(image)) throw new PulamaRefused("pulama-frame-malformed", "bundle.admit names the build's image (its closure record's sha256)");
      const spent = spendPass(idbName, door, pass, (painted) => painted === buildTakeAct(image));
      if (!browserCustodyUnlocked(idbName)) throw new PulamaRefused("pulama-locked", "the place rests locked: an admission writes under the place tree");
      // The build this page runs got read, file by file, as its door opened (`k.served`); any other reads here.
      const read = image === k.served.image ? { ok: true as const, image } : await opts.readBuild?.(image);
      if (!read?.ok || read.image !== image) throw new PulamaRefused("pulama-image-unverified", `the keeper read no whole build ${image.slice(0, 12)}…${read && !read.ok ? ` (${read.why})` : ""}`);
      await admitImage(idbName, image, "accept");
      // THE BUILD THIS PAGE RUNS STAYS, and so does each one a tab still runs, whose files this browser keeps. The rest left.
      const roots = await endLeftImages(idbName, async (held) => held === image || held === k.served.image || (await opts.readBuild?.(held))?.ok === true);
      holdRoots(idbName, k, roots);
      return { reading: "admitted", image, act: spent.act, admitted: roots };
    },
  };
  /** An act's arguments with every ticket opened to its route; a ticket's other fields (a passkey's salt) ride beside it. */
  const openTickets = (idbName: string, v: unknown): unknown => {
    if (Array.isArray(v)) return v.map((x) => openTickets(idbName, x));
    if (!isKeeperRoute(v)) return v;
    const held = routes.get(v.ticket);
    if (!held || held.store !== idbName) throw new PulamaRefused("needs-the-human", "that route ticket names no route this keeper holds for this store; the act asks its route afresh");
    const { kind: _kind, store: _store, ticket: _ticket, ...beside } = v as KeeperRoute & Record<string, unknown>;
    return { ...held.credential, ...beside };
  };

  const mirrorOf = (idbName: string, k: StoreKeeper): KeeperMirrorWire => ({
    place: browserCustodyUnlocked(idbName), slot: openedCustodySlot(idbName), faces: heldFaceEntries(idbName), tabs: heldFaceTabs(idbName), index: k.index,
    ...(k.floors !== null ? { floors: k.floors.map((f) => ({ nexus: f.nexus, manifest: f.manifest })) } : {}),
    ...(k.server?.worn?.() !== undefined ? { worn: k.server.worn!()! } : {}),
  });
  /** Hold the roots the keeper just read or wrote, and tell every door where the floor pins moved. */
  const holdRoots = (idbName: string, k: StoreKeeper, roots: AdmittedRoots | null): void => {
    if (roots === null) return;
    const was = JSON.stringify(k.floors);
    k.floors = roots.floors;
    if (JSON.stringify(k.floors) !== was) { const mirror = mirrorOf(idbName, k); for (const door of k.doors) door.postMessage({ t: "mirror", mirror } satisfies KeeperToVessel); }
  };

  const storeFor = (idbName: string): Promise<StoreKeeper> => {
    const standing = stores.get(idbName);
    if (standing) return standing;
    const made = (async (): Promise<StoreKeeper> => {
      const keeper: StoreKeeper = { server: null as unknown as KeeperServer, life: null, served: { image: null, floor: null }, floors: null, index: 0, doors: new Set() };
      const holder = await browserKeeperHolder(idbName, { life: () => keeper.life });
      // THE FACE LAST WORN ON THIS DEVICE (`browser-worn-home.ts`): read once here, beside the face index it checks against; the
      // ordinal serves only while the index still names the same face there.
      let wornKept = await readBrowserWornRecord(idbName).catch(() => null);
      let entries = await readFaceIndexEntries(idbName);
      const server = serveKeeper({
        holder, acts: keptFaceActs, derives: [],
        wornHome: {
          read: () => (wornKept !== null && entries[wornKept.ordinal]?.group === wornKept.group ? wornKept.ordinal : undefined),
          write: async (ordinal) => {
            const group = entries[ordinal]?.group;
            if (group === undefined) return;
            wornKept = { ordinal, group };
            queueMicrotask(() => { const mirror = mirrorOf(idbName, keeper); for (const door of keeper.doors) door.postMessage({ t: "mirror", mirror } satisfies KeeperToVessel); });
            await writeBrowserWornRecord(idbName, wornKept).catch((e: unknown) => console.warn(`[keeper] the worn face did not rest: ${e instanceof Error ? e.message : String(e)}`));
          },
        },
        gate: {
          admit: async (offer) => {
            // THE ROOTS GATE FIRST: only a bundle and a floor this place admits get a session (`browser-keeper-admit.ts`).
            const o = offer as { readonly image?: unknown; readonly floor?: unknown } | null;
            const gated = await gateRoots(idbName, { image: typeof o?.image === "string" ? o.image : null, floor: typeof o?.floor === "string" ? o.floor : null });
            holdRoots(idbName, keeper, gated.roots);
            if (!gated.ok) return { ok: false, reading: gated.reading, why: gated.why };
            const index = await readFaceIndexEntries(idbName);
            const parsed = litFacesOf([...Array(index.length + 1).keys()]);
            return parsed.ok ? { ok: true, scope: { faces: parsed.faces, coldReads: [] } } : { ok: false, reading: parsed.refusal, why: parsed.message };
          },
        },
        onLog: (line) => console.log(`[keeper] ${line}`),
      });
      (keeper as { server: KeeperServer }).server = server;
      const push = (): void => { const mirror = mirrorOf(idbName, keeper); for (const door of keeper.doors) door.postMessage({ t: "mirror", mirror } satisfies KeeperToVessel); };
      onBrowserCustodyUnlock(idbName, push);
      onBrowserCustodyLock(idbName, push);
      onFaceSeat(idbName, push);
      onFaceIndex(idbName, (next) => { entries = next; keeper.index++; push(); });
      return keeper;
    })();
    stores.set(idbName, made);
    made.catch(() => { if (stores.get(idbName) === made) stores.delete(idbName); });
    return made;
  };

  const serve = (port: KeeperActPort, report: KeeperDoorReport = { image: null, floor: null }): void => {
    let opened: { readonly idbName: string; readonly keeper: Promise<StoreKeeper> } | null = null;
    reports.set(port, report);
    port.addEventListener("message", (event: MessageEvent) => {
      const msg = event.data as VesselToKeeper | null;
      if (!msg || typeof msg !== "object") return;
      if (msg.t === "open") {
        if (opened) return;
        const keeper = storeFor(msg.idbName);
        opened = { idbName: msg.idbName, keeper };
        // THE NEWEST VESSEL NAMES THE LIFE: one vessel worker owns the store at a time, and the page builds a new one only after
        // the last one went, so the life an open names holds the store now.
        // A VESSEL'S OPEN lets go every route another vessel's tickets named over the same store.
        for (const [ticket, held] of routes) if (held.store === msg.idbName && held.door !== port) routes.delete(ticket);
        for (const [pass, held] of passes) if (held.store === msg.idbName && held.door !== port) passes.delete(pass);
        void keeper.then((k) => { k.life = msg.life; k.served = report; k.doors.add(port); port.postMessage({ t: "mirror", mirror: mirrorOf(msg.idbName, k) } satisfies KeeperToVessel); },
          (err: unknown) => { port.postMessage({ t: "unopened", err: refusalOf(err) } satisfies KeeperToVessel); });
        return;
      }
      if (!opened) return;
      const { idbName, keeper } = opened;
      if (msg.t === "dial") {
        const channelPort = event.ports[0];
        if (channelPort) void keeper.then((k) => k.server.accept(reportingRoots(keeperPortChannel(channelPort as unknown as KeeperPort), report)));
        return;
      }
      if (msg.t === "drop") {
        const held = routes.get(msg.ticket);
        if (held?.door === port) routes.delete(msg.ticket);
        return;
      }
      if (msg.t === "route") {
        const ceremony = event.ports[0] as MessagePort | undefined;
        void keeper.then(async (k) => {
          try {
            if (!ceremony) throw new PulamaRefused("pulama-frame-malformed", "a route names its ceremony's port");
            if (!opts.readRoute) { ceremony.close(); throw new PulamaRefused("needs-the-human", "this keeper reads no ceremony"); }
            const credential = await opts.readRoute(msg.ask, ceremony);
            let v: KeeperRoute | null = null;
            if (credential !== null) {
              const ticket = ticketOf();
              routes.set(ticket, { store: idbName, door: port, credential, painted: await paintedOf(msg.ask) });
              v = { kind: credential.kind, store: idbName, ticket };
            }
            port.postMessage({ t: "done", id: msg.id, ok: true, v, mirror: mirrorOf(idbName, k) } satisfies KeeperToVessel);
          } catch (err) {
            port.postMessage({ t: "done", id: msg.id, ok: false, err: refusalOf(err), mirror: mirrorOf(idbName, k) } satisfies KeeperToVessel);
          }
        });
        return;
      }
      if (msg.t === "act" && Object.hasOwn(HAND_ACTS, msg.name)) {
        const run = HAND_ACTS[msg.name]!;
        void keeper.then(async (k) => {
          try {
            const v = await run(idbName, port, msg.args, k);
            port.postMessage({ t: "done", id: msg.id, ok: true, v, mirror: mirrorOf(idbName, k) } satisfies KeeperToVessel);
          } catch (err) {
            port.postMessage({ t: "done", id: msg.id, ok: false, err: refusalOf(err), mirror: mirrorOf(idbName, k) } satisfies KeeperToVessel);
          }
        });
        return;
      }
      if (msg.t === "act") {
        const run = Object.hasOwn(ACTS, msg.name) ? ACTS[msg.name]! : null;
        void keeper.then(async (k) => {
          try {
            if (!run) throw Object.assign(new Error(`the keeper holds no act named ${JSON.stringify(msg.name)}`), { name: "PulamaRefused", reading: "needs-the-human" });
            const v = await run(idbName, openTickets(idbName, msg.args) as readonly unknown[]);
            port.postMessage({ t: "done", id: msg.id, ok: true, v: v === undefined ? null : v, mirror: mirrorOf(idbName, k) } satisfies KeeperToVessel);
          } catch (err) {
            port.postMessage({ t: "done", id: msg.id, ok: false, err: refusalOf(err), mirror: mirrorOf(idbName, k) } satisfies KeeperToVessel);
          }
        });
      }
    });
    port.start?.();
  };

  const hand = async (verb: KeeperHandVerb, args: KeeperHandArgs = {}): Promise<unknown> => {
    const named = args.store ?? (stores.size === 1 ? [...stores.keys()][0]! : null);
    if (named === null) throw new PulamaRefused("pulama-frame-malformed", stores.size === 0 ? "this keeper holds no store yet: a vessel opens one" : `this keeper holds ${stores.size} stores; the hand names one (store=…)`);
    const made = stores.get(named);
    if (!made) throw new PulamaRefused("pulama-frame-malformed", `this keeper holds no store named ${named}`);
    const k = await made;
    if (verb === "status") {
      const lit = new Set(heldFaceEntries(named).map(([, custodyId]) => custodyId));
      const index = await readFaceIndexEntries(named);
      const status: KeeperHandStatus = {
        place: browserCustodyUnlocked(named),
        faces: index.flatMap((e, face) => (e ? [{ face, custodyId: e.custodyId, lit: lit.has(e.custodyId) }] : [])),
        closing: k.server.closing(),
        sessions: k.server.sessions(),
        ...(browserCustodyUnlocked(named) ? { roots: await readAdmittedRoots(named) } : {}),
      };
      return status;
    }
    if (verb === "lock") {
      if (!args.faces || args.faces.length === 0) { await k.server.lock(); return { reading: "locked", place: true }; }
      const answers = [];
      for (const face of args.faces) answers.push(await k.server.closeFace(face, args.force === true ? { force: true } : undefined));
      return answers;
    }
    if (verb === "unadmit") {
      // AN ENDING READS AND WRITES UNDER THE PLACE TREE, so the person unlocked it at the glass first. It names the floor pin it
      // ends by its Nexus, or a build by its image. An ADMISSION asks the passphrase, so this door holds none (`bundle.admit`, `floor.take`).
      if (!browserCustodyUnlocked(named)) throw new PulamaRefused("pulama-locked", "the place rests locked: unlock it, then end an admission");
      if (args.nexus !== undefined) {
        if (!isFloorNexus(args.nexus)) throw new PulamaRefused("pulama-frame-malformed", "a floor pin's Nexus reads as its AID (nexus=nexus-<hex>), or null for the anon floor");
        const roots = await unadmitFloor(named, args.nexus);
        holdRoots(named, k, roots);
        return { reading: "unadmitted", nexus: args.nexus, admitted: roots };
      }
      if (!isImageDigest(args.image)) throw new PulamaRefused("pulama-frame-malformed", "unadmit names the image it ends (image=<sha256>) or the floor pin (nexus=…)");
      const roots = await unadmitImage(named, args.image);
      holdRoots(named, k, roots);
      return { reading: "unadmitted", image: args.image, admitted: roots };
    }
    throw new PulamaRefused("needs-the-human", `the keeper's hand holds no verb ${JSON.stringify(verb)}`);
  };

  return { serve, stores: () => [...stores.keys()], hand };
}

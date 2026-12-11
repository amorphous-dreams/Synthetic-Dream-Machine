/**
 * `lares found` — bootstrap a new Lararium node.
 *
 * Thin shim over `runInit` from @lararium/node. Idempotent; pass force=true to
 * re-seed when the social bootstrap already lives on disk (<root>/hearth/vessel — see larBootstrapPath).
 *
 * A FOUNDING RUNS WITH NO VESSEL STANDING. It holds the store for its act (`ownedStore`), so a vessel standing
 * on the same store refuses it by name, before any key mints and before any byte of the store moves.
 *
 * The human route is read on a TTY (passphrase and/or paper pin); with no TTY the founding refuses by name.
 *
 * Flags:
 *   force=true          Re-seed even when bootstrap artifact exists.
 *   root=DIR       (or root=DIR) Isolate storage + genesis under DIR (overrides LAR_ROOT env).
 *   storage=DIR    Explicit override for Automerge NodeFS storage directory.
 *   genesis=DIR    Explicit override for genesis/ directory (else LAR_GENESIS, else <root>/genesis).
 *   hearth=true         THE STABLE FOUNDING ACT: the place, persona zero, its one-seat PRIVATE seed charter (the seat's
 *                    own key, its cold next key printed on a card and read back), and the face that binds the
 *                    charter's Nexus AID. Needs name='<label>' (persona zero's private label); chair='<label>'
 *                    names the chair privately.
 *   faces=P1,P2     (with hearth=true) THE FACES BESIDE PERSONA ZERO, by pet-name: each founds in this same act at the next
 *                    ordinal (h1, h2, …) under the one route this founding read, each face tree its own wrapped key.
 *   face=N name=P   A FACE AFTER THE FOUNDING, on a founded hearth with no vessel standing: the route reads ONCE (it opens the
 *                    vessel's tree, so a person stands here) and seals face N's own tree and ward under that same route, then
 *                    the face founds whole (its root, group and planes) and, under a pūlama, the keeper lights it and admits the
 *                    image for it by that one route. `persona new N name=P` then names and pours it on the standing vessel.
 *   restore=FILE   (with hearth=true) A RESTORE AS PERSONA ZERO: the act lands the face a backup bundle carries as
 *                    persona zero, at a fresh seed charter and a fresh chair, instead of minting a fresh root. The
 *                    bundle's own route reads on a terminal; name= may stay off (the bundle's pet-name lands).
 *
 * EVERY FACE'S ROOT SPLITS AT ITS FOUNDING (operator ruling 2026-12-11), by default and with no option: persona zero, each face
 * `faces=` names, and a later `face=N` split 2-of-3 {device, recorded-code, escrow-carrier} inside the one route. The two off-device
 * shares print to the person here (the recorded code to keep, the escrow carrier to relay) before the device share seals into the
 * identity home. A face whose split stands splits nothing again.
 *
 * ONE ROUTE, EVERY STEP (operator ruling 2026-12-09). The route reads ONCE and seals the vessel's tree, persona zero's and each
 * face `faces=` names; each tree keeps its own wrapped key, salt and slot ids, so the pūlama's `rekey` moves one alone. Under a
 * pūlama the shim runs this verb INSIDE the keeper's container, on the person's terminal: no vessel stands and none holds the
 * route. There the route reads as a passphrase alone, and once the founding lands it rides ONE `light` frame (`admit: true`) to
 * the keeper's hand door (`LAR_PULAMA_HAND`): the keeper opens the vessel key and every face, and admits the image the shim
 * reported. Then `lares up` stands the vessel over the lit keeper; no second prompt waits.
 *
 * TWO ROADS, ONE VERB. Bare, it founds a PLACE with no face (a herm's rite, or a vessel about to join a face by
 * `lares fleet join`); `hearth=true` runs the Stable founding act. A face founds at a hearth alone: `persona new 0` on
 * a place with no seed charter refuses by name.
 */

import { readFileSync } from "node:fs";
import { OccupiedStoreRefusal, assertStoreUnoccupied } from "@lararium/mesh/sealed-writer";
import { openBundleKey, readFaceBundle } from "@lararium/mesh/face-bundle";
import { seatFingerprint } from "@lararium/mesh/nexus-seal-seed";
import { type Credential, type SlotSpec } from "@lararium/mesh/keyslot-door";
import { nativeKdf } from "@lararium/mesh/node";
import {
  runInit, runFoundHearth, ownedStore, StoreHeld, CustodyFoundingRefused, FsCustodyIo, custodyTreeStands,
  HearthFoundingRefused, NameTooLong, occupantCarriers, sSlotsPath, readOwnHand, handRefusalOf, type HandReading,
  makeCustodyHolder, seatCustodyWhenNeeded, UNLOCK_ATTEMPTS_PER_BOOT, type CustodyHolder, armRecoveryAtFounding, wardCredential,
  runFoundTheFace, writeFaceLabel, larHouseRoot, askPulamaHand, pulamaHandPath, listFaceOrdinals, petnameWornElsewhere, petnameCollisionWhy,
} from "@lararium/node";
import { attemptWarning } from "@lararium/mesh/attempt-budget";
import { VESSEL_IMAGE_ENV } from "../surface-env.js";
import { larDataDir, larGenesisDir, larIdentityDir, larSealHome } from "../env.js";
import { CredentialTtyRefusal, gatherCredentials, gatherFoundingRoute } from "../custody-prompt.js";
import { gatherWard } from "../ward-door.js";
import { restoreLines, type RestoreLanded } from "../vault-restore.js";
import type { ParsedArgs } from "../parse-args.js";
import { emit } from "../render.js";
import { noteFoundingRoute, seatNewFaceRoute } from "../face-route-prompt.js";

/**
 * The founding route: the human route (a passphrase or paper pin) the custody binds at birth.
 *
 * A founding seals custody from birth, so `runInit` REQUIRES a route. This is the one seam that gathers it: by
 * default a TTY prompt (`gatherFoundingRoute`), which refuses by name with no TTY and names the container recipe.
 * A test installs its own (`tests/support/found-route.ts`); no flag and no env var carries a credential. The seam is
 * asked ONLY when no slot tree stands: a standing custody needs no new route.
 */
export type FoundingRoute = (opts?: { readonly passphraseOnly?: string }) => Promise<readonly SlotSpec[]>;
let gatherRoute: FoundingRoute = gatherFoundingRoute;
export function setFoundingRoute(gather: FoundingRoute): void { gatherRoute = gather; }

/**
 * The bundle's route, for a restore as persona zero: the passphrase or paper sheet the bundle got sealed under, read
 * on a TTY by default. A test installs its own; no flag and no env var carries it.
 */
export type BundleRoute = () => Promise<readonly Credential[]>;
let gatherBundle: BundleRoute = () => gatherCredentials("lares found hearth=true restore=true", { kind: "bundle" });
export function setFoundingBundleRoute(gather: BundleRoute): void { gatherBundle = gather; }

/**
 * THE HAND BEHIND A RE-SEED. `force=true` over a standing custody tree re-seeds the bootstrap and asks no route (a standing tree
 * needs none), so nothing in the act itself proves a person. This seam reads the process running it through the house hand
 * gate (`readOwnHand`): a harness mark in its environment or a harness on its parent chain refuses `hand-act-only`, a chain
 * that nothing reads refuses `hand-unattested` (an unread chain never reads as a person; the shim and the host bridge hand the
 * seat mark into the vessel by name). A test installs its own reading (`tests/support/found-route.ts`).
 */
export type FoundingHand = () => HandReading;
let readHandOfFounding: FoundingHand = () => readOwnHand({ proveRoute: false });
export function setFoundingHand(read: FoundingHand): void { readHandOfFounding = read; }

/**
 * THE RESUME FORK. A founding that stopped after its custody sealed (a bare `found` before `hearth=true`, a card read-back
 * that refused) leaves a tree only its key opens, and the key opens only inside the vessel's own image: the founding
 * one-shot (`LARES_VESSEL_IMAGE`) asks the operator's route on its terminal and finishes. A LAR_ROOT host house opens no
 * vessel key in a client process, so it refuses by name. A test installs its own route; no flag and no env var carries one.
 */
let gatherResume: BundleRoute = () => gatherCredentials("lares found", { kind: "vessel" });
export function setFoundingResumeRoute(gather: BundleRoute): void { gatherResume = gather; }

/**
 * A stopped founding over a host house: the vessel key never opens in a client process. `lateFace` names the face a `face=N` act
 * would have founded: that act stopped nothing, so its advice names the roads a face takes, never the hearth's `reset`.
 */
export class FoundingResumeRefused extends Error {
  override readonly name = "FoundingResumeRefused";
  constructor(message: string, readonly lateFace: number | null = null) { super(message); }
}

/**
 * Open the standing tree for this founding one-shot, by the operator's route, up to the holder's bound. It runs at the first
 * sealed record the founding touches, so an idempotent re-run (the bootstrap stands, nothing to finish) asks nobody anything.
 */
/** The route a resumed founding opened its tree by, kept for the keeper's one light; null where the founding asked none. */
let resumedRoute: readonly Credential[] | null = null;
async function openStoppedFounding(holder: CustodyHolder, lateFace: number | null = null): Promise<void> {
  if ((process.env[VESSEL_IMAGE_ENV] ?? "").trim() === "") {
    throw lateFace === null
      ? new FoundingResumeRefused(`a founding stopped after custody sealed at ${holder.homes.identity}, and only the vessel's own image opens its key.`)
      : new FoundingResumeRefused(`face h${lateFace} founds after the founding only inside the vessel's own image, which alone opens the key sealed at ${holder.homes.identity}. Nothing landed on disk.`, lateFace);
  }
  for (;;) {
    const route = await gatherResume();
    const u = await holder.unlock(route);
    if (u.reading === "opens" || u.reading === "already-unlocked") {
      await holder.unlockFaces(route);
      resumedRoute = route;
      // THE PROVED ROUTE FOUNDS THE REST: each face this resumed founding still founds seals under the route that just opened the
      // vessel's tree (the founding's one route), so no second prompt asks and no face splits off under another answer.
      const slots = routeSlotsOf(route);
      if (slots.length > 0) noteFoundingRoute(slots);
      return;
    }
    if (u.reading !== "no-slot-opens" || u.attemptsLeft <= 0) throw new FoundingResumeRefused(`the standing custody did not open (${u.reading}).`);
    console.error(`  ${attemptWarning(u.attemptsLeft, "offline-run",UNLOCK_ATTEMPTS_PER_BOOT)}`);
  }
}

/**
 * The founding route a proved credential set stands for: one single-pin slot per passphrase. A paper sheet the hand typed back
 * carries no confirmed pin, so it seats no slot here, and a face founded after it asks its own route on the terminal.
 */
export function routeSlotsOf(route: readonly Credential[]): SlotSpec[] {
  return route.flatMap((c) => (c.kind === "passphrase" ? [{ t: 1, pins: [{ kind: "passphrase" as const, passphrase: c.passphrase }] }] : []));
}

/** The refusals a founding names on one line each, with their advice; every other error keeps its own voice. */
function foundingRefusal(err: unknown): { name: string; advice: string } | null {
  if (err instanceof CredentialTtyRefusal) return { name: "CredentialTtyRefusal", advice: "" };
  if (err instanceof FoundingResumeRefused && err.lateFace !== null) {
    return { name: "FoundingResumeRefused", advice: `a LAR_ROOT host house founds its faces in the founding act itself (\`found hearth=true name=<label> faces=<pet>,…\`); a container house founds face h${err.lateFace} through \`tools/lares-container.sh persona new ${err.lateFace} name=<pet>\`.` };
  }
  if (err instanceof FoundingResumeRefused) {
    return { name: "FoundingResumeRefused", advice: "a container house finishes it through `tools/lares-container.sh found`; a LAR_ROOT host house clears its hearth (`reset`: rm -rf \"$LAR_ROOT/hearth\"), then founds again." };
  }
  if (err instanceof CustodyFoundingRefused) {
    return { name: "CustodyFoundingRefused", advice: "a founding seals custody from birth and binds a human route; none was gathered." };
  }
  if (err instanceof StoreHeld) {
    return { name: "StoreHeld", advice: "a founding runs with no vessel standing — stop the standing vessel, then found." };
  }
  if (err instanceof OccupiedStoreRefusal) {
    return { name: "OccupiedStoreRefusal", advice: "nothing was written and no route was asked. This store holds carriers no slot tree commits to; found into an empty root (LAR_ROOT)." };
  }
  if (err instanceof HearthFoundingRefused) {
    return { name: "HearthFoundingRefused", advice: err.restoreRefusal ? "a restore refuses before its commit entry; one that stopped after it completes when the same founding runs again with the same bundle." : "" };
  }
  // The card printer loads at the act, so its refusal reads by name here.
  if (err instanceof Error && err.name === "CardReadBackRefused") {
    return { name: "CardReadBackRefused", advice: "the seed charter waits on its card's read-back; nothing of the charter or the face was written." };
  }
  if (err instanceof NameTooLong) {
    return { name: "NameTooLong", advice: "the store path is too deep for a Unix socket name (about 108 bytes); found under a shorter LAR_ROOT." };
  }
  return null;
}

/**
 * THE ONE FOUNDING ROAD after `found hearth=true` (faces=…), in order (lar:///ha.ka.ba/lararium/mesh/founding-runbook#/found, the
 * reorg's §5 step 8 and refound-disk.sh's NEXT carry the same words). The founding read the one route and, under a pūlama, lit
 * the keeper by it; every step here asks no route, so an AI peer may walk each one. Each runs as a host `lares` line, which the
 * host hands to `tools/lares-container.sh` with the same argv. `up` stands the vessel over the lit keeper and mounts face 0, the
 * lowest face it holds lit, so face 0 holds the mount for the mints; a realm's wiki stands only once face 0 mints it, and
 * face 0's realm leaves pour at its next mount, which each `persona new` makes when it wears face 0 again.
 */
export const FOUNDING_ROAD: readonly string[] = [
  "lares up",
  "lares persona new <N> name=<pet>",
  "lares wear 0 pour=true",
  "lares vessel census",
];

/** Why a founding inside the keeper binds a passphrase alone: the keeper's light takes the same route, and it reads a passphrase. */
const KEEPER_PASSPHRASE_ONLY = "a founding inside the pūlama binds a passphrase alone, since the keeper's light takes that same route; bind a paper sheet afterwards with the pūlama's rekey or `lares vault bind`";

/**
 * THE NAMES READ BEFORE ANYTHING MINTS: each pet-name this act gives (persona zero's, each `faces=` face's, a late face's) refuses
 * by name where another face of this hearth already wears its folder (`petnameWornElsewhere`), so no two faces join one disk
 * root. It reads the label shelf and the floor index alone, before any route is asked and before any byte moves.
 */
function refuseWornPetnames(named: ReadonlyArray<{ readonly petname: string; readonly handleIndex: number }>): void {
  const standing = new Set(listFaceOrdinals());
  if (standing.size === 0) return;
  let root: string;
  try { root = larHouseRoot(); } catch { return; }
  for (const n of named) {
    const worn = petnameWornElsewhere(n.petname, n.handleIndex, standing, root);
    if (worn.length > 0) throw new HearthFoundingRefused(petnameCollisionWhy(n.petname, n.handleIndex, worn, root));
  }
}

/** The late face `face=N` names (N > 0, with `name=`), or null where the act names none; `faces=` and `hearth=true` ride apart. */
function lateFaceOf(args: ParsedArgs): { readonly handleIndex: number; readonly petname: string } | null {
  const raw = args.options["face"];
  if (raw === undefined) return null;
  if (args.flags["hearth"] === true || args.options["faces"] !== undefined) throw new HearthFoundingRefused("face= founds one face after the founding, so it rides neither `hearth=true` nor `faces=`. Nothing landed on disk.");
  const n = Number(raw);
  if (!/^[0-9]+$/.test(String(raw)) || !Number.isSafeInteger(n) || n < 1) throw new HearthFoundingRefused("face= names a face after persona zero by its whole ordinal (1, 2, …); persona zero founds with `hearth=true`. Nothing landed on disk.");
  const petname = typeof args.options["name"] === "string" ? args.options["name"].trim() : "";
  if (petname.length === 0) throw new HearthFoundingRefused(`face=${n} needs the face's private label: name='<pet>'. Nothing landed on disk.`);
  return { handleIndex: n, petname };
}

/** The pet-names `faces=` names, in ordinal order from h1; a blank, a repeat or persona zero's own name refuses. */
function facesOf(args: ParsedArgs): readonly string[] {
  const raw = args.options["faces"];
  if (raw === undefined) return [];
  if (args.flags["hearth"] !== true) throw new HearthFoundingRefused("faces= names the faces beside persona zero, so it rides `hearth=true` alone. Nothing landed on disk.");
  const names = String(raw).split(",").map((n) => n.trim());
  const zero = typeof args.options["name"] === "string" ? args.options["name"].trim() : "";
  if (names.some((n) => n.length === 0)) throw new HearthFoundingRefused("faces= lists pet-names split by commas, none blank. Nothing landed on disk.");
  if (new Set([zero, ...names]).size !== names.length + 1) throw new HearthFoundingRefused("faces= names each face once, apart from persona zero's name=. Nothing landed on disk.");
  return names;
}

export async function cmdFound(args: ParsedArgs): Promise<number> {
  seatNewFaceRoute();
  // ONLY an explicit root= sets LAR_ROOT (never a default — that would defeat the ~/.lares uplift).
  if (args.options["root"]) process.env["LAR_ROOT"] = args.options["root"];
  // storage (runtime) → <root>/hearth/vessel (larDataDir); genesis (the baked seed) stays corpus-relative.
  const storageDir = args.options["storage"] ?? larDataDir();
  const genesisDir = args.options["genesis"] ?? larGenesisDir();   // genesis= → LAR_GENESIS → <root>/genesis
  // THE KEEPER'S HAND DOOR, where this founding runs inside the pūlama's container; null outside one.
  const keeper = pulamaHandPath();
  resumedRoute = null;
  try {
    const faces = facesOf(args);
    const late = lateFaceOf(args);

    const zeroName = typeof args.options["name"] === "string" ? args.options["name"].trim() : "";
    refuseWornPetnames(late !== null ? [late] : [
      ...(args.flags["hearth"] === true && zeroName.length > 0 ? [{ petname: zeroName, handleIndex: 0 }] : []),
      ...faces.map((petname, i) => ({ petname, handleIndex: i + 1 })),
    ]);
    const homes = { identity: larIdentityDir(), storage: storageDir, seal: larSealHome() };
    const io = new FsCustodyIo(homes);
    // A standing tree needs no new route and no census; otherwise the store's shape is read FIRST, the route second.
    let slots: readonly SlotSpec[] = [];
    const stands = await custodyTreeStands(io, homes);
    if (late !== null) {
      if (!stands) throw new HearthFoundingRefused(`face=${late.handleIndex} founds a face on a founded hearth, and no custody stands here: found it first (\`found hearth=true name='<label>'\`). Nothing landed on disk.`);
      seatCustodyWhenNeeded(() => makeCustodyHolder({ io, homes }), (holder) => openStoppedFounding(holder, late.handleIndex));
      const code = await foundLateFace(args, { storageDir, genesisDir, ...late });
      if (code !== 0 || keeper === null) return code;
      return await lightTheKeeper(args, keeper, []);
    }
    const hand = stands && args.flags["force"] === true ? readHandOfFounding() : null;
    if (hand !== null && "refusal" in hand) {
      // At the root or through the shim: the same gate, the same sentence.
      const refused = handRefusalOf(hand.refusal, { act: "`force=true` over a founded hearth (it re-seeds the bootstrap and asks no route)", reads: "branch", line: "lares found force=true" });
      console.error(`[lares found] refused: ${refused.message} The act writes nothing.`);
      return 1;
    }
    // `force=true` re-seeds over a sealed tree and opens nothing: its sealed records refuse `CustodyLocked` as before.
    if (stands && args.flags["force"] !== true) seatCustodyWhenNeeded(() => makeCustodyHolder({ io, homes }), openStoppedFounding);
    if (!stands) {
      // THE STORE'S SHAPE, READ BEFORE ANY ROUTE GETS ASKED: the sealed writer's own founding check, as a read. A
      // store that holds a carrier and no tree refuses `OccupiedStoreRefusal` here, before the operator types anything;
      // the founding itself runs the same check again under its custody claim.
      await assertStoreUnoccupied({ io, treePath: sSlotsPath(homes.identity), carriers: occupantCarriers(homes) });
      slots = await gatherRoute(keeper !== null ? { passphraseOnly: KEEPER_PASSPHRASE_ONLY } : {});
      // THE ONE ROUTE seals every face this founding founds, each in a tree of its own.
      noteFoundingRoute(slots);
    }
    if (args.flags["hearth"] === true) {
      const code = await foundHearth(args, { storageDir, genesisDir, slots, faces });
      if (code !== 0 || keeper === null) return code;
      return await lightTheKeeper(args, keeper, slots);
    }
    const { readBack } = await import("../cold-card-readback.js");
    await ownedStore(storageDir, (repo) => runInit({
      repo, storageDir, genesisDir, custody: { slots },
      placeFoundingCard: { readBack: async (card, fingerprint, generation) => {
        await readBack(args, [{ chair: "place", seed: card.seed, digest: card.digest }], generation, fingerprint);
      } },
      ...(args.flags["force"] ? { force: true } : {}),
    }));
  } catch (err) {
    const refusal = foundingRefusal(err);
    if (refusal === null) throw err;
    console.error(`[lares found] refused: ${refusal.name}: ${(err as Error).message}`);
    if (refusal.advice) console.error(`  ${refusal.advice}`);
    return 1;
  } finally {
    noteFoundingRoute(null);
  }
  return 0;
}

/**
 * A FACE AFTER THE FOUNDING founds whole in this process, which holds the store (no vessel stands): the first sealed record it touches
 * opens the vessel's tree by the person's route, read ONCE (`openStoppedFounding`), and that proved route seals face N's own tree
 * and ward, each its own wrapped key, so the pūlama's `rekey N` moves it alone. Its label lands as an aid where the config home
 * takes a write (a keeper's container binds it read-only, so `persona new N name=` names it on the standing vessel).
 */
/** The founding's one route as the credentials an act under it presents: its passphrases, else the route a resumed founding opened by. */
function routeCredentials(slots: readonly SlotSpec[]): Credential[] {
  const credentials: Credential[] = slots.flatMap((sl) => sl.pins.flatMap((p) => (p.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: p.passphrase }] : [])));
  if (credentials.length === 0) credentials.push(...(resumedRoute ?? []).filter((c) => c.kind === "passphrase"));
  return credentials;
}

/** What a face's founding left of its root split: `armed` (this act split the root), `standing` (a split stood already). */
export type RootSplitReading = "armed" | "standing";

/**
 * THE ROOT SPLIT RIDES EVERY FOUNDING (operator ruling 2026-12-11; a route prompt survives only at found, pulama light and pulama
 * rekey). Inside the founding's own store act, once face `handleIndex` stands: its persona root splits 2-of-3 under the route this founding
 * read, so nothing asks again. THE PERSON HOLDS BOTH OFF-DEVICE SHARES BEFORE THE DEVICE SHARE RESTS: they print here first, and a
 * run that stops between the two leaves no device share, so the same founding splits afresh.
 */
async function splitRootAtFounding(storageDir: string, handleIndex: number, slots: readonly SlotSpec[], json: boolean): Promise<RootSplitReading> {
  // The shares reach the person on the terminal either way; under json=true they ride stderr, so stdout carries the answer alone.
  const show = (line: string): void => { if (json) console.error(line); else console.log(line); };
  // The route this founding read; where it carries no passphrase (a paper route alone), the split asks the face's ward here, at the
  // founding's own terminal, the one seat where a route prompt stands.
  const credentials = routeCredentials(slots);
  const ward = credentials.length > 0 ? wardCredential(credentials) : await gatherWard(`lares found (face h${handleIndex}'s root split reads its root)`, handleIndex);
  const armed = await armRecoveryAtFounding(storageDir, handleIndex, ({ recordedCode, escrowCarrier }) => {
    show(`[lares found] 2-of-3 memory split for h${handleIndex} — write both carriers down NOW; the device share seals next.`);
    show("  SHARES ARE KEYS: any two of the three rebuild this persona's root.");
    show("  Keep both carriers yourself, apart from this device and apart from each other. Handing one to another person makes that person plus this device able to rebuild the root.");
    show(`  recorded-code   ${recordedCode}   (yours to keep)`);
    show(`  escrow-carrier  ${escrowCarrier}   (relay it to its keeper)`);
  }, ward);
  return armed.minted ? "armed" : "standing";
}

async function foundLateFace(args: ParsedArgs, at: { storageDir: string; genesisDir: string; handleIndex: number; petname: string }): Promise<number> {
  let rootSplit: RootSplitReading = "standing";
  const face = await ownedStore(at.storageDir, async (repo) => {
    const founded = await runFoundTheFace({ repo, genesisDir: at.genesisDir, handleIndex: at.handleIndex });
    rootSplit = await splitRootAtFounding(at.storageDir, at.handleIndex, [], args.flags["json"] === true);
    return founded;
  });
  const labelled = face.faceRelation !== null && writeFaceLabel({ relation: face.faceRelation, petname: at.petname, handleIndex: at.handleIndex }, larHouseRoot());
  emit(args, {
    ok: true,
    data: { face: { handleIndex: at.handleIndex, petname: at.petname, created: !face.alreadyStood, labelled, rootSplit }, road: [`lares persona new ${at.handleIndex} name=${at.petname}`] },
    human: () => {
      console.log(`[lares found face=${at.handleIndex}] face h${at.handleIndex} "${at.petname}" ${face.alreadyStood ? "stood from an earlier run" : "stands founded"}: sealed under the route this act read once, in a tree and a ward of its own`);
      console.log(`  next:         \`lares persona new ${at.handleIndex} name=${at.petname}\` names and pours it on the standing vessel; no route gets asked there`);
    },
  });
  return 0;
}

/**
 * THE KEEPER LIGHTS BY THE FOUNDING'S OWN ROUTE: one `light` frame with `admit: true` to the hand door this founding ran beside, so
 * the keeper opens the vessel key and every face the route seals, and admits the image the shim reported. The route rides that
 * one frame and nothing else; this process drops it as the act returns. A keeper that did not light names its reading, and the
 * founding stands either way: `lares pulama light` lights it on a terminal (its route once) where it stayed dark.
 */
async function lightTheKeeper(args: ParsedArgs, hand: string, slots: readonly SlotSpec[]): Promise<number> {
  const credentials = routeCredentials(slots);
  const say = (line: string): void => { if (args.flags["json"] !== true) console.log(line); };
  if (credentials.length === 0) {
    say("  the keeper:   this run read no route (the custody stood already), so the keeper stays as it stood; `lares pulama light` lights it on a terminal");
    return 0;
  }
  const answer = await askPulamaHand(hand, { op: "light", credentials, admit: true });
  const lit = answer["reading"] === "opens" || answer["reading"] === "already-unlocked";
  const admit = typeof answer["admit"] === "string" ? answer["admit"] : null;
  const faces = Array.isArray(answer["faceReadings"]) ? (answer["faceReadings"] as unknown[]) : [];
  if (args.flags["json"] === true) {
    process.stdout.write(`${JSON.stringify({ ok: lit, data: { keeper: { reading: answer["reading"], faces: faces.length, admit } } })}\n`);
  } else if (lit) {
    say(`  the keeper:   lit by this same route; ${faces.filter((r) => r === "opens" || r === "already-unlocked").length} of ${faces.length} face(s) open there; the image ${admit === "admitted" || admit === "already-admitted" ? "stands admitted" : `stands unadmitted (${String(admit)})`}`);
    say("  next:         `lares up` stands the vessel over the lit keeper; no route gets asked again");
  } else {
    console.error(`[lares found] the founding stands, and the keeper did not light (${String(answer["reading"])}): \`lares pulama light\` lights it on a terminal`);
  }
  return lit ? 0 : 1;
}

/**
 * THE STABLE FOUNDING ACT at the terminal. The custody route was gathered above (one prompt); the act runs under the
 * store's one holder, and the card prints and reads back on this terminal before the charter moves (on a staged
 * test root the read-back stands in, and the JSON answer then carries the card's code).
 */
async function foundHearth(args: ParsedArgs, at: { storageDir: string; genesisDir: string; slots: readonly SlotSpec[]; faces: readonly string[] }): Promise<number> {
  const name = typeof args.options["name"] === "string" ? args.options["name"].trim() : "";
  const restoreFile = typeof args.options["restore"] === "string" ? args.options["restore"] : undefined;
  if (name.length === 0 && restoreFile === undefined) throw new HearthFoundingRefused("persona zero needs a private label: name='<label>'. Nothing landed on disk.");
  const restore = restoreFile === undefined ? undefined : await openRestoreBundle(restoreFile);
  const chair = typeof args.options["chair"] === "string" ? args.options["chair"].trim() : "";
  // The card's terminal read-back rides the one cold-card printer. It loads here, at the act, so a founding's
  // module graph (which a test's setup file loads before the test's own mocks) stays as light as the bare road's.
  const { readBack } = await import("../cold-card-readback.js");
  let printed: Array<Record<string, string>> = [];
  let founded: Awaited<ReturnType<typeof runFoundHearth>>;
  /** Each face `faces=` named, as it stood once this act settled. */
  const beside: Array<{ readonly handleIndex: number; readonly petname: string; readonly created: boolean; readonly rootSplit: RootSplitReading }> = [];
  let rootSplit: RootSplitReading = "standing";
  try {
    founded = await ownedStore(at.storageDir, async (repo) => { const zero = await runFoundHearth({
      repo, storageDir: at.storageDir, genesisDir: at.genesisDir, custody: { slots: at.slots },
      ...(args.flags["force"] ? { force: true } : {}),
      name, ...(chair ? { chair } : {}), ...(restore ? { restore } : {}),
      placeFoundingCard: { readBack: async (card, fingerprint, generation) => {
        if (args.flags["json"] !== true) process.stdout.write(`2 cold-key cards print next: first PLACE (this hearth's own card), then the chair ${chair || "you named"}.\n`
          + "Write each card's three code lines on paper before you type them back; the card backs up that chair's next key, and nothing keeps it for you.\n"
          + "The confirm words let two people check they hold the same card; never type them here.\n");
        await readBack(args, [{ chair: "place", seed: card.seed, digest: card.digest }], generation, fingerprint);
      } },
      readBack: async (cards, fingerprint) => { printed = await readBack(args, cards, 1, fingerprint); },
    });
    // PERSONA ZERO'S ROOT SPLITS inside this same store act, under the route it already read.
    rootSplit = await splitRootAtFounding(at.storageDir, 0, at.slots, args.flags["json"] === true);
    // THE FACES BESIDE PERSONA ZERO found in this same act, h1 onward, each under the route this founding read (its own tree, its
    // own key). A face that stood from an earlier run stands as it stood; its label (relation -> pet-name) lands as an aid.
    for (const [i, petname] of at.faces.entries()) {
      const face = await runFoundTheFace({ repo, genesisDir: at.genesisDir, handleIndex: i + 1 });
      if (face.faceRelation !== null) { try { writeFaceLabel({ relation: face.faceRelation, petname, handleIndex: i + 1 }, larHouseRoot()); } catch { /* an aid, never a gate */ } }
      beside.push({ handleIndex: i + 1, petname, created: !face.alreadyStood, rootSplit: await splitRootAtFounding(at.storageDir, i + 1, at.slots, args.flags["json"] === true) });
    }
    return zero; });
  } finally { restore?.bundleKey.fill(0); }
  const restored: RestoreLanded | null = founded.restored === null ? null : { ok: true, kind: "restore", via: "direct", ...founded.restored };
  emit(args, {
    ok: true,
    data: {
      nexusAid: founded.nexusAid, seatKey: founded.seatKey, seatFingerprint: founded.seatKey ? seatFingerprint(founded.seatKey) : null,
      nextDigest: founded.nextDigest, charterSeated: founded.charterSeated, posture: "private", cards: printed,
      personaGroupId: founded.face.personaGroupId, faceStood: founded.face.alreadyStood, rootSplit,
      // A FOUNDING RUNS WITH NO VESSEL, so it pours nothing itself: face zero's leaves pour at its first wear, and the settled
      // wear reads that pour's own outcome (`lares wear 0 pour=true`), answering non-zero where it did not land whole.
      // A FRESH HOUSE READS ITS CANON OFF ITS OWN FLOOR (floor-design §1): the vessel cuts the checkout's canon at each boot, so a
      // carrier binds its newest params at the first `up` with no lay, and the live canon documents hold only later edits.
      pour: { poured: false, at: "first-wear", reads: "lares wear 0 pour=true" },
      faces: beside,
      road: FOUNDING_ROAD,
      ...(restored ? { restored } : {}),
    },
    human: () => {
      console.log(`[lares found hearth=true] the hearth stands: ${founded.nexusAid}`);
      console.log(`  seed charter  one seat, threshold one, PRIVATE${founded.charterSeated ? "" : " (it stood from an earlier run)"}`);
      if (founded.seatKey) console.log(`  seat          ${seatFingerprint(founded.seatKey)}  (its key rests sealed here; its next key rests on the card alone)`);
      if (restored) {
        console.log("  persona zero  the restored face; its edge binds this hearth, and its fresh chair holds the seat");
        for (const line of restoreLines(restored)) console.log(`  ${line}`);
        return;
      }
      console.log(`  persona zero  "${name}"${founded.face.alreadyStood ? " (it stood from an earlier run)" : ""}; its edge binds this hearth`);
      console.log(`  root split    ${rootSplit === "armed" ? "2-of-3 armed: the device share sealed into the identity home" : "its device share stood already; no second split ran"}`);
      for (const f of beside) console.log(`  face h${f.handleIndex}       "${f.petname}"${f.created ? "" : " (it stood from an earlier run)"}; sealed under this same route, in a tree of its own`);
      console.log("  stand it:     `lares up` stands the vessel: under a pūlama it composes over the keeper this founding lit and asks no route, else it unlocks on this terminal; face 0 mounts, and its pool pours: the disk declares each realm and each wiki leaf, so a leaf whose wiki stands nowhere yet mints at that pour (no `wiki init` by hand)");
      console.log("  its canon:    the vessel cuts the checkout's canon into its floor at each boot, so every carrier binds at the first `up` with no lay; live edits rest above it");
      console.log("  its realms:   each `realms/<pet>/wikis/<slug>/` leaf names its realm by its folder and mints its wiki at face 0's pour; every face of the one human seats in each by default, and `config/share.tid` carries only the entries that narrow it");
      console.log("  its faces:    `lares persona new <N> name=<pet>` names and pours each face (one this founding sealed asks no route), then wears face 0 again, and that mount pours face 0's realm leaves; inside the pūlama, whose container reads config read-only and writes the founding's face labels nowhere, it names face 0 too");
      console.log(`  its pour:     \`lares wear 0 pour=true\` reads face 0's pour (faces/${name}/ and its realms' wiki leaves) and exits non-zero where a leaf did not land; then \`lares vessel census\``);
    },
  });
  return 0;
}

/**
 * Open the bundle a restore as persona zero names, in this process: read the file, open its slot tree under the
 * bundle's own route, and hand the body still sealed, beside the bundle key, to the founding act. Refuses by name
 * before any byte of the founding moves. The caller zero-fills the key.
 */
async function openRestoreBundle(file: string): Promise<{ readonly sealedBody: Uint8Array; readonly bundleKey: Uint8Array }> {
  let bytes: Uint8Array;
  try { bytes = new Uint8Array(readFileSync(file)); }
  catch (err) { throw new HearthFoundingRefused(`bundle-unreadable: no bundle reads at ${file} (${(err as NodeJS.ErrnoException).code ?? "unreadable"}). Nothing landed on disk.`); }
  const read = readFaceBundle(bytes);
  if (read.reading !== "readable") throw new HearthFoundingRefused(`bundle-malformed: ${file} reads as no backup bundle (${read.why}). Nothing landed on disk.`);
  const opened = await openBundleKey(read.tree, await gatherBundle(), nativeKdf);
  if (opened.reading !== "opens") throw new HearthFoundingRefused(`no-slot-opens: no route of the bundle opens under what the hand presented${opened.notes.length ? ` (${opened.notes.join("; ")})` : ""}. Nothing landed on disk.`);
  return { sealedBody: read.sealedBody, bundleKey: opened.bundleKey };
}

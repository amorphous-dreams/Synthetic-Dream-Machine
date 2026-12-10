/**
 * `lares vessel found` — bootstrap a new Lararium node.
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
 *   restore=FILE   (with hearth=true) A RESTORE AS PERSONA ZERO: the act lands the face a backup bundle carries as
 *                    persona zero, at a fresh seed charter and a fresh chair, instead of minting a fresh root. The
 *                    bundle's own route reads on a terminal; name= may stay off (the bundle's pet-name lands).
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
  makeCustodyHolder, seatCustodyWhenNeeded, UNLOCK_ATTEMPTS_PER_BOOT, type CustodyHolder,
} from "@lararium/node";
import { attemptWarning } from "@lararium/mesh/attempt-budget";
import { VESSEL_IMAGE_ENV } from "../surface-env.js";
import { larDataDir, larGenesisDir, larIdentityDir, larSealHome } from "../env.js";
import { CredentialTtyRefusal, gatherCredentials, gatherFoundingRoute } from "../custody-prompt.js";
import { restoreLines, type RestoreLanded } from "../vault-restore.js";
import type { ParsedArgs } from "../parse-args.js";
import { emit } from "../render.js";
import { noteFoundingNodeRoute, seatNewFaceRoute } from "../face-route-prompt.js";

/**
 * The founding route: the human route (a passphrase or paper pin) the custody binds at birth.
 *
 * A founding seals custody from birth, so `runInit` REQUIRES a route. This is the one seam that gathers it: by
 * default a TTY prompt (`gatherFoundingRoute`), which refuses by name with no TTY and names the container recipe.
 * A test installs its own (`tests/support/found-route.ts`); no flag and no env var carries a credential. The seam is
 * asked ONLY when no slot tree stands: a standing custody needs no new route.
 */
export type FoundingRoute = () => Promise<readonly SlotSpec[]>;
let gatherRoute: FoundingRoute = gatherFoundingRoute;
export function setFoundingRoute(gather: FoundingRoute): void { gatherRoute = gather; }

/**
 * The bundle's route, for a restore as persona zero: the passphrase or paper sheet the bundle got sealed under, read
 * on a TTY by default. A test installs its own; no flag and no env var carries it.
 */
export type BundleRoute = () => Promise<readonly Credential[]>;
let gatherBundle: BundleRoute = () => gatherCredentials("lares vessel found hearth=true restore=true", { kind: "bundle" });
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
let gatherResume: BundleRoute = () => gatherCredentials("lares vessel found", { kind: "vessel" });
export function setFoundingResumeRoute(gather: BundleRoute): void { gatherResume = gather; }

/** A stopped founding over a host house: the vessel key never opens in a client process. */
export class FoundingResumeRefused extends Error {
  override readonly name = "FoundingResumeRefused";
}

/**
 * Open the standing tree for this founding one-shot, by the operator's route, up to the holder's bound. It runs at the first
 * sealed row the founding touches, so an idempotent re-run (the bootstrap stands, nothing to finish) asks nobody anything.
 */
async function openStoppedFounding(holder: CustodyHolder): Promise<void> {
  if ((process.env[VESSEL_IMAGE_ENV] ?? "").trim() === "") {
    throw new FoundingResumeRefused(`a founding stopped after custody sealed at ${holder.homes.identity}, and only the vessel's own image opens its key.`);
  }
  for (;;) {
    const route = await gatherResume();
    const u = await holder.unlock(route);
    if (u.reading === "opens" || u.reading === "already-unlocked") { await holder.unlockFaces(route); return; }
    if (u.reading !== "no-slot-opens" || u.attemptsLeft <= 0) throw new FoundingResumeRefused(`the standing custody did not open (${u.reading}).`);
    console.error(`  ${attemptWarning(u.attemptsLeft, "offline-run",UNLOCK_ATTEMPTS_PER_BOOT)}`);
  }
}

/** The refusals a founding names on one line each, with their advice; every other error keeps its own voice. */
function foundingRefusal(err: unknown): { name: string; advice: string } | null {
  if (err instanceof CredentialTtyRefusal) return { name: "CredentialTtyRefusal", advice: "" };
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
    return { name: "HearthFoundingRefused", advice: err.restoreRefusal ? "a restore refuses before its commit row; one that stopped after it completes when the same founding runs again with the same bundle." : "" };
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
 * THE ONE FOUNDING ROAD after `found hearth=true`, in order (lar:///ha.ka.ba/lararium/mesh/founding-runbook#/found, the reorg's
 * §5 step 8 and refound-disk.sh's NEXT carry the same words). Each step runs as a host `lares` line, which the host hands to
 * `tools/lares-container.sh` with the same argv. `up` unlocks on the terminal and mounts face 0, the lowest face the route
 * opens, so face 0 holds the mount for the lay and the mints; a realm's wiki stands only once face 0 mints it, and face 0's
 * realm leaves pour at its next mount, which each `persona new` makes when it wears face 0 again.
 */
export const FOUNDING_ROAD: readonly string[] = [
  "lares up",
  "lares vessel lay canon=true",
  "lares wiki init <slug>",
  "lares persona new <N> name=<pet>",
  "lares wear 0 pour=true",
  "lares vessel census",
];

export async function cmdFound(args: ParsedArgs): Promise<number> {
  seatNewFaceRoute();
  // ONLY an explicit root= sets LAR_ROOT (never a default — that would defeat the ~/.lares uplift).
  if (args.options["root"]) process.env["LAR_ROOT"] = args.options["root"];
  // storage (runtime) → <root>/hearth/vessel (larDataDir); genesis (the baked seed) stays corpus-relative.
  const storageDir = args.options["storage"] ?? larDataDir();
  const genesisDir = args.options["genesis"] ?? larGenesisDir();   // genesis= → LAR_GENESIS → <root>/genesis
  try {
    const homes = { identity: larIdentityDir(), storage: storageDir, seal: larSealHome() };
    const io = new FsCustodyIo(homes);
    // A standing tree needs no new route and no census; otherwise the store's shape is read FIRST, the route second.
    let slots: readonly SlotSpec[] = [];
    const stands = await custodyTreeStands(io, homes);
    const hand = stands && args.flags["force"] === true ? readHandOfFounding() : null;
    if (hand !== null && "refusal" in hand) {
      // Bare, through `lares vessel rite founding force=true`, or through the shim: the same gate, the same sentence.
      const refused = handRefusalOf(hand.refusal, { act: "`force=true` over a founded hearth (it re-seeds the bootstrap and asks no route)", reads: "branch", line: "lares vessel found force=true" });
      console.error(`[lares vessel found] refused: ${refused.message} The act writes nothing.`);
      return 1;
    }
    // `force=true` re-seeds over a sealed tree and opens nothing: its sealed rows refuse `CustodyLocked` as before.
    if (stands && args.flags["force"] !== true) seatCustodyWhenNeeded(() => makeCustodyHolder({ io, homes }), openStoppedFounding);
    if (!stands) {
      // THE STORE'S SHAPE, READ BEFORE ANY ROUTE GETS ASKED: the sealed writer's own founding check, as a read. A
      // store that holds a carrier and no tree refuses `OccupiedStoreRefusal` here, before the operator types anything;
      // the founding itself runs the same check again under its custody claim.
      await assertStoreUnoccupied({ io, treePath: sSlotsPath(homes.identity), carriers: occupantCarriers(homes) });
      slots = await gatherRoute();
      noteFoundingNodeRoute(slots);
    }
    if (args.flags["hearth"] === true) return await foundHearth(args, { storageDir, genesisDir, slots });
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
    console.error(`[lares vessel found] refused: ${refusal.name}: ${(err as Error).message}`);
    if (refusal.advice) console.error(`  ${refusal.advice}`);
    return 1;
  }
  return 0;
}

/**
 * THE STABLE FOUNDING ACT at the terminal. The custody route was gathered above (one prompt); the act runs under the
 * store's one holder, and the card prints and reads back on this terminal before the charter moves (on a staged
 * test root the read-back stands in, and the JSON answer then carries the card's code).
 */
async function foundHearth(args: ParsedArgs, at: { storageDir: string; genesisDir: string; slots: readonly SlotSpec[] }): Promise<number> {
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
  try {
    founded = await ownedStore(at.storageDir, (repo) => runFoundHearth({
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
    }));
  } finally { restore?.bundleKey.fill(0); }
  const restored: RestoreLanded | null = founded.restored === null ? null : { ok: true, kind: "restore", via: "direct", ...founded.restored };
  emit(args, {
    ok: true,
    data: {
      nexusAid: founded.nexusAid, seatKey: founded.seatKey, seatFingerprint: founded.seatKey ? seatFingerprint(founded.seatKey) : null,
      nextDigest: founded.nextDigest, charterSeated: founded.charterSeated, posture: "private", cards: printed,
      personaGroupId: founded.face.personaGroupId, faceStood: founded.face.alreadyStood,
      // A FOUNDING RUNS WITH NO VESSEL, so it pours nothing itself: face zero's leaves pour at its first wear, and the settled
      // wear reads that pour's own outcome (`lares wear 0 pour=true`), answering non-zero where it did not land whole.
      // A FRESH HOUSE SERVES ITS CANON OFF THE FLOOR SNAPSHOT (the last release cut; a develop bake carries it) until a lay writes
      // live canon, so a carrier that changed since that cut binds its new params only after the lay: the checkout's canon lays
      // once the vessel opens (`lares vessel lay canon=true`, the kūkulu's own lay), before the first wear reads its pour.
      canon: { laid: false, at: "after-unlock", reads: "lares vessel lay canon=true" },
      pour: { poured: false, at: "first-wear", reads: "lares wear 0 pour=true" },
      road: FOUNDING_ROAD,
      ...(restored ? { restored } : {}),
    },
    human: () => {
      console.log(`[lares vessel found hearth=true] the hearth stands: ${founded.nexusAid}`);
      console.log(`  seed charter  one seat, threshold one, PRIVATE${founded.charterSeated ? "" : " (it stood from an earlier run)"}`);
      if (founded.seatKey) console.log(`  seat          ${seatFingerprint(founded.seatKey)}  (its key rests sealed here; its next key rests on the card alone)`);
      if (restored) {
        console.log("  persona zero  the restored face; its edge binds this hearth, and its fresh chair holds the seat");
        for (const line of restoreLines(restored)) console.log(`  ${line}`);
        return;
      }
      console.log(`  persona zero  "${name}"${founded.face.alreadyStood ? " (it stood from an earlier run)" : ""}; its edge binds this hearth`);
      console.log("  stand it:     `lares up` stands the vessel and unlocks it on this terminal; face 0 mounts, and its pool pours (a realm leaf whose wiki stands nowhere yet reads unheld)");
      console.log("  its canon:    the floor snapshot (the last release cut) serves until a lay; once the vessel opens, `lares vessel lay canon=true` lays the checkout's canon (the long step), so a verb whose carrier changed since that cut binds");
      console.log("  its realms:   wearing face 0, `lares wiki init <slug>` mints each realm leaf's wiki, the realm taking its slug as its pet name");
      console.log("  its faces:    `lares persona new <N> name=<pet>` pours each new face, then wears face 0 again, and that mount pours face 0's realm leaves");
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

/**
 * runInit — Node adapter: one-time social-plane bootstrap for a new Lararium node.
 *
 * Node-specific shores (only these belong here):
 *   - the store's one holder (`repo`): the direct holder's for a founding (`ownedStore`), with no vessel
 *     standing; the standing vessel's own Repo, or the direct holder's, for a face
 *   - generateOrLoadVesselIdentity / loadVesselSigningSeed (disk keypair)
 *   - atomicWriteFileSync for the social bootstrap (<root>/hearth/vessel — see larBootstrapPath)
 *   - the composable genesis cap (daemonGenesisDir) for default directory resolution
 *
 * All ceremony logic lives in @lararium/keyhive (foundThePlace, foundTheFace,
 * runApplyAdmitPayload) and runs identically in browser + mobile vessels.
 *
 * THE TWO HALVES: `runInit` stands the PLACE alone — a vessel that carries and serves, holding no
 * human face. `runFoundTheFace` lands the persona half whenever an operator arrives to light it.
 *
 * Re-running stays idempotent: when the social bootstrap already lives
 * on disk, the function returns early without re-seeding.
 */

import { keepNodeVeilLift } from "../node-veil-lift.js";
import { wardCredentialOfRoute, type WardCredential } from "../ward-credential.js";
import { existsSync, mkdirSync } from "fs";
import type { Repo } from "@automerge/automerge-repo";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { personaMembershipEntries, readPersonaPlanes } from "@lararium/mesh/persona-planes";
import { personaScopedBagIds } from "@lararium/mesh/persona-scope";
import { seedDaemonDoc } from "@lararium/mesh/social-seed";
import { nexusIdentity, nexusScopeOrThrow } from "@lararium/mesh/nexus-identity";
import { nexusAidOf } from "@lararium/mesh/nexus-seal-seed";
import { mintFaceAnchor, raiseFaceFrontier } from "@lararium/mesh/face-anchor";
import { restFoundedFace } from "@lararium/mesh/founded-face-rest";
import { daemonGenesisDir, daemonCorpusRoot, loadLaresConfig } from "../lares-config.js";
import { repoRoot } from "@lararium/mesh/node";
import { atomicWriteFileSync } from "../fs-atomic.js";
import { genesisFoundingLine, genesisResolutionAt, genesisSeedPinned, pinGenesisSeed } from "../genesis-resolve.js";
import { larDataDir, larBootstrapPath, larHouseRoot, larSealHome, larIdentityDir } from "../vessel-paths.js";
import { writeFaceLabel } from "../face-labels.js";
import { folderHoldsBook } from "../folder-book.js";
import { FsCustodyIo } from "../custody-io.js";
import { assertFoundingRoute, custodyTreeStands, foundCustody } from "../custody-session.js";
import { hearthDialTiddlers, readHearthDialPin } from "../hearth-dial-pin.js";
import { hearthAid } from "../hearth-aid.js";
import { readNexusDoc, nexusCharterStands } from "../nexus-doc.js";
import { admittedJoineeIsland } from "../nexus-standing.js";
import type { CarriedAdmitPayload } from "@lararium/keyhive";
import { listPersonaRoots, makeNodePersonaPetnameStore } from "../node-vessel-identity.js";
import { renameOwnPersona } from "@lararium/mesh/persona-petname";
import { persistIdentityAnchors, loadIdentityAnchors, listAnchoredPersonas, requireAnchorsLand, type IdentityAnchors } from "../identity-anchors.js";
import { homesOf } from "@lararium/keyhive/repo-homes";
import { vesselPlace, type OwnedPlace } from "../owned-store.js";
import { faceStandingCustody, openedCustody, seatCustody, unlockedFaceOrdinals } from "../custody-seat.js";
import { personaGroupDigest } from "../persona-group-file.js";
import { hex } from "@lararium/mesh/crypto";
import { ensureFaceCustodyOfAsk, gatherFaceCard, settleFaceCustody, takeParkedFaceRoute } from "../face-route.js";
import { foundingVesselFaceTagDoor, settleFoundingVesselFaceTag } from "../vessel-face-tag-store.js";
import { landFaceAddressSecret } from "../fleet-join-custody.js";
import { foundingAskDigest, loadFaceAtomOfGroup, loadPendingFoundingSeed, foundingCheckpointNames, recoverFoundingGroup, recoverFoundingSeedFromGroup, standPendingFoundingSeed, keepAndRetireFoundingSeed, retirePendingFoundingSeed, sweepFoundingSeeds, type FoundingAtomAsk } from "../face-atom-store.js";
import { readFaceIndexSync } from "../face-index.js";
import { keepFaceAnchorOfGroup, loadFaceAnchorOfGroup } from "../face-anchor-store.js";
import { makeCustodyHolder } from "../custody-holder.js";
import {
  generateOrLoadVesselIdentity, vesselKeyStands,
  landPersonaRoot, loadPersonaGroupRootSeed, personaRootStands,
} from "../node-vessel-identity.js";
import type { AutomergeUrl } from "@automerge/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { SlotSpec } from "@lararium/mesh/keyslot-door";
import type { RandomProvider } from "@lararium/mesh/crypto";
import type { PlaceFoundingCard } from "@lararium/mesh/place-founding-card";
import { GENESIS_ENGINE_CID } from "../genesis-artifact.js";
import {
  foundThePlace, foundTheFace, runApplyAdmitPayload, 
  retireFaceCheckpoint, retireApplyCheckpoint, DEVICE_ADMIT_KIND,
} from "@lararium/keyhive";
import { encodeSocialBootstrap, readSocialBootstrap } from "../social-bootstrap.js";
import { openVesselSecretHome, openVesselSecretHomeIfNamed, standVesselSecretHome } from "../secret-home-store.js";
import type { RestoreCard } from "@lararium/keyhive/face-restore-read";

export interface InitOptions {
  readonly placeFoundingCard?: PlaceFoundingCard;
  readonly entropy?: RandomProvider;
  /** The direct holder's Repo (`ownedStore`) over this vessel's store — a founding runs with no vessel standing. */
  readonly repo:        Repo;
  /** The directory `repo` holds. Defaults to `larDataDir()`. */
  readonly storageDir?: string;
  readonly genesisDir?: string;
  readonly force?:      boolean;
  /** A device-admit payload the fleet-join door's landing read out of a verified answer: it skips the founding
   *  ceremony and joins this vessel, a place that stands (with `force`), to the face's PersonaGroup. A second
   *  OPERATOR joins by carriage contract-receive. */
  readonly admitPayload?: CarriedAdmitPayload;
  /** The face's key archive on this device, where the act that admits it already seated it in the circle (`face-rejoin`). */
  readonly archiveBytes?: Uint8Array;
  /**
   * The human route the founding binds. REQUIRED: a founding seals the slot tree and the custody root from birth,
   * and a vessel with no passphrase or paper route has no way back in, so a founding without one refuses by name.
   */
  readonly custody: { readonly slots: readonly SlotSpec[] };
}

export interface InitResult {
  readonly skipped:       boolean;
  readonly bootstrapPath: string;
  readonly storageDir:    string;
  readonly genesisDir:    string;
}

function defaultDirs(): { storageDir: string; genesisDir: string } {
  return {
    storageDir: larDataDir(),        // the vessel substrate → <root>/hearth/vessel
    // Baked seed rides the composable genesis cap (LAR_GENESIS → <root>/config/config.json →
    // repo-relative <corpus>/genesis). Checked-in by default; a no-config boot lands on the repo seed.
    genesisDir: daemonGenesisDir(),
  };
}

type PackedTiddler  = { title: string; text: string; kind: string };
type PackedTiddlers = Record<string, PackedTiddler>;


/** What a PLACE bootstrap carries: its sovereign island, and nothing of any person. */
function placeTiddlers(daemonUrl: string): PackedTiddlers {
  return {
    [DAEMON_BAG_ID]: { title: DAEMON_BAG_ID, text: daemonUrl, kind: "registry" },
  };
}

/**
 * A FACE'S REGISTER-MANY PLANE ENTRY — the four social planes, all named off the one tag this PersonaGroup's
 * doc id yields, plus the membership that names the group. The boot's `readPersonaPlanes` reads it to hold a
 * face in the family, and every face writes this one shape, the founding face among them: no bootstrap record
 * names one face over another, and the face's mount material rests in its own anchors (`readFaceMount`).
 * A vessel-wide plane would name one shelf where a multitude needs one per face.
 */
function facePlaneTiddlers(
  identitiesUrl: string, sessionsUrl: string, intentsUrl: string, personaUrl: string,
  personaGroupId: string,
): PackedTiddlers {
  const face = personaScopedBagIds(personaGroupId);
  return {
    [face.identities]: { title: face.identities, text: identitiesUrl, kind: "registry" },
    [face.sessions]:   { title: face.sessions,   text: sessionsUrl,   kind: "registry" },
    [face.intents]:    { title: face.intents,    text: intentsUrl,    kind: "registry" },
    // The PersonaGroup plane and the membership that names it — written through the same pair a vessel
    // standing in a SECOND compartment would add, so founding and admission lay down one shape. The boot
    // path reads the family back by derivation; nothing here holds an order or an index.
    ...Object.fromEntries(
      personaMembershipEntries({ personaGroupId: personaGroupId, url: personaUrl })
        .map((e) => [e.title, { title: e.title, text: e.text as string, kind: "registry" }]),
    ),
  };
}

/** Read the packed entries back out of a bootstrap already on disk, parsed once (`social-bootstrap`). */
function readPackedTiddlers(path: string): PackedTiddlers {
  return readSocialBootstrap(path);
}

/** The PersonaGroups whose plane entries stand in a packed bootstrap: every face this vessel holds, in one shape. */
function standingFaceGroups(packed: PackedTiddlers): string[] {
  return readPersonaPlanes(Object.entries(packed).map(([title, t]) => ({ title, text: t?.text ?? null }))).map((p) => p.personaGroupId);
}

/**
 * The founding's first mutations: the route and genesis gates, then custody, then the place's own key. Every act here
 * meets what already stands and keeps it, so a second call changes nothing.
 */
async function seatPlaceKey(opts: Omit<InitOptions, "repo">, storageDir: string, genesisDir: string) {
  // THE ROUTE IS CHECKED BEFORE THE FIRST MUTATION: a founding that binds no human route writes nothing. A tree
  // already standing needs no new route (the S key and its slots stay), so only a founding of custody demands one.
  const custodyHomes = { identity: larIdentityDir(), storage: storageDir, seal: larSealHome() };
  const custodyIo = new FsCustodyIo(custodyHomes);
  const custodyStands = await custodyTreeStands(custodyIo, custodyHomes);
  if (!custodyStands) assertFoundingRoute(opts.custody?.slots ?? []);

  mkdirSync(storageDir, { recursive: true });
  mkdirSync(genesisDir, { recursive: true });

  // ── THE PRECONDITION RUNS BEFORE THE FIRST MUTATION ──────────────────────────────────────────
  // A founding stands on the genesis engine, so an absent engine CID means no engine to boot
  // and no founding can complete. Checked LATER, this same refusal arrived after the vessel keypair
  // and the PersonaGroup root had already been minted — a tree carrying keys and no charter, which reads
  // like damage even though both mints load-or-create and a re-run heals them.
  //
  // A gate that fires after the act it guards teaches the operator to distrust a clean refusal.
  const engineCid = GENESIS_ENGINE_CID(genesisDir);
  const genesisUsed = genesisResolutionAt(genesisDir, { explicit: process.env["LAR_GENESIS"], configured: loadLaresConfig().resources?.genesis, corpusRoot: daemonCorpusRoot(), shippedRoot: repoRoot });
  if (engineCid) {
    console.log(`[lares found] ${genesisFoundingLine(genesisUsed)}`);
  }
  if (!engineCid) {
    throw new Error(
      "[lares found] cannot found: the genesis engine CID reads absent from " + genesisDir + " —\n" +
      "  the genesis seed carries it. In this repo: `pnpm --filter @lararium/node build:genesis`.\n" +
      "  Founding an ISOLATED root (LAR_ROOT)? Seed the tracked genesis into it first:\n" +
      "    (cd <repo> && git ls-files -z genesis/ | xargs -0 -I{} cp --parents \"{}\" \"$LAR_ROOT/\")",
    );
  }

  // ── CUSTODY SEALS FROM BIRTH, BEFORE THE FIRST IDENTITY FILE ─────────────────────────────────
  // The slot tree and the custody root land first, so a store that already holds a carrier refuses
  // (`OccupiedStoreRefusal`) with the identity home untouched. A tree already standing means a re-seed over a
  // sealed custody: the S key stays, and nothing here re-mints it.
  //
  // THE FOUNDING HOLDS THE KEY IT MINTED. Every identity record this act writes rests sealed under the vessel key,
  // so the founding seats a fresh holder over the key `foundCustody` hands back and asks nobody for it. Over a
  // tree that already stands, the caller's seat opens it (a human route on a terminal); with no seat, the first
  // sealed write below refuses `CustodyLocked` and nothing private lands.
  if (custodyStands) {
    // THE KEY COMES FIRST: this act seals records under the standing key, so it opens the seat before it mints or
    // writes anything. A vessel whose key stays shut refuses here, by name, with the identity home untouched.
    await openedCustody();
    console.log("[lares found] custody already sealed (s-slots.bin stands) — the S key and its slots stay as they are.");
    // A FRESH BOOTSTRAP NAMES NO FACE, AND `faceStands` READS ONLY THE BOOTSTRAP. So re-seeding over a vessel
    // whose persona roots stand drops it to the waking floor while every other reading still answers that the
    // face stands — `persona list` reads the ROSTER and keeps naming it. The root stays held (`persona new <i>`
    // loads it and writes the doc id back), so this says which of the two records the re-seed rewrote. The
    // roster rests sealed, so the reading waits for the key above; a custody founded in this very act holds no
    // roster yet and has nothing to say.
    const standingRoots = await listPersonaRoots();
    if (standingRoots.length > 0) {
      console.log(`[lares found] ${standingRoots.length} persona root(s) stand: ${standingRoots.join(", ")}`);
      console.log("  This bootstrap names none of them, so the vessel stands FACELESS at the waking floor.");
      console.log(`  Re-light each one (the root loads, it is not re-minted):  lares persona new ${standingRoots[0]} name='<label>'`);
    }
  } else {
    const founded = await foundCustody({ io: custodyIo, homes: custodyHomes, slots: opts.custody.slots });
    const holder = makeCustodyHolder({ io: custodyIo, homes: custodyHomes });
    await holder.adopt(founded.treeKey);
    founded.treeKey.fill(0);
    seatCustody(holder);
    console.log("[lares found] custody sealed from birth: s-slots.bin and the custody root.");
  }

  const operatorIdentity = await generateOrLoadVesselIdentity({ ...(opts.placeFoundingCard ? { placeFoundingCard: opts.placeFoundingCard } : {}), ...(opts.entropy ? { entropy: opts.entropy } : {}) });
  console.log(`[lares found] operator verifyingKey  ${operatorIdentity.verifyingKey.slice(0, 16)}…`);

  return { operatorIdentity, engineCid };
}

/**
 * The place a founding's opener stands. A vessel with no key yet seats custody and the key first, since the place's hive
 * opens under that key's seed; {@link runInit} then finds both standing.
 */
export async function foundingPlace(opts: Omit<InitOptions, "repo">): Promise<OwnedPlace> {
  const defaults = defaultDirs();
  if (!vesselKeyStands()) await seatPlaceKey(opts, opts.storageDir ?? defaults.storageDir, opts.genesisDir ?? defaults.genesisDir);
  return vesselPlace();
}

/**
 * The founding act, then the seed witness (`genesis-pin.json`). The seed witness moves ONLY when a founding succeeds
 * (`skipped: false`): a founding that refuses (custody locked, an occupied store) leaves the earlier seed witness
 * standing, so the store it left unchanged still boots against the seed it was founded on.
 */
export async function runInit(opts: InitOptions): Promise<InitResult> {
  const result = await runInitAct(opts);
  // A founding that stopped between its place and its seed witness takes the witness now: no charter stands, so no boot of a
  // founded hearth rests on another seed.
  if (!result.skipped || (!genesisSeedPinned(result.storageDir) && !nexusCharterStands(larSealHome()))) {
    pinGenesisSeed(result.storageDir, genesisResolutionAt(result.genesisDir, { explicit: process.env["LAR_GENESIS"], configured: loadLaresConfig().resources?.genesis, corpusRoot: daemonCorpusRoot(), shippedRoot: repoRoot }));
  }
  return result;
}

async function runInitAct(opts: InitOptions): Promise<InitResult> {
  const defaults   = defaultDirs();
  const storageDir = opts.storageDir ?? defaults.storageDir;
  const genesisDir = opts.genesisDir ?? defaults.genesisDir;
  const bootstrap  = larBootstrapPath();

  if (existsSync(bootstrap) && !opts.force && (!opts.admitPayload || compartmentStands(opts.admitPayload.personaGroupId))) {
    if (opts.admitPayload) {
      const atomSeed = await loadFaceAtomOfGroup(opts.admitPayload.personaGroupId);
      if (!atomSeed) throw new Error("this face holds no atom; re-found or re-admit it");
      // THE CHECKPOINT RESTS IN THE SECRET HOME (operator ruling A5): it retires there.
      await retireApplyCheckpoint((await openVesselSecretHome(opts.repo)).handle, atomSeed);
      await opts.repo.flush();
    }
    console.log(`[lares found] ${bootstrap} already exists — skipping.`);
    console.log("  Pass force=true or delete the file to re-seed.");
    return { skipped: true, bootstrapPath: bootstrap, storageDir, genesisDir };
  }

  const { operatorIdentity, engineCid } = await seatPlaceKey(opts, storageDir, genesisDir);

  const repo = opts.repo;

  if (opts.admitPayload !== undefined) {
    // ── Vessel-admission path = the UPGRADE event (a fresh vessel joins a PersonaGroup) ──
    // The joinee's vessel key (above) is the DELEGATE; the payload carries the pinned signer +
    // the root→joinee edge (the founder's PersonaGroup root signed it). The joinee writes that
    // binding into its OWN daemon doc and boots through its Binding Gate.
    const payload = opts.admitPayload;
    // The admit supplies the binding; the joinee's selected face atom supplies its own Keyhive card.
    if (payload.kind !== DEVICE_ADMIT_KIND) {
      throw new Error(`[lares fleet join land] the payload names the kind ${JSON.stringify(payload.kind)}: it lacks the device admit shape (${JSON.stringify(DEVICE_ADMIT_KIND)})`);
    }
    // The ceremony mints the selected face's card from its atom; the public place key remains an equality guard.
    // A FACE ALREADY STANDING HERE makes this admit land beside it: its anchors and plane entry join the family, and the place
    // and its dial records stay as they stand.
    const landsBeside = existsSync(bootstrap) && standingFaceGroups(readPackedTiddlers(bootstrap)).some((g) => g !== payload.personaGroupId);
    const anchored = landsBeside ? await listAnchoredPersonas() : [];
    const stoodIndex = landsBeside ? (await Promise.all(anchored.map(async (index) => ({ index, anchors: await loadIdentityAnchors(index) }))))
      .find(({ anchors }) => anchors?.personaGroupId === payload.personaGroupId)?.index : undefined;
    // A face's handle index IS its ordinal in the floor index: the joinee took it when its request founded the face's custody.
    const standingFace = await faceStandingCustody({ group: personaGroupDigest(payload.personaGroupId) });
    const handleIndex = standingFace?.ordinal ?? stoodIndex ?? (landsBeside ? Math.max(0, ...anchored) + 1 : 0);
    const admitSeed = await loadFaceAtomOfGroup(payload.personaGroupId);
    if (!admitSeed) throw new Error("this face holds no atom; re-found or re-admit it");
    // The admit's anchors land in the face it names, read before any record of the admit moves.
    requireAnchorsLand(payload.personaGroupId, handleIndex);
    if (stoodIndex !== undefined) {
      await retireApplyCheckpoint((await openVesselSecretHome(repo)).handle, admitSeed);
      await repo.flush();
      return { skipped: true, bootstrapPath: bootstrap, storageDir, genesisDir };
    }
    const priorDaemonUrl = existsSync(bootstrap) ? readPackedTiddlers(bootstrap)[DAEMON_BAG_ID]?.text : undefined;
    const admitDaemon = priorDaemonUrl
      ? await repo.find<LarDoc>(priorDaemonUrl as AutomergeUrl)
      : await seedDaemonDoc(repo);
    if (!priorDaemonUrl) {
      await repo.flush();
      atomicWriteFileSync(bootstrap, encodeSocialBootstrap(placeTiddlers(admitDaemon.url)));
    }
    // THE SECRET HOME STANDS BEFORE THE ADMISSION'S FIRST SECRET WRITE: the joinee's dyad, its group-secret seal and
    // its checkpoint rest in this vessel's own sealed home, enrolled on the holder's rest (custody stood above).
    const secret = await standVesselSecretHome(repo);
    const { identitiesUrl, sessionsUrl, intentsUrl, daemonUrl, personaUrl, deviceEdge } = await runApplyAdmitPayload({
      repo,
      atomSeed: admitSeed,
      daemonHandle: admitDaemon,
      secretHandle: secret.handle,
      payload,
      ...(opts.archiveBytes ? { archiveBytes: opts.archiveBytes } : {}),
      // THE ISLAND. An admit carries a SNAPSHOT of the founder's own RESOLVED NexusIdentity — `kind` +
      // `scope`, minted from the SAME `nexusIdentity` ruling the boot composes (device-admit.ts). A
      // `charter` kind re-enters as a genesis epoch (every charter holder derives the identical scope);
      // any other kind — `own`/`anchor`, and an absent kind — resolves through the anchor branch keyed
      // on the founder's own gate key. So a climbed founder's device seats where the founder itself
      // stands, and an un-climbed founder's device seats at the founder's own gate key. Seeding one island and reading another HALTS the Binding Gate
      // fail-closed at first boot, which reads as a broken vessel.
      nexusPubkey: admittedJoineeIsland({
        hearthGatePubKey:  payload.hearthGatePubKey,
        hearthIslandKind:  payload.hearthIslandKind,
        hearthIslandScope: payload.hearthIslandScope,
        ownVesselKey:      operatorIdentity.verifyingKey,
      }),
      lightHome: homesOf(repo).found,
    });
    await repo.flush();

    const priorAnchor = await loadFaceAnchorOfGroup(payload.personaGroupId);
    const admittedAnchor = mintFaceAnchor({
      personaGroup: payload.personaGroupId, personaKelPrefix: payload.personaKelPrefix,
      personaRootDid: deviceEdge.personaRootDid, edge: deviceEdge, leaseEpoch: Number(deviceEdge.boundEpoch),
    });
    await keepFaceAnchorOfGroup(priorAnchor
      ? raiseFaceFrontier(admittedAnchor, priorAnchor.frontier) : admittedAnchor);

    if (landsBeside) {
      await persistIdentityAnchors({
        personaGroupId: payload.personaGroupId,
        meshCabalDocIdHex: payload.meshCabalDocIdHex,
        signerDid: payload.signerDid,
        personaKelPrefix: payload.personaKelPrefix,
        deviceEdge,
        ...(payload.circle ? { circle: payload.circle } : {}),
      }, handleIndex);
      atomicWriteFileSync(bootstrap, encodeSocialBootstrap({
        ...readPackedTiddlers(bootstrap),
        ...facePlaneTiddlers(identitiesUrl, sessionsUrl, intentsUrl, personaUrl, payload.personaGroupId),
      }));
      await retireApplyCheckpoint(secret.handle, admitSeed);
      await repo.flush();
      return { skipped: false, bootstrapPath: bootstrap, storageDir, genesisDir };
    }

    // An admit lands a place AND a contracted face in one act — the contracting operator already signed
    // the edge, so nothing waits on a later ceremony here.
    // THE PIN NAMES THE DIAL: the hearth's sync url + gate key, and the document the admit named, land beside the
    // face's plane entry, so the boot dials the hearth by that pin (hearth-dial-pin.ts). A payload naming no dial pins none.
    // A joined vessel persists the SAME anchors from the admit payload — its identity home
    // now backstops the veiled Handle exactly as the founder's does.
    // THE ANCHORS LAND IN THE FACE THIS ADMIT NAMES (the handle its request founded), never a default: a faceless vessel
    // holding two pending joins lands each in its own face, whichever lands first.
    await persistIdentityAnchors({
      personaGroupId:          payload.personaGroupId,
      meshCabalDocIdHex:       payload.meshCabalDocIdHex,
      signerDid:               payload.signerDid,
      personaKelPrefix:        payload.personaKelPrefix,
      deviceEdge,
      ...(payload.circle ? { circle: payload.circle } : {}),
    }, handleIndex);
    atomicWriteFileSync(bootstrap, encodeSocialBootstrap({
      ...placeTiddlers(daemonUrl),
      ...facePlaneTiddlers(identitiesUrl, sessionsUrl, intentsUrl, personaUrl, payload.personaGroupId),
      ...(payload.hearthIslandKind === "charter" && payload.hearthIslandScope === hearthAid() ? {} : hearthDialTiddlers(payload.syncUrl, payload.hearthGatePubKey, {
        kind:  payload.hearthIslandKind,
        scope: payload.hearthIslandScope,
      }, payload.hearthGatePin, payload.islandDocUrl)),
    }));
    await retireApplyCheckpoint(secret.handle, admitSeed);
    await repo.flush();

    console.log(`[lares fleet join land] vessel ${operatorIdentity.verifyingKey.slice(0, 16)}… admitted`);
    console.log(`  persona plane ${personaUrl}${payload.personaUrl ? " (synced from founder)" : " (fresh local — payload carried none)"}`);
    console.log(`  PersonaGroup ${payload.personaGroupId.slice(0, 20)}…`);
    console.log(`  signer pin   ${payload.signerDid.slice(0, 20)}…`);
    console.log(`  hearth-name  ${payload.hearthTrueName.slice(0, 20)}…  (binding: device × hearthTrueName)`);
    console.log("[lares fleet join land] done — joined the PersonaGroup. Start with: lares vessel stand with-web=true");
    return { skipped: false, bootstrapPath: bootstrap, storageDir, genesisDir };
  }

  // ── PLACE-FOUNDING — a somewhere, standing on its own key alone ─────────────────────────────
  // Canon rules the halves apart (identity-classes#herm-establishment): a vessel "boots permissionlessly
  // on its own key… it asks no blessing to exist", and NO civic identity mints into it. So founding stands
  // the PLACE — the sovereign daemon island, the vessel's own Keyhive individual, and the blind-carriage
  // cabal seated on that individual — and stops there. The vessel now carries, serves the public shelf,
  // and holds every sovereign act closed: the waking floor, reached by founding rather than by falling.
  //
  // The FACE lands later, by an operator act: `lares persona new 0 name='<label>'` runs `runFoundTheFace`
  // below. A hearth whose operator stands right here types two commands instead of one, and a crossroads
  // never types the second at all.
  // THE PLACE MINTS NO SECRET HOME (operator ruling 2026-11-09): it mints with the FACE, where its founding or its
  // admission lands (`runFoundTheFace`, the fleet-join land above). The place writes nothing secret; a herm that never
  // lights a face holds none, and its custody record names none.
  const place = await foundThePlace({ repo });

  // THE FLUSH COMES FIRST, and the catalog pointer already carries the reason: a pointer written
  // after its referent is durable can be stale; one written BEFORE can be a LIE. Automerge saves ride
  // a throttle, so `foundThePlace` returning does not put the daemon doc on disk — and this bootstrap
  // is the only thing that names it. A process that stopped between the two would leave a pointer to
  // a doc no later boot can find, and the next vessel would read its own daemon as absent.
  await repo.flush();

  atomicWriteFileSync(bootstrap, encodeSocialBootstrap(placeTiddlers(place.daemonUrl)));
  // NO anchors land here. The veiled-Handle anchor set keys by handle-index and names a PERSONA's
  // planes — a place that holds no face holds no handle to anchor. `runFoundTheFace` writes the set.

  console.log(`[lares found] ${bootstrap} written`);
  console.log(`  daemon-doc    ${place.daemonUrl}`);
  console.log(`  engine        ${engineCid.slice(0, 20)}…  (the genesis engine this place boots)`);
  console.log("[lares found] the PLACE stands — carrying, serving the public shelf, faceless.");
  console.log("  stand it:      lares vessel stand");
  console.log("  light a face:  lares persona new 0 name='<label>'");

  return { skipped: false, bootstrapPath: bootstrap, storageDir, genesisDir };
}


// ---------------------------------------------------------------------------
// The face half — landed by an operator act, onto a place that already stands
// ---------------------------------------------------------------------------

export interface FoundFaceOptions {
  /**
   * A face founded again FROM ITS CARD ALONE: the restore landed the root already, so the founding takes the card's two other keys
   * and asks nobody. Absent, the founding grows the root and both keys from the person's card (`gatherFaceCard`).
   */
  readonly restoredBy?: RestoreCard;
  /** The face's ward route for this founding (seat-harness#/the-ward). Absent, the founding rides the route its face's custody was born under; a face that already stood names one here. */
  readonly ward?: WardCredential;
  /** The store's one holder: the standing vessel's own Repo, or the direct holder's (`ownedStore`). */
  readonly repo:        Repo;
  readonly genesisDir?: string;
  /** WHICH face to found: 0 (default) names the founding face, N>0 an added one (persona-policy Ruling 2/2b). Every
   *  index runs one road: it mints its own PersonaGroup + MeshCabal + four planes + persona-KEL inception + veil +
   *  `anchors-hN` (its mount entry), and writes its register-many bootstrap PLANE ENTRY. No index writes a singular
   *  pin, so a face founded beside another leaves that face's records byte-unchanged. */
  readonly handleIndex?: number;
  /**
   * THE FACE'S ADDRESS SECRET, where a restore carries it. Absent, the face takes its card's private name. Bytes land as the
   * face's own (the same bytes again change nothing; others refuse `names-another-key`). The caller owns the bytes.
   */
  readonly addressSecret?: Uint8Array;
  /** THE FACE'S PRIVATE PET-NAME, sealed in its own record once the face stands (a founding names each face so, persona zero's
   *  road in `runFoundHearth`): a door's `target=` then finds it by name. Absent, the face's sealed name stays as it stood. */
  readonly petname?: string;
  /** The name its person gives the face, which finds its place on the card (`faceForFounding`); this founding writes it nowhere. Absent, `petname` serves. */
  readonly called?: string;
  /** The name for the face's label where neither of the two above carries one: persona zero's, which its hearth's founding seals itself. */
  readonly label?: string;
}

/** Whether any face already stands on this place (its plane entry rests in the bootstrap) — a pure read that founds nothing. */
export function faceStands(): boolean {
  const bootstrap = larBootstrapPath();
  if (!existsSync(bootstrap)) return false;
  return standingFaceGroups(readPackedTiddlers(bootstrap)).length > 0;
}

/**
 * Whether the face of `personaGroupId` STANDS: its plane entry rests in the bootstrap, the last record its founding or admission
 * writes. Anchors with no entry mark a founding that stopped midway (`runFoundTheFace` completes it). Opens nothing sealed.
 */
export function compartmentStands(personaGroupId: string): boolean {
  const bootstrap = larBootstrapPath();
  if (!existsSync(bootstrap)) return false;
  return Boolean(readPackedTiddlers(bootstrap)[personaScopedBagIds(personaGroupId).identities]?.text);
}

export interface FoundFaceResult {
  readonly alreadyStood:         boolean;
  readonly personaGroupId: string;
  readonly personaKelPrefix:     string;
  readonly signerDid:            string;
  /**
   * The face's relation (F), the uuid its founding log pins on the `face` plane — what its label and its
   * mirror folders key on. A fresh founding names it, so the face names itself the moment it stands; an already-standing face
   * reads null here, and its caller reads the relation off the face's own log (`face-relation`).
   */
  readonly faceRelation:         string | null;
  /** Whether this founding wrote the face's label (`config/face-labels`). */
  readonly labelled:             boolean;
}

/**
 * Land a FACE onto a standing place — the operator act that turns a carrying vessel into a hearth (h0), or
 * adds a compartment to a hearth that already holds one (N>0, the Path-1 per-persona founding).
 *
 * It refuses on a place that has not been founded (nothing to land on). Idempotence is a SAFETY property,
 * not a convenience: re-founding an index that already stands would mint a fresh PersonaGroup and orphan
 * the first, forking the very continuity the persona-KEL pin exists to hold — so each index reads as a
 * no-op once it stands (its `anchors-hN` beside its plane entry).
 *
 * Every face, the founding face (h0) among them, mints its OWN individual (group, cabal, four planes, persona-KEL
 * inception, veil, `anchors-hN`) and writes its register-many bootstrap PLANE ENTRY; no face writes a singular pin,
 * so founding one leaves every other face byte-unchanged. Which face a boot lights reads from the selector.
 */
/**
 * Refuse a founding that would mint a NEW group at a handle the floor index already binds to another group, before any write: the
 * one founding that may stand there is the interrupted founding of that same group, which its checkpoint (opened under the group's
 * own seed) names. Refuses `anchors-face-mismatch`; a re-found takes a new handle.
 */
async function refuseFreshGroupAtHeldHandle(handleIndex: number, ask: FoundingAtomAsk, repo: Repo, anchoredResume: string | null): Promise<void> {
  const held = readFaceIndexSync(larIdentityDir()).faces[handleIndex];
  if (held === undefined || !("custodyId" in held) || held.group === null) return;
  // A FOUNDING STOPPED AFTER ITS ANCHORS LANDED resumes its own group: the handle's anchors name the bound group and this ask.
  if (anchoredResume !== null && personaGroupDigest(anchoredResume) === held.group) return;
  const home = await openVesselSecretHomeIfNamed(repo);
  const resume = await recoverFoundingGroup(ask, home?.handle.doc()?.tiddlers ?? {});
  if (resume !== null && personaGroupDigest(resume.group) === held.group) { resume.seed.fill(0); return; }
  resume?.seed.fill(0);
  throw new Error(`anchors-face-mismatch: face h${handleIndex} stands under another PersonaGroup, and this founding would mint a new one there; a re-found takes a new handle; nothing was written`);
}

/** The group of an interrupted founding of this ask that stopped after its anchors landed, or null. */
async function anchoredFoundingResume(ask: FoundingAtomAsk, prior: IdentityAnchors | null, repo: Repo): Promise<string | null> {
  if (prior === null || prior.foundingAskDigest !== foundingAskDigest(ask)) return null;
  const seed = await loadFaceAtomOfGroup(prior.personaGroupId);
  if (!seed) return null;
  try {
    const home = await openVesselSecretHomeIfNamed(repo);
    return await foundingCheckpointNames(ask, home?.handle.doc()?.tiddlers ?? {}, seed, prior.personaGroupId) ? prior.personaGroupId : null;
  } finally { seed.fill(0); }
}

const nameOnCard = (name: string | undefined): { readonly name?: string } => (name === undefined ? {} : { name });

export async function runFoundTheFace(opts: FoundFaceOptions): Promise<FoundFaceResult> {
  const founded = await foundTheFaceAt(opts), named = opts.label ?? opts.called ?? opts.petname ?? "";
  // A FACE WRITES ITS OWN LABEL as it stands, whoever founds it. An aid, never a gate; and it touches no other face's label.
  const labelled = named !== "" && founded.faceRelation !== null && writeFaceLabel({ relation: founded.faceRelation, petname: named, handleIndex: opts.handleIndex ?? 0 }, larHouseRoot());
  // THE NAME RIDES THE DOOR: the face's sealed pet-name lands on this node side, as persona zero's does, never from a caller's own write.
  if (opts.petname !== undefined) await renameOwnPersona(await makeNodePersonaPetnameStore(), opts.handleIndex ?? 0, opts.petname);
  return { ...founded, labelled };
}

async function foundTheFaceAt(opts: FoundFaceOptions): Promise<Omit<FoundFaceResult, "labelled">> {
  const defaults    = defaultDirs();
  const genesisDir  = opts.genesisDir ?? defaults.genesisDir;
  const handleIndex = opts.handleIndex ?? 0;
  const bootstrap   = larBootstrapPath();

  if (!existsSync(bootstrap)) {
    throw new Error("[lares persona new] no place stands here — run `lares found` first.");
  }
  const packed = readPackedTiddlers(bootstrap);

  // THE KEY COMES FIRST. This act mints a root and seals records under the vessel key, so it reads its own anchors
  // record before it mints anything: a vessel holding no key refuses here, by name, with nothing landed.
  const priorAnchors = await loadIdentityAnchors(handleIndex);

  // IDEMPOTENCE, PER INDEX: A FACE STANDS WHEN ITS PLANE ENTRY STANDS beside its anchors. The bootstrap entry lands last
  // (below), so anchors with no entry mark a founding that stopped midway: the act runs again and completes, re-deriving the
  // same veil. A fresh mint at a standing index would orphan the group already there.
  if (priorAnchors && packed[personaScopedBagIds(priorAnchors.personaGroupId).identities]?.text) {
    const atomSeed = await loadFaceAtomOfGroup(priorAnchors.personaGroupId);
    if (!atomSeed) throw new Error("this face holds no atom; re-found or re-admit it");
    if (opts.addressSecret) await landFaceAddressSecret(priorAnchors.personaGroupId, opts.addressSecret);
    const daemonUrl = packed[DAEMON_BAG_ID]?.text;
    if (!daemonUrl) throw new Error("[lares persona new] the bootstrap names no daemon doc");
    await retireFaceCheckpoint((await openVesselSecretHome(opts.repo)).handle, atomSeed);
    const hearthTrueName = hearthAid();
    if (hearthTrueName) await retirePendingFoundingSeed({ hearthTrueName, handleIndex });
    await opts.repo.flush();
    return { alreadyStood: true, personaGroupId: priorAnchors.personaGroupId, personaKelPrefix: "", signerDid: "", faceRelation: null };
  }
  // An added face rides BESIDE one that stands, at any place: the first face may have left the list, its place a tombstone.
  // The guard opens nothing: the floor index names each group, and anchors read only where a face already stands open, so an added
  // face lands beside one that rests locked (a restore opens no sibling). Every open face missing its plane entry reads as no founding.
  if (handleIndex > 0) {
    const beside = readFaceIndexSync(larIdentityDir()).faces.flatMap((face, at) => at !== handleIndex && "custodyId" in face && face.group !== null ? [at] : []);
    const open = new Set(await unlockedFaceOrdinals());
    const stands = async (at: number): Promise<boolean> => {
      const anchors = open.has(at) ? await loadIdentityAnchors(at) : null;
      return anchors === null || !!packed[personaScopedBagIds(anchors.personaGroupId).identities]?.text;
    };
    let found = false;
    for (const at of beside) if (await stands(at)) { found = true; break; }
    if (!found) throw new Error("[lares persona new] no founding face stands yet — found the hearth and its first face with `lares found hearth=true name='<label>'` first.");
  }

  const daemonUrl = packed[DAEMON_BAG_ID]?.text;
  if (!daemonUrl) {
    throw new Error("[lares persona new] the bootstrap names no daemon doc — this place did not finish founding.");
  }

  // THE HEARTH'S TRUE NAME IS ITS SEED CHARTER'S AID. A face binds (device × the hearth's own first Nexus), so an
  // edge minted at one of a human's hearths names that hearth and no other: the engine CID every hearth shares
  // would let it pass at all of them. A place with no seed charter holds no hearth for a face to bind to; the
  // Stable founding act (`lares found hearth=true`) seats the charter before it founds persona zero.
  if (!GENESIS_ENGINE_CID(genesisDir)) {
    throw new Error(`[lares persona new] the engine CID stands absent from ${genesisDir} — this place did not finish founding.`);
  }
  const hearthTrueName = hearthAid();
  if (!hearthTrueName) {
    throw new Error("[lares persona new] no seed charter stands here, so no hearth stands for a face to bind to — found the hearth with `lares found hearth=true name='<label>'`.");
  }

  const vesselIdentity = await generateOrLoadVesselIdentity();
  const repo           = opts.repo;
  const daemonHandle   = await repo.find<LarDoc>(daemonUrl as AutomergeUrl);

  // The persona ROOT for THIS face — the human's side. It only ever SIGNS; the per-vessel key stays the
  // Individual. Each compartment carries its OWN sovereign signing key at its handle-index; the founding
  // face seats at h0.
  // The pending record keeps an interrupted ask. A completed group's atom stays with that group; only an
  // authenticated checkpoint can recover a seed after the ask record moves into a group record.
  const foundingAsk: FoundingAtomAsk = {
    hearthTrueName, handleIndex,
  };
  // THE FACE'S CUSTODY STANDS BEFORE ITS ROOT: the root, like every private record of this face, rests under the face's own key,
  // at the ordinal that is its handle index. The face asks the route it binds (never the vessel's).
  // ONE PROMPT, ONE ACT: the route the face's custody was born under (or the one the caller carried) opens the face's ward for this
  // founding's root acts; nothing holds it once the founding settles.
  // A HANDLE ANOTHER GROUP HOLDS TAKES NO NEW GROUP, read before this founding touches anything (its custody, root, secret home,
  // ask record, plane documents, genesis or checkpoint): only the interrupted founding of that same group resumes there. A re-found
  // takes a handle of its own.
  // The founding this ask stopped after its anchors landed (their ask digest names this ask; no bootstrap entry commits it yet).
  // Its anchors name this ask, and its checkpoint (opened under that group's own seed) still stands: a completed founding retires
  // its checkpoint with its bootstrap entry, so an orphan whose entry left reads as no resume.
  const anchoredResume = await anchoredFoundingResume(foundingAsk, priorAnchors, repo);
  await refuseFreshGroupAtHeldHandle(handleIndex, foundingAsk, repo, anchoredResume);
  // THE CARD COMES BEFORE THE FACE'S CUSTODY AND ROOT: no card refuses `face-card-missing` with nothing of the face written.
  const card = opts.restoredBy === undefined ? await gatherFaceCard({ index: handleIndex, stands: await personaRootStands(handleIndex), ...nameOnCard(opts.called ?? opts.petname) }, opts.ward) : null;
  // THE SEED SWEEP RUNS PAST THE GUARD: a refused founding retires no pending record.
  await sweepFoundingSeeds();
  let born: WardCredential | null = null;
  await ensureFaceCustodyOfAsk(foundingAskDigest(foundingAsk), `h${handleIndex}`, handleIndex, (slots) => { born = wardCredentialOfRoute(slots); }, card?.mark);
  // A FACE WHOSE CUSTODY ALREADY STOOD (a reserved handle, or a founding that stopped and runs again) gathered no route, so the
  // route the CLI parked for this act seats the ward instead: a retry rides the road a fresh founding rides.
  if (born === null && opts.ward === undefined) {
    const parkedRoute = takeParkedFaceRoute();
    if (parkedRoute !== null) born = wardCredentialOfRoute(parkedRoute);
  }
  const ward = opts.ward ?? born ?? undefined;
  // THE ROOT GROWS FROM THE CARD. A root an earlier run landed off the same card stays; another card's root refuses, and nothing
  // lands over it.
  if (card) {
    try { await landPersonaRoot(handleIndex, { signingKey: hex(card.root.seed), verifyingKey: card.root.verifyingKey }, ward); }
    finally { card.root.seed.fill(0); }
  }
  const signerSeed = await loadPersonaGroupRootSeed(handleIndex, ward);
  // THE ROOT SEED LIVES FOR THIS ONE ACT: it zero-fills when the act settles, whatever it answered (seat-harness#/the-ward).
  try {
  // The ask's first record founds the face's own custody (never the vessel's route), keyed by this ask until its group exists;
  // an interrupted founding re-enters the face it already holds.
  const askDigest = foundingAskDigest(foundingAsk);
  // THE SECRET HOME STANDS BEFORE THE FACE'S FIRST SEAL, DYAD OR CAP EVENT, minted here with the face (or opened where an
  // interrupted founding already minted it) on this holder's rest (the direct holder's, or the standing vessel's), mapped
  // sealed before the Repo reads a byte of it. Its founding checkpoint rests there (A5), so an interrupted founding
  // recovers its seed from the home.
  const secret = await standVesselSecretHome(repo);
  const atomSeed = (anchoredResume !== null ? await loadFaceAtomOfGroup(anchoredResume) : null)
    ?? (await loadPendingFoundingSeed(foundingAsk))
    ?? await recoverFoundingSeedFromGroup(foundingAsk, secret.handle.doc()?.tiddlers ?? {})
    ?? await standPendingFoundingSeed(foundingAsk);
  const privateName = opts.addressSecret ? `0x${hex(opts.addressSecret)}` : card?.name ?? null;
  const pet = opts.petname ?? opts.called, bookPours = pet !== undefined && folderHoldsBook(larHouseRoot(), pet);
  if (bookPours) console.log(`[faces] ${pet}: its book of names waits in its folder, and opens as that folder pours`);
  const face = await foundTheFace({
    repo,
    ...(privateName === null ? {} : { privateName }), bookPours,
    daemonHandle,
    secretHandle: secret.handle,
    atomSeed,
    askDigest: foundingAskDigest(foundingAsk),
    placeVerifyingKey: vesselIdentity.verifyingKey,
    binding: { signerSeed, recoveryVerifyingKey: card ? card.recovery.verifyingKey : opts.restoredBy!.recovery, circleSeed: card ? card.circle.seed : opts.restoredBy!.circle },
    hearthTrueName,
    // The face's tag secret mints at random in its own record under the ask, and the settle below moves it onto the group's; the
    // founding's own route opens the ward for the ward key's pop.
    vesselTag: foundingVesselFaceTagDoor(askDigest, ward),
    lightHome: homesOf(repo).found,
    // THE ISLAND, resolved by the SAME mesh ruling the boot composes — the charter this vessel holds, then
    // the hearth it dials, then its own key as a private nexus of one. A face seated on one board while the
    // boot walks another cannot reach a head, and the Binding Gate HALTS.
    //
    // KIND-AWARE: this vessel may hold no charter of its own (it was ADMITTED, not founded on one) while
    // its hearth dial pin still carries a `charter` snapshot from admit time (hearth-dial-pin.ts). That
    // snapshot substitutes for `genesisEpochCid` ONLY when this vessel's own charter read is silent — an
    // `own`/`anchor` pin changes nothing here, since its scope already IS the gate key `anchorGateKey`
    // below carries.
    nexusPubkey: (() => {
      const hearthPin = readHearthDialPin(larBootstrapPath());
      return nexusScopeOrThrow(nexusIdentity({
        genesisEpochCid: nexusAidOf(readNexusDoc(larSealHome()))
                            ?? (hearthPin?.islandKind === "charter" ? hearthPin.islandScope ?? null : null),
        charterStands:   nexusCharterStands(larSealHome()),
        anchorGateKey:   hearthPin?.gatePubKey ?? null,
        ownVesselKey:    vesselIdentity.verifyingKey,
      }));
    })(),
  });
  // THE ANCHORS MUST LAND WHERE THIS FOUNDING NAMES THEM, read before the first record of the new group moves: a handle the floor
  // index binds to another group refuses here, whole, and never after the archive is written.
  requireAnchorsLand(face.personaGroupId, handleIndex);
  // Every face writes one shape: its register-many plane entry, merged beside the entries already standing.
  const faceEntry = facePlaneTiddlers(face.identitiesUrl, face.sessionsUrl, face.intentsUrl, face.personaUrl,
                                      face.personaGroupId);
  // THREE WRITES, ONE COMMIT POINT. The face's hive rested inside the ceremony, under its own key; the anchors and
  // their roster line follow; the bootstrap entry lands LAST and commits the face. Every "already stood" reading
  // above reads that entry, so a founding that stops anywhere before it runs again whole. An entry never stands
  // over a missing hive or missing anchors.
  //
  // WHAT AN UNCOMMITTED FOUNDING LEFT BELONGS TO NO FACE. Only the bootstrap entry written here makes a group a
  // face. The checkpoint and group record let the same ask re-enter with its seed, group, and cabal.
  // Another ask mints its own PersonaGroup and keeps its hive under another key.
  //
  // THE FACE'S RECORDS REST in the one order every vessel keeps (`founded-face-rest`): its atom and veil link inside its own custody, its
  // address secret (the card's private name, or the bytes a restore carried), its anchor, and last its mount entry. No document pins these
  // for any face; the mount entry holds public ids alone, the boot lights the face from it (`readFaceMount`) and verifies the edge again.
  await restFoundedFace({ ...face, atomSeed }, privateName, {
    keepAtom: (group, seed) => settleFaceCustody(askDigest, group, async () => {
      await keepAndRetireFoundingSeed(group, foundingAsk, seed);
      // THE VEIL-LIFT LINK: a founding over the floor links the veil to its first face as a join does, under the face's custody alone.
      await keepNodeVeilLift(group, seed);
      await settleFoundingVesselFaceTag(askDigest, group);
    }),
    keepAddressSecret: landFaceAddressSecret,
    keepAnchor: keepFaceAnchorOfGroup,
    keepMount: async (mount) => {
      await repo.flush();
      await persistIdentityAnchors({ ...mount, foundingAskDigest: askDigest, ...(face.circle ? { circle: face.circle } : {}) }, handleIndex);
    },
  });
  atomicWriteFileSync(bootstrap, encodeSocialBootstrap({ ...packed, ...faceEntry }));
  await retireFaceCheckpoint(secret.handle, atomSeed);
  await repo.flush();

  return {
    alreadyStood: false,
    personaGroupId: face.personaGroupId,
    personaKelPrefix:     face.personaKelPrefix,
    signerDid:            face.signerDid,
    faceRelation:         face.faceRelation,
  };
  } finally { signerSeed.fill(0); card?.circle.seed.fill(0); }
}

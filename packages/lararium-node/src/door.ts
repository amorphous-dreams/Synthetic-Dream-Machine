/**
 * door — THE DOOR'S OWN SHELF of this package (act 6): what a record
 * call's mouth reads, and nothing that boots an engine. The package index loads every island module (~2.9 s); a call that
 * rides the vessel's socket needs the house's paths, the hand reading, the ghost words and the place's public name alone.
 * Each export names the same module the index names, so a class read here (`HouseRootUnnamed`) stays the index's own class.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { larIdentityDir } from "./vessel-paths.js";

export {
  HouseRootUnnamed, larHouseRoot, larHearthHome, larFacesHome, larRealmsHome, larConfigHome, larRuntimeHome,
  larDataDir, larIdentityDir, larBootstrapPath, larProjectionCheckpointDir, larSealHome, larHarvestCheckpointDir,
  larHarvestStagingDir, larStructurePalaceDir, larFormPalaceDir, larSensoriumsHome, larWorkspacesHome,
} from "./vessel-paths.js";
export { loadLaresConfig, runtimeCasOverride } from "./lares-config.js";
export { vesselCasCacheDir } from "./vessel-homes.js";
export { offerBody, readOffered, realmTakesOfferings, RECEIVING_REALM } from "./offering.js";
export { initRealmPool, poolGit } from "./pool-tree.js";
export { faceSegmentRefusal, FACES_PROJECTION_DIR, REALMS_PROJECTION_DIR, REALM_PLANES, realmRoot } from "./bag-paths.js";
export { findRealmLabel, realmPlacement } from "./realm-labels.js";
export { resolveGenesis } from "./genesis-site.js";
export { ownPeerKind } from "./hand-act-gate.js";
export { labelledFaceName, labelledRelations, readFaceLabel, speakFacesFromShelf } from "./face-labels.js";
export { readSocialBootstrap } from "./social-bootstrap.js";
export { bootFaceStands } from "./boot-face-planes.js";

/**
 * The place's public name off its key file (`0x` + the verifying key), read as written and never proven: a call that rides
 * the vessel's socket carries it as `requested-by`, and the vessel behind that socket checks every capability against its own
 * proven key. The proving read (`loadVesselVerifyingKey`) stays the engine's.
 */
export function readVesselDid(identityDir: string = larIdentityDir()): string {
  const file = join(identityDir, ".vessel-key.json");
  if (!existsSync(file)) throw new Error(`no vessel key under ${identityDir} — run \`lares found\``);
  const key = (JSON.parse(readFileSync(file, "utf8")) as { verifyingKey?: unknown }).verifyingKey;
  if (typeof key !== "string" || !/^[0-9a-f]{64}$/i.test(key)) throw new Error(`malformed verifyingKey in ${file}`);
  return `0x${key}`;
}

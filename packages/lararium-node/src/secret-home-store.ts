/**
 * secret-home-store — where a node vessel keeps its SECRET home's address: one hot record under the S key.
 *
 * THE ADDRESS RESTS IN CUSTODY, NEVER IN THE BOOTSTRAP. The address is the document id alone (`@lararium/mesh`
 * `secret-home`), in one sealed record of the identity home (`secret-home.json`, custody `hot`, K15 class S), and nowhere
 * else:
 *   · the bootstrap rests plaintext and reads before any key opens; its oracle records name the planes the boot mounts, so
 *     an address written there would hand a reader a mount target, and the plane reader a bag to compose;
 *   · a re-founding clears `hearth/` whole, which takes the record, the bootstrap and the document's pieces together.
 *   · the record never leaves its vessel (bundle `stays`): each vessel holds its own dyad, its own device's group-secret seal
 *     and the cap events it ingested, and a fleet-join carries what a joinee needs on its own payload.
 *
 * ORDER (placement-over-patterns, the founding order): the custody seats first; the place's hive takes the document; the
 * record lands after the document flushed, so it never names a document no hive holds; only then does any seal, dyad or cap
 * event write. A founding that stops between the flush and the record leaves an orphan the next founding never names.
 */
import { mkdirSync } from "node:fs";
import type { Repo } from "@automerge/automerge-repo";
import { bytesEqual } from "@lararium/mesh/crypto";
import {
  decodeSecretHomeAddress,
  encodeSecretHomeAddress,
  mintSecretHomeAddress,
  standSecretHome,
  SecretHomeUnavailable,
  type SecretHome,
  type SecretHomeAddress,
} from "@lararium/mesh/secret-home";
import { CustodyRecordUnavailable } from "./custody-holder.js";
import { readCustodyRecord, updateCustodyRecord } from "./custody-seat.js";
import { beginsAtPlace } from "@lararium/keyhive/repo-homes";
import { larIdentityDir } from "./vessel-paths.js";

/** The record the vessel's secret home's address rests in. */
export const SECRET_HOME_FILE = "secret-home.json";

/** The address this vessel's custody keeps, or null where no home enrolled. A read never mints. */
export async function readSecretHomeAddress(): Promise<SecretHomeAddress | null> {
  const bytes = await readCustodyRecord("identity", SECRET_HOME_FILE);
  if (bytes === null) return null;
  try {
    const address = decodeSecretHomeAddress(bytes);
    if (address === null) throw new CustodyRecordUnavailable("identity", SECRET_HOME_FILE, "malformed");
    return address;
  } finally { bytes.fill(0); }
}

/** Keep a standing home's address: nothing standing takes it, the same address again changes nothing, another refuses. */
async function keepSecretHomeAddress(address: SecretHomeAddress): Promise<void> {
  const bytes = encodeSecretHomeAddress(address);
  mkdirSync(larIdentityDir(), { recursive: true, mode: 0o700 });
  await updateCustodyRecord("identity", SECRET_HOME_FILE, (standing) => {
    if (standing === null) return { plaintext: bytes, value: undefined };
    if (!bytesEqual(standing, bytes)) throw new CustodyRecordUnavailable("identity", SECRET_HOME_FILE, "names-another-key");
    return { plaintext: null, value: undefined };
  });
}

/** Stand `address` on `repo`, the place named as its home first. */
async function standAtPlace(repo: Repo, address: SecretHomeAddress): Promise<SecretHome> {
  beginsAtPlace(repo, address.documentId);
  return standSecretHome(repo, address);
}

/** Open the home this vessel's custody names. A vessel whose custody names none refuses by name: it never mints here. */
export async function openVesselSecretHome(repo: Repo): Promise<SecretHome> {
  const address = await readSecretHomeAddress();
  if (address === null) throw new SecretHomeUnavailable("this vessel's custody names no secret home; found the place first");
  return standAtPlace(repo, address);
}

/** Open the home this vessel's custody names, or answer null where it names none (a reader with nothing to read there). */
export async function openVesselSecretHomeIfNamed(repo: Repo): Promise<SecretHome | null> {
  return (await readSecretHomeAddress()) === null ? null : openVesselSecretHome(repo);
}

/**
 * STAND the vessel's secret home on `repo`: open the one its custody names, or begin a fresh one where it names none. A fresh
 * one flushes into the place's hive before the custody keeps its address. The custody must stand open: the record seals under
 * the S key, so a locked vessel refuses `CustodyLocked` first.
 */
export async function standVesselSecretHome(repo: Repo): Promise<VesselSecretHome> {
  const standing = await readSecretHomeAddress();
  if (standing !== null) return standAtPlace(repo, standing);
  const address = mintSecretHomeAddress();
  const home = await standAtPlace(repo, address);
  await repo.flush([home.handle.documentId]);
  await keepSecretHomeAddress(address);
  return home;
}

/** The vessel's secret home as its founding stands it. */
export type VesselSecretHome = SecretHome;

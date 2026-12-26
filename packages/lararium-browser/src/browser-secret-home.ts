/**
 * browser-secret-home — where a browser vessel keeps its SECRET home's address: one place-tree record, `secret-home`.
 *
 * The browser stands the same secret home the node stands (`@lararium/mesh` `secret-home`): an ordinary private document of
 * the place's hive, where group-secret seals, dyads and Keyhive cap events rest. Its address, the document id alone, rests in
 * one sealed record of this browser's keystore under the place tree, never in the boot keys: those read before any key opens.
 *
 * ORDER: the place tree stands open; the place's hive takes the document; the record lands after the document flushed; only
 * then does any seal, dyad or cap event write.
 */
import type { Repo } from "@automerge/automerge-repo";
import {
  decodeSecretHomeAddress,
  encodeSecretHomeAddress,
  mintSecretHomeAddress,
  standSecretHome,
  SecretHomeUnavailable,
  type SecretHome,
  type SecretHomeAddress,
} from "@lararium/mesh/secret-home";
import { readKeystoreRecord, withCustodyRecords } from "./browser-custody.js";

/** The keystore record the browser's secret home's address rests in. */
export const SECRET_HOME_RECORD = "secret-home";

/** Each vessel Repo's way of naming its place as a document's home. */
const PLACES = new WeakMap<Repo, (documentId: string) => void>();

/** The vessel that stands `repo` says how a document names its place; it hears each secret home before the first word. */
export function bindBrowserPlace(repo: Repo, begins: (documentId: string) => void): void { PLACES.set(repo, begins); }

/** Stand `address` on `repo`, the place named as its home first. */
async function standAtPlace(repo: Repo, address: SecretHomeAddress): Promise<SecretHome> {
  PLACES.get(repo)?.(address.documentId);
  return standSecretHome(repo, address);
}

/** The address this browser's keystore keeps, or null where it names none. A read never mints. */
async function keptAddress(idbName: string): Promise<SecretHomeAddress | null> {
  const held = await readKeystoreRecord(idbName, SECRET_HOME_RECORD);
  if (held === undefined) return null;
  const address = held instanceof Uint8Array ? decodeSecretHomeAddress(held) : null;
  if (address === null) throw new SecretHomeUnavailable("the keystore's secret-home record reads malformed");
  return address;
}

/** Open the home this browser's keystore names; a browser that names none refuses by name, never mints. */
export async function openBrowserSecretHome(idbName: string, repo: Repo): Promise<SecretHome> {
  const address = await keptAddress(idbName);
  if (address === null) throw new SecretHomeUnavailable("this browser's keystore names no secret home");
  return standAtPlace(repo, address);
}

/** Stand the browser's secret home: open the one its keystore names, or begin a fresh one and keep its address after the
 *  document flushed. */
export async function standBrowserSecretHome(idbName: string, repo: Repo): Promise<SecretHome> {
  const kept = await keptAddress(idbName);
  if (kept !== null) return standAtPlace(repo, kept);
  const address = mintSecretHomeAddress();
  const home = await standAtPlace(repo, address);
  await repo.flush([home.handle.documentId]);
  await withCustodyRecords(idbName, async (records) => {
    const standing = await records.read(SECRET_HOME_RECORD);
    if (standing !== undefined) throw new SecretHomeUnavailable("another secret home's address landed first");
    await records.write(SECRET_HOME_RECORD, encodeSecretHomeAddress(address));
  });
  return home;
}

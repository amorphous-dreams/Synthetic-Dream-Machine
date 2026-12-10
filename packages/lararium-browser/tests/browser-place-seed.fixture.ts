import { signingSeedFromHex } from "@lararium/mesh/vessel-identity-core";
import { idbGet, openVesselIdb } from "../src/browser-vessel-identity.js";

/** Test-only access to the place KEL seed for thief and custody vectors: it rests clear in `bootstrap`, outside custody. */
export async function placeSeed(idbName: string): Promise<Uint8Array> {
  const db = await openVesselIdb(idbName);
  let key: { signingKey: string } | undefined;
  try { key = await idbGet<{ signingKey: string }>(db, "bootstrap", "vessel-key"); } finally { db.close(); }
  if (!key) throw new Error("test fixture: vessel-key absent");
  return signingSeedFromHex(key.signingKey);
}

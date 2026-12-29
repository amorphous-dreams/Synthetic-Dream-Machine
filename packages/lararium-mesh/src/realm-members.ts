/**
 * realm-members: which circle of devices stands behind each contracted key, as the realm's register says it.
 *
 * A registration names its keepers by the key each shows this Nexus, and a hive seats circles. One entry per key joins the two, so
 * whoever keeps a book knows whose circle gets the pen. The register opens for its members alone. An entry holds the key, the
 * circle and nothing else: no name, and no key from any other place.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/realm-members
 */
import { tiddlerText, type LarDoc } from "./base-doc.js";
import type { Landing } from "./land-on.js";
import { landRecords, storedLarRecord } from "./stored-record.js";

/** The prefix the entries stand under on the register. */
export const REALM_MEMBER_PREFIX = "lar:///ha.ka.ba/dreamnet/realm-members/" as const;
const HEX = /^[0-9a-f]{64}$/;

/** Say which circle stands behind a contracted key. A key that joined anew names its newest circle. */
export async function landRealmMember(register: Landing<LarDoc>, realmId: string, nym: string, circle: string): Promise<void> {
  const key = `${REALM_MEMBER_PREFIX}${nym}`;
  await landRecords(register, { [key]: storedLarRecord(key, { text: circle }, realmId) });
}

/** Each contracted key's circle; an entry that reads as neither gets passed by. */
export function realmMembersFromDoc(doc: LarDoc | undefined | null): ReadonlyMap<string, string> {
  const out = new Map<string, string>();
  for (const [title, record] of Object.entries(doc?.tiddlers ?? {})) {
    const nym = title.startsWith(REALM_MEMBER_PREFIX) ? title.slice(REALM_MEMBER_PREFIX.length) : "", circle = tiddlerText(record);
    if (HEX.test(nym) && circle !== null && HEX.test(circle)) out.set(nym, circle);
  }
  return out;
}

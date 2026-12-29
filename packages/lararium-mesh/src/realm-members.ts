/**
 * realm-members: which circle of devices stands behind each contracted key, as the realm's register says it.
 *
 * A registration names its keepers by the key each shows this Nexus, and a hive seats circles. One entry per key joins the two, so
 * whoever keeps a book knows whose circle gets the pen. The register opens for its members alone. An entry holds the key, the
 * circle and nothing else: no name, and no key from any other place.
 *
 * ONE KEY MAY STAND BEFORE SEVERAL CIRCLES. Two devices of one person that each accepted while apart founded one each. Every circle
 * keeps an entry of its own, so the second to arrive takes no seat from the first.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/realm-members
 */
import type { LarDoc } from "./base-doc.js";
import type { Landing } from "./land-on.js";
import { landRecords, storedLarRecord } from "./stored-record.js";

/** The prefix the entries stand under on the register. */
export const REALM_MEMBER_PREFIX = "lar:///ha.ka.ba/dreamnet/realm-members/" as const;
const HEX = /^[0-9a-f]{64}$/;

/** Say that a circle stands behind a contracted key, beside any other that does. */
export async function landRealmMember(register: Landing<LarDoc>, realmId: string, nym: string, circle: string): Promise<void> {
  const key = `${REALM_MEMBER_PREFIX}${nym}/${circle}`;
  await landRecords(register, { [key]: storedLarRecord(key, { text: circle }, realmId) });
}

/** Each contracted key's circles; an entry that reads as neither gets passed by. */
export function realmMembersFromDoc(doc: LarDoc | undefined | null): ReadonlyMap<string, readonly string[]> {
  const out = new Map<string, string[]>();
  for (const title of Object.keys(doc?.tiddlers ?? {}).filter((one) => one.startsWith(REALM_MEMBER_PREFIX)).sort()) {
    const [nym = "", circle = ""] = title.slice(REALM_MEMBER_PREFIX.length).split("/");
    if (HEX.test(nym) && HEX.test(circle)) out.set(nym, [...out.get(nym) ?? [], circle]);
  }
  return out;
}

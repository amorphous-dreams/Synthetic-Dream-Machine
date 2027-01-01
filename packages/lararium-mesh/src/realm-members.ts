/**
 * realm-members: which circle of devices stands behind each contracted key, as that key itself signed it on the realm's register.
 *
 * A registration names its keepers by the key each shows this Nexus, and a hive seats circles. One entry per key and circle joins the
 * two, so whoever keeps a book knows whose circle gets the pen. The register opens for its members alone. An entry holds the key, the
 * circle and the key's signature: no name, and no key from any other place.
 *
 * THE KEY SIGNS FOR ITS CIRCLE. Every member writes on the register, so an entry proves nothing by standing there. The joiner signs
 * the Nexus, their key and their circle as they accept, and a reader passes by whatever carries no true signature.
 *
 * NOBODY UNSAYS ANOTHER'S ENTRY. A reader hears each entry the register ever held, one somebody deleted or wrote over too. A seat
 * ends where the key's admit ends, and nowhere else.
 *
 * ONE KEY MAY STAND BEFORE SEVERAL CIRCLES. Two devices of one person that each accepted while apart founded one each. Every circle
 * keeps an entry of its own, so the second to arrive takes no seat from the first.
 *
 * The signed bytes call the group by its own word, `personaGroup`: the keys of one face's devices. A person's Circle holds people, rests in their own book, and never stands here.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/realm-members
 */
import { decodeChange, getChangesSince, getHeads, hasHeads, type Heads } from "@automerge/automerge";
import type { LarDoc } from "./base-doc.js";
import { canonicalJsonBytes } from "./crypto.js";
import { REALM_MEMBER_DOMAIN } from "./domains.js";
import { verifyEd25519 } from "./ed25519-door.js";
import type { Landing } from "./land-on.js";
import { landRecords, storedLarRecord } from "./stored-record.js";

/** The prefix the entries stand under on the register. */
export const REALM_MEMBER_PREFIX = "lar:///ha.ka.ba/dreamnet/realm-members/" as const;
const ENTRY = /^([0-9a-f]{64})\/([0-9a-f]{64})\/([0-9a-f]{128})$/;

/** What a member's key signs: the Nexus, the key it shows there, and the circle behind it. */
export interface RealmMember { readonly nexus: string; readonly nym: string; readonly circle: string }
const memberBytes = ({ nexus, nym, circle }: RealmMember): Uint8Array => canonicalJsonBytes({ kind: REALM_MEMBER_DOMAIN, nexus, nym, personaGroup: circle });

/** Sign that a circle stands behind a key at a Nexus. The caller brings the key's own signer. */
export const signRealmMember = (member: RealmMember, sign: (bytes: Uint8Array) => Promise<string>): Promise<string> => sign(memberBytes(member));
/** Whether the key itself signed that. */
export const realmMemberHolds = (member: RealmMember, sig: string): boolean => verifyEd25519(sig, memberBytes(member), member.nym);

/** Write a key's signed word on the register, beside any other circle of that key. */
export async function landRealmMember(register: Landing<LarDoc>, { nexus, nym, circle }: RealmMember, sig: string): Promise<void> {
  const key = `${REALM_MEMBER_PREFIX}${nym}/${circle}`;
  await landRecords(register, { [key]: storedLarRecord(key, { text: `${nym}/${circle}/${sig}` }, nexus) });
}

/** What one reader heard of one Nexus's register so far, so its next look reads only what came since. */
export interface HeardMembers { heads: Heads; readonly entries: Set<string> }
export const heardNoMembers = (): HeardMembers => ({ heads: [], entries: new Set() });

/** Each contracted key's circles at this Nexus, by the key's own signature. */
export function realmMembersFromDoc(doc: LarDoc | undefined | null, nexus: string, heard: HeardMembers = heardNoMembers()): ReadonlyMap<string, readonly string[]> {
  if (doc) {
    for (const change of getChangesSince(doc, hasHeads(doc, heard.heads) ? heard.heads : [])) for (const op of decodeChange(change).ops) {
      if (op.action === "set" && op.key === "text" && typeof op.value === "string" && ENTRY.test(op.value)) heard.entries.add(op.value);
    }
    heard.heads = getHeads(doc);
  }
  const out = new Map<string, readonly string[]>();
  for (const entry of [...heard.entries].sort()) {
    const [, nym = "", circle = "", sig = ""] = ENTRY.exec(entry)!, stands = out.get(nym) ?? [];
    if (!realmMemberHolds({ nexus, nym, circle }, sig)) heard.entries.delete(entry);
    else if (!stands.includes(circle)) out.set(nym, [...stands, circle]);
  }
  return out;
}

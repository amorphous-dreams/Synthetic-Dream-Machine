/** The register says which circles stand behind each contracted key, by that key's own signature, and passes by every other entry. */
import * as A from "@automerge/automerge";
import { expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import * as ed from "@noble/ed25519";
import { hex } from "../src/crypto.js";
import { ed25519SignerFromSeed as signerOf } from "../src/ed25519-door.js";
import { heardNoMembers, landRealmMember, realmMemberHolds, realmMembersFromDoc, REALM_MEMBER_PREFIX, signRealmMember } from "../src/realm-members.js";

const publicKeyOf = async (seed: Uint8Array): Promise<string> => hex(await ed.getPublicKeyAsync(seed));
const NEXUS = "nexus-here", FIRST = "b2".repeat(32), SECOND = "c3".repeat(32);
const seed = (byte: number): Uint8Array => new Uint8Array(32).fill(byte);
/** A register in memory. A write lands whole, as a member's own vessel writes it. */
function register() {
  let held = A.from<Record<string, unknown>>(emptyLarDoc() as never) as unknown as LarDoc;
  const at = { doc: () => held, change: (write: (draft: LarDoc) => void) => { held = A.change(held as never, write as never); } };
  const says = async (nym: string, circle: string, by: Uint8Array, nexus = NEXUS): Promise<void> => { const member = { nexus, nym, circle }; await landRealmMember(at, member, await signRealmMember(member, signerOf(by))); };
  return { ...at, says, reads: () => [...realmMembersFromDoc(held, NEXUS)] };
}

test("a contracted key names every circle it signed for, and a later one takes no seat from an earlier", async () => {
  const at = register(), ann = await publicKeyOf(seed(1));
  await at.says(ann, FIRST, seed(1));
  expect(at.reads()).toEqual([[ann, [FIRST]]]);
  await at.says(ann, SECOND, seed(1)); await at.says(ann, FIRST, seed(1));
  expect(at.reads()).toEqual([[ann, [FIRST, SECOND]]]);
  expect(realmMembersFromDoc(null, NEXUS).size).toBe(0);
});

test("an entry the key never signed names nobody: another's signature, another Nexus's, another circle's, a torn one, none", async () => {
  const at = register(), ann = await publicKeyOf(seed(1)), true_ = await signRealmMember({ nexus: NEXUS, nym: ann, circle: FIRST }, signerOf(seed(1)));
  expect(realmMemberHolds({ nexus: NEXUS, nym: ann, circle: FIRST }, true_)).toBe(true);
  await at.says(ann, SECOND, seed(2));
  await at.says(ann, SECOND, seed(1), "nexus-elsewhere");
  await landRealmMember(at, { nexus: NEXUS, nym: ann, circle: SECOND }, true_);
  await landRealmMember(at, { nexus: NEXUS, nym: await publicKeyOf(seed(2)), circle: FIRST }, true_);
  for (const torn of ["", "00".repeat(64), true_.slice(2), true_.toUpperCase()]) await landRealmMember(at, { nexus: NEXUS, nym: ann, circle: FIRST }, torn);
  at.change((draft) => { draft.tiddlers[`${REALM_MEMBER_PREFIX}${ann}/${FIRST}`] = { title: "an older form", text: FIRST } as never; });
  expect(at.reads()).toEqual([]);
});

test("a reader that looks again hears what came since, and a register it never met", async () => {
  const at = register(), other = register(), ann = await publicKeyOf(seed(1)), bo = await publicKeyOf(seed(2)), heard = heardNoMembers();
  await at.says(ann, FIRST, seed(1));
  expect(realmMembersFromDoc(at.doc(), NEXUS, heard).size).toBe(1);
  await at.says(bo, SECOND, seed(2)); await other.says(bo, FIRST, seed(2));
  expect(realmMembersFromDoc(at.doc(), NEXUS, heard)).toEqual(realmMembersFromDoc(at.doc(), NEXUS));
  expect(realmMembersFromDoc(other.doc(), NEXUS, heard).get(bo)).toEqual([FIRST, SECOND]);
});

test("nobody unsays another's entry: one deleted or written over still names its circle", async () => {
  const at = register(), ann = await publicKeyOf(seed(1)), key = `${REALM_MEMBER_PREFIX}${ann}/${FIRST}`;
  await at.says(ann, FIRST, seed(1));
  at.change((draft) => { delete draft.tiddlers[key]; });
  expect(at.reads()).toEqual([[ann, [FIRST]]]);
  await landRealmMember(at, { nexus: NEXUS, nym: ann, circle: FIRST }, "00".repeat(64));
  expect(at.reads()).toEqual([[ann, [FIRST]]]);
});

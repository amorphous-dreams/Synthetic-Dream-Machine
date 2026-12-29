/** The register says which circle stands behind each contracted key, and passes by whatever reads as neither. */
import { expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { landRealmMember, realmMembersFromDoc, REALM_MEMBER_PREFIX } from "../src/realm-members.js";

test("a contracted key names its circle, the newest one where it joined anew; a torn entry names nobody", async () => {
  const held = emptyLarDoc() as LarDoc, at = { doc: () => held, change: (write: (draft: LarDoc) => void) => { write(held); } }, nym = "a1".repeat(32), first = "b2".repeat(32), second = "c3".repeat(32);
  await landRealmMember(at, "realm", nym, first);
  expect([...realmMembersFromDoc(at.doc())]).toEqual([[nym, first]]);
  await landRealmMember(at, "realm", nym, second);
  await landRealmMember(at, "realm", "somebody", second);
  await landRealmMember(at, "realm", "d4".repeat(32), "no circle");
  expect(Object.keys(at.doc().tiddlers).filter((title) => title.startsWith(REALM_MEMBER_PREFIX))).toHaveLength(3);
  expect([...realmMembersFromDoc(at.doc())]).toEqual([[nym, second]]);
  expect(realmMembersFromDoc(null).size).toBe(0);
});

/**
 * A SHARE CROSSES A FOUNDING. A new house clears the old labels; the share file and the realm labels stay. A face back from its card
 * wears its old key, so the pour finds what was shared with it by that key. A face on a new card reads nothing by wearing an old word.
 */
import { describe, expect, test } from "vitest";
import { serializeShareFile, type FormerFace, type ShareFace } from "@lararium/mesh/share-config";
import { mintsAtPour, ownedElsewhere, pourSharesOf, realmLeafOutside, sharesFollowId } from "../src/founding-pour.js";

const key = (n: number): string => `${String(n).repeat(8)}-0000-4000-8000-000000000000`;
const OLD: Record<string, FormerFace> = { [key(1)]: { petname: "steward", handleIndex: 0 }, [key(2)]: { petname: "engineer", handleIndex: 1 } };
const face = (handleIndex: number, petname: string, n: number) => ({ handleIndex, petname, key: key(n) }) satisfies ShareFace;
const steward = face(0, "steward", 3), engineer = face(1, "engineer", 4), referee = face(2, "referee", 5);
const entry = { slug: "notes", kind: "wiki" as const, read: key(2), write: "", owner: key(1) };
const pour = (text: string, worn: typeof steward, founder: string | undefined = "steward") =>
  pourSharesOf({ text, worn, label: () => null, founderOf: () => founder, ownHere: () => false });
const mints = (text: string, worn: typeof steward, founder?: string): boolean =>
  mintsAtPour({ owner: "realm", pet: "notes", slug: "notes", listed: false, label: { petName: "notes" }, ownedElsewhere: ownedElsewhere(pour(text, worn, founder).ownerOf("notes"), worn.petname) });
const outside = (text: string, worn: typeof steward) => realmLeafOutside("realms/notes/wikis/notes", "notes", pour(text, worn).entryOf("notes"), worn, false);

describe("a share file from the house before, new keys, no labels", () => {
  test("RED: a key nobody here knows names no other face, so the maker the realm label carries founds the wiki, and no sibling does", () => {
    const text = serializeShareFile([entry]);
    expect(mints(text, steward)).toBe(true);
    expect(mints(text, engineer)).toBe(false);
    expect(outside(text, steward), "and the maker's own pages pour into it").toBeNull();
  });

  test("RED: a reader back from its card still reads, and a face that only wears its name does not", () => {
    const text = serializeShareFile([entry], (one) => OLD[one] ?? null), back = face(1, "engineer", 2);
    expect(pour(text, back).entryOf("notes")).toMatchObject({ read: back.key });
    expect(outside(text, back)).toBeNull();
    for (const stranger of [engineer, referee]) expect(outside(text, stranger)).toMatchObject({ outside: expect.stringContaining("names this face nowhere") });
    expect([mints(text, steward), mints(text, engineer)]).toEqual([true, false]);
    expect(outside(text, steward), "the folder's own label names its maker, so her pages pour for her").toBeNull();
  });

  test("CONTROL: a word a person typed for an owner still names that face", () => {
    const text = serializeShareFile([{ ...entry, owner: "steward" }]);
    expect([mints(text, steward), mints(text, engineer)]).toEqual([true, false]);
  });
});

describe("an entry whose id no folder here is marked with", () => {
  const [A, B, C] = ["a", "b", "c"].map((letter) => `id-${letter.repeat(26)}`) as [string, string, string];
  const camp = { ...entry, slug: "camp", wiki: A }, text = serializeShareFile([camp]);
  const marked = (marks: Record<string, string>, founder?: string) => (worn: typeof steward) => pourSharesOf({
    text, worn, label: () => null, founderOf: () => founder, ownHere: () => false,
    folderOf: (id) => Object.entries(marks).find(([, held]) => held === id)?.[0] ?? null, markedAt: (word) => marks[word] ?? null,
  });
  const maker = face(0, "steward", 1);
  const outsideOf = (shares: ReturnType<typeof pourSharesOf>) => realmLeafOutside("realms/garden/wikis/garden", "garden", shares.entryOf("garden"), referee, false);

  test("RED: she shared camp narrowly and renamed it garden; with its mark lost, garden opens to nobody by default and says which entry holds it", () => {
    const lost = marked({});
    expect([lost(engineer).unsettled("garden"), lost(referee).unsettled("garden")]).toEqual([["camp"], ["camp"]]);
    expect(lost(maker).unsettled("garden"), "her own key wears the entry, so her pages pour for her").toEqual([]);
    expect(marked({}, "engineer")(engineer).unsettled("garden"), "the folder's own label names its maker").toEqual([]);
  });

  test("RED: two people each narrowed a wiki and renamed it: owning one entry opens neither folder to either of them", () => {
    const two = serializeShareFile([camp, { ...camp, slug: "diary", owner: key(2), read: "", wiki: B }]);
    const lost = (worn: typeof steward) => pourSharesOf({ text: two, worn, label: () => null, founderOf: () => undefined, ownHere: () => false, folderOf: () => null, markedAt: () => null });
    expect([lost(maker).unsettled("garden"), lost(face(1, "engineer", 2)).unsettled("garden")]).toEqual([["diary"], ["camp"]]);
  });

  test("RED: a person's plain word opens the folder: sharing it by its name, or dropping the old share", () => {
    const pours = (shares: Parameters<typeof serializeShareFile>[0]) => (worn: typeof steward) =>
      pourSharesOf({ text: serializeShareFile(shares), worn, label: () => null, founderOf: () => undefined, ownHere: () => false, folderOf: () => null, markedAt: () => null });
    const said = pours([camp, { slug: "garden", kind: "wiki", owner: steward.key, read: "", write: "" }]);
    expect([said(steward).unsettled("garden"), said(steward).ownerOf("garden")], "her garden pours for her on the new card").toEqual([[], "steward"]);
    expect(outsideOf(said(referee)), "and it reads for whom she named, which here means nobody else").toMatchObject({ outside: expect.stringContaining("names this face nowhere") });
    expect(said(steward).unsettled("orchard"), "a folder she said nothing of still waits").toEqual(["camp"]);
    expect(pours([])(referee).unsettled("garden"), "with the old share gone, nothing holds a folder back").toEqual([]);
  });

  test("RED: a mark settles it: her garden reads by the entry, and another wiki's folder wears neither its name nor its limits", () => {
    const stands = marked({ garden: A, camp: B });
    expect(stands(referee).entryOf("garden")).toMatchObject({ wiki: A, read: key(2) });
    expect([stands(referee).entryOf("camp"), stands(referee).unsettled("garden"), stands(referee).unsettled("camp")]).toEqual([undefined, [], []]);
    expect(marked({ camp: B })(referee).entryOf("camp"), "a stale entry leaves another wiki of its word alone").toBeUndefined();
    expect(marked({ camp: B })(referee).unsettled("camp")).toEqual([]);
  });

  test("RED: on a new card the entry follows its folder to the new id, and every other entry stands", () => {
    const other = { ...entry, slug: "notes", wiki: B }, both = serializeShareFile([camp, other], (one) => OLD[one] ?? null);
    const turned = sharesFollowId(both, new Map([[A, C]]))!;
    expect(turned).toBe(serializeShareFile([{ ...camp, wiki: C }, other], (one) => OLD[one] ?? null));
    expect(sharesFollowId(both, new Map([[C, A]])), "nothing to turn, nothing to write").toBeNull();
  });
});

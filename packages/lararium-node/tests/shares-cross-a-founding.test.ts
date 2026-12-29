/**
 * A SHARE CROSSES A FOUNDING. A new house gives each face a new key and clears the old labels; the share file and the realm labels
 * stay. So the pour finds a wiki's maker and its readers by the words the file keeps beside its keys, on this device alone.
 */
import { describe, expect, test } from "vitest";
import { serializeShareFile, type FormerFace, type ShareFace } from "@lararium/mesh/share-config";
import { mintsAtPour, ownedElsewhere, pourSharesOf, realmLeafOutside } from "../src/founding-pour.js";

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

  test("RED: the reader the old house named still reads, and a face it never named does not", () => {
    const text = serializeShareFile([entry], (one) => OLD[one] ?? null);
    expect(pour(text, engineer).entryOf("notes")).toMatchObject({ read: engineer.key });
    expect(outside(text, engineer)).toBeNull();
    expect(outside(text, referee)).toMatchObject({ outside: expect.stringContaining("names this face nowhere") });
    expect([mints(text, steward), mints(text, engineer)]).toEqual([true, false]);
  });

  test("CONTROL: a word a person typed for an owner still names that face", () => {
    const text = serializeShareFile([{ ...entry, owner: "steward" }]);
    expect([mints(text, steward), mints(text, engineer)]).toEqual([true, false]);
  });
});

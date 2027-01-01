/**
 * HOUSEHOLD SCOPE BY DEFAULT (operator ruling 2026-12-09): every face of the one human seats in every household realm, so a
 * realm leaf h0 minted pours under h1 too; an entry of `config/share.tid` stands only as an exception that narrows a realm, and a
 * face it names nowhere reads that leaf OUTSIDE (counted apart, never torn). The pour mints a declared leaf's wiki where no
 * wiki stands for its slug and no other realm's label holds it: a label's recorded realm id this vessel's ledger never bound names
 * a binding a prior hearth made (the restore copies `config/` across a re-founding), so the leaf mints and the mint records the
 * realm id this ledger binds.
 */
import { describe, expect, test } from "vitest";
import type { ShareEntry } from "@lararium/mesh/share-config";
import { leafOwner, mintsAtPour, ownedElsewhere, pourVerdict, realmLeafOutside } from "../src/founding-pour.js";

const SLUG = "rehearse-realm", LEAF = `realms/${SLUG}/wikis/${SLUG}`;
const H1 = { handleIndex: 1, key: "key-second", petname: "rehearse-second" };
const entry = (read: string, write = ""): ShareEntry => ({ slug: SLUG, kind: "wiki", read, write });

describe("realm leaf membership: household scope by default, a share entry the exception", () => {
  test("RED: with no share entry, h0's realm wiki pours under h1 (no seat notes decide)", () => {
    expect(realmLeafOutside(LEAF, SLUG, undefined, H1, false)).toBeNull();
  });
  test("an entry that narrows the realm and names h1 nowhere reads it outside, and the pour stays whole", () => {
    const leaf = realmLeafOutside(LEAF, SLUG, entry("key-hearth", "key-hearth"), H1, false);
    expect(leaf?.outside).toMatch(/share entry for "rehearse-realm".*narrows it/);
    expect(pourVerdict({ leaves: [leaf!] })).toMatchObject({ whole: true, outside: 1 });
  });
  test("an entry naming h1 as reader, or `*`, pours it; the owner pours its own realm whatever an entry names", () => {
    expect(realmLeafOutside(LEAF, SLUG, entry("key-second"), H1, false)).toBeNull();
    expect(realmLeafOutside(LEAF, SLUG, entry("*"), H1, false)).toBeNull();
    expect(realmLeafOutside(LEAF, SLUG, entry("key-hearth"), H1, true)).toBeNull();
  });
  test("RED: in a new house the owner's catalog names nothing yet, and the entry's own owner still pours its realm; CONTROL: another owner leaves it outside", () => {
    expect(realmLeafOutside(LEAF, SLUG, { ...entry("key-hearth"), owner: "key-second" }, H1, false)).toBeNull();
    expect(realmLeafOutside(LEAF, SLUG, { ...entry("key-hearth"), owner: "key-hearth" }, H1, false)?.outside).toMatch(/narrows it/);
  });
});

describe("the disk declares: which leaves the pour mints, under the worn face's authority", () => {
  const leaf = (over: Partial<Parameters<typeof mintsAtPour>[0]>) => ({ owner: "realm" as const, pet: "kahu", slug: "kahu", listed: false, label: null, ...over });
  test("RED: a fresh realm leaf (no label, no catalog entry, no ledger binding) and a fresh face leaf mint", () => {
    expect(mintsAtPour(leaf({}))).toBe(true);
    expect(mintsAtPour(leaf({ pet: `id-${"f".repeat(26)}`, slug: `id-${"f".repeat(26)}` })), "a folder named by an id holds a wiki somebody handed over, so no start makes one").toBe(false);
    expect(mintsAtPour(leaf({ label: { petName: "kahu" } }))).toBe(true);
    expect(mintsAtPour(leaf({ owner: "face", pet: "heron", slug: "notes" }))).toBe(true);
  });
  test("a wiki the worn face's catalog names mints nothing again", () => {
    expect(mintsAtPour(leaf({ listed: true }))).toBe(false);
    expect(mintsAtPour(leaf({ owner: "face", listed: true }))).toBe(false);
  });
  test("a leaf whose slug another realm's label holds mints nothing in this one", () => {
    expect(mintsAtPour(leaf({ pet: "forge", label: { petName: "kahu" } }))).toBe(false);
  });
  test("RED: a wiki another face owns waits for that face, whoever is worn first; CONTROL: its owner, and an entry naming no owner, mint", () => {
    const owned = (owner?: string) => ownedElsewhere(leafOwner({ ...entry("*"), ...(owner ? { owner } : {}) }, undefined), "rehearse-hearth");
    expect(mintsAtPour(leaf({ ownedElsewhere: owned("rehearse-second") }))).toBe(false);
    expect(mintsAtPour(leaf({ ownedElsewhere: owned("rehearse-hearth") }))).toBe(true);
    expect(mintsAtPour(leaf({ ownedElsewhere: owned() }))).toBe(true);
    expect(ownedElsewhere(undefined, "rehearse-hearth")).toBe(false);
  });
  test("RED: with no share entry, the founder the realm label carries owns the leaf; a share entry's owner answers before it", () => {
    expect(mintsAtPour(leaf({ ownedElsewhere: ownedElsewhere(leafOwner(undefined, "rehearse-second"), "rehearse-hearth") }))).toBe(false);
    expect(mintsAtPour(leaf({ ownedElsewhere: ownedElsewhere(leafOwner(undefined, "rehearse-second"), "rehearse-second") }))).toBe(true);
    expect(leafOwner({ ...entry("*"), owner: "rehearse-hearth" }, "rehearse-second")).toBe("rehearse-hearth");
  });
});

test("a folder no face's pour will take gets named beside the count of other faces' folders, and the pour still reads whole", () => {
  const verdict = pourVerdict({ leaves: [
    { leaf: "realms/garden/wikis/garden", slug: "garden", outside: "waits for its owner" },
    { leaf: "realms/notes/wikis/notes", slug: "notes", nobody: true, outside: "it opens to nobody until a person says" },
  ] });
  expect(verdict).toMatchObject({ whole: true, outside: 1, waits: ["realms/notes/wikis/notes: it opens to nobody until a person says"] });
});
